# Spike — éditer le texte d'un bloc composé dans le canevas

> Fait le 18/12/2026 sur `develop` (df4a121e). Point de départ :
> [wysiwyg-block-builder-review.md](./wysiwyg-block-builder-review.md) (mars
> 2026), qui abandonnait déjà la modale au profit d'une édition dans le
> canevas. Le côté serveur a été vérifié par un script jetable sur le vrai
> code partagé (`state.js`, `composition.js`, `elements/`) ; le côté éditeur
> est une lecture du code, **pas encore essayée dans le navigateur**. La
> décision qui en sort est en brouillon dans
> [ADR 0040](../adr/0040-a-composed-block-s-texts-are-content-not-composition.md).

## La question posée

Peut-on écrire le texte d'un bloc composé directement dans le rendu, comme on
le fait pour un bloc template, au lieu d'ouvrir « Composer un bloc » ? Et
d'abord : le serveur le permet-il ?

Aujourd'hui non, et c'est écrit dans l'[ADR 0027](../adr/0027-a-saved-composed-block-is-a-stamp-that-remembers-its-origin.md) :
le contrôle `block.compose` (`server/mailing/compose-gate.js`) juge la paire
`builderHtml` + `builderState` entière. Un texte changé est une paire changée,
donc une composition. Le rédacteur (`writer`), qui a `mailing.edit-content`
mais pas `block.compose`, peut réécrire tous les textes d'un bloc template et
aucun mot d'un bloc composé. L'ADR 0027 le dit provisoire : « until inline
editing lets the server tell a text change from a composition change ».

## Verdict : go, en deux temps

1. **Serveur : le tri texte / composition existe déjà, il est dans les
   manifestes.** La traduction s'en sert depuis le début
   (`translation/builder-block-texts.js`) : chaque élément déclare ses
   emplacements de mots (`translatableOf` dans `manifest.js` : contextes
   `TEXT` et `RICH_TEXT`, plus les `ATTR` marqués `translatable`, soit le
   texte, le libellé du bouton et l'alt de l'image). Le contrôle peut juger
   la composition **sans ses textes** : on lit l'état, on vide ces
   emplacements, on compare au même calcul fait sur les blocs déjà stockés.
   Coût estimé : une fonction partagée, le contrôle et son jumeau éditeur
   (`stale-composition.js`) qui l'utilisent, des tests. Rien dans le
   générateur, l'export ou le format stocké.
2. **Éditeur : TinyMCE en ligne sur la cellule du texte, dans le canevas.**
   Faisable avec ce qui existe (le générateur sait déjà marquer chaque élément,
   le champ texte de la modale a déjà la bonne configuration TinyMCE), mais
   avec un vrai risque technique à lever en premier : le re-rendu du bloc sous
   le curseur (voir plus bas).

L'ordre compte : sans le 1, le 2 ne sert qu'à ceux qui peuvent déjà ouvrir la
modale.

## Ce que le script a montré (serveur)

Un état à deux colonnes (texte | bouton + image), puis une modification à la
fois, comparée sur « l'état lu, textes vidés » :

| Modification                         | Résultat                     |
| ------------------------------------ | ---------------------------- |
| Texte riche (`content`)              | texte seul, passe            |
| Libellé du bouton (`label`)          | texte seul, passe            |
| Alt de l'image (`alt`)               | texte seul, passe            |
| Lien du bouton (`href`)              | composition, `block.compose` |
| Couleur d'un texte                   | composition                  |
| Largeur des colonnes                 | composition                  |
| Élément ajouté (même vide)           | composition                  |
| Clé inconnue glissée dans un élément | **passe** (voir piège 2)     |

Trois pièges trouvés en route, tous traités dans l'ADR :

1. **La lecture régénère les identifiants de ligne mal formés.** `parseState`
   remplace un id de ligne qui ne suit pas `row-…-n` par un nouvel id
   aléatoire, à chaque lecture. Deux lectures du même état ne sont alors pas
   égales. Les états écrits par l'éditeur ont des ids valides, donc c'est sans
   effet en pratique, mais la comparaison doit ignorer les ids générés, ou
   refuser (au sens « c'est une composition ») un état qui n'en a pas de
   valides. Recommandation : la comparaison se fait sur l'état lu, et un bloc
   dont la lecture n'est pas stable reste une composition.
2. **La lecture oublie les clés inconnues, le stockage les garde.** L'ADR
   0025 stocke `builderState` tel qu'envoyé. Une clé inventée passerait donc
   le contrôle « texte seul » et resterait stockée, sans effet sur le rendu
   mais transportée de copie en copie. Recommandation : le chemin « texte
   seul » n'accepte qu'un état **canonique**
   (`serialiseState(parseState(x)) === x`), ce que l'éditeur écrit toujours.
3. **Réécrire l'état fait avancer `gen`.** `serialiseState` tamponne la
   version courante du générateur. Un bloc écrit en 1.0.0 dont on change un mot
   repart en 1.1.0, et le serveur reconstruit son HTML avec le générateur
   actuel : le bloc change un peu au-delà du mot (largeur 600 px, éléments
   vides). C'est exactement ce que fait déjà la traduction, qui le compte
   (`outdated`). Recommandation : `gen` n'entre pas dans la comparaison, et
   l'éditeur prévient au premier mot tapé dans un bloc ancien, comme la modale
   prévient à la réouverture (`rebuildsMarkup`).

## Côté éditeur : comment ça s'accrocherait

Ce qui existe déjà et sert tel quel :

- **Repérer un élément dans le rendu.** `generate(state, { elementIds: true })`
  pose `data-lp-el` sur chaque élément ; la modale s'en sert pour la sélection
  et le glisser-déposer. Le texte d'un élément texte est le contenu d'un seul
  `<td>` (`components/text.vue`, `v-html="content"`) : c'est la cible TinyMCE
  naturelle, comme les `<td>` des blocs template.
- **La configuration TinyMCE.** `rich-text-field.js` : `valid_elements` aligné
  sur la liste du nettoyeur (`strong/b,em/i,u,a[href],br`, apparié par un
  test), `forced_root_block: false`, placeholder maison pour TinyMCE 4.5.
  À extraire pour que le champ de la modale et l'édition dans le canevas
  partagent une seule configuration.
- **L'écriture.** Le texte tapé passe par `sanitizeRichText`, entre dans
  l'élément de l'état, puis `builderState = serialiseState(state)` et
  `builderHtml = generate(state)` en une seule étape d'annulation, comme
  « Appliquer » dans la modale.

Ce qu'il faut construire, et les risques :

- **Le re-rendu sous le curseur (risque n° 1).** Le binding `syntheticBlock`
  remplace tout le HTML du bloc dès que `builderHtml` change. Écrire à chaque
  frappe détruirait l'instance TinyMCE en cours. Le binding `wysiwyg` de
  Mosaico évite ça en n'ayant pas de `update` (il est commenté dans
  `wysiwygs.js`). Deux pistes : écrire dans le modèle au `blur` seulement (une
  étape d'annulation par session de saisie, comme Mosaico), ou faire sauter
  au binding le re-rendu du bloc tant qu'une session d'édition le tient. La
  première est plus simple ; c'est la première chose à essayer dans le
  navigateur.
- **La neutralisation retire les `data-*`.** Le canevas n'est pas une iframe :
  `neutralize-html.js` passe tout par DOMPurify avec `ALLOW_DATA_ATTR: false`,
  à cause du bloc Code HTML (un `data-bind` collé serait exécuté). Pour un bloc
  composé, le canevas peut rendre `generate(state, { elementIds: true })` au
  lieu de `builderHtml` (le générateur échappe tout ce qu'il émet) et
  n'autoriser que `data-lp-el`, **pour le bloc composé seulement**. Le bloc
  Code HTML garde la règle actuelle. À passer en revue sécurité.
- **Le libellé du bouton et l'alt de l'image** ne sont pas du texte riche. Le
  libellé peut s'éditer en ligne avec un TinyMCE réduit à rien
  (`valid_elements: ''`), l'alt passe par le panneau. Premier temps : le texte
  seul ; les deux autres suivent sans nouvelle décision, l'ADR les couvre.
- **Les droits côté éditeur.** Le texte en ligne s'ouvre avec
  `mailing.edit-content`, la modale reste derrière `block.compose`. Le
  rédacteur voit donc ses textes éditables et pas le bouton « Composer le
  bloc ».
- **Le lien dans un texte riche** (`<a href>`) passe avec le texte : c'est du
  contenu, comme dans un bloc template. Le lien du **bouton** et la source de
  l'**image** restent de la composition pour l'instant (question ouverte
  ci-dessous).

## Vers la composition dans le canevas

Le texte en ligne est la première marche, pas la dernière. La suite naturelle,
qui rejoint l'étape 3 (maquette avec onglets à gauche) :

1. **Texte en ligne** (ce spike, ADR 0040).
2. **Sélection d'un élément dans le canevas** : un clic sur un élément du bloc
   ouvre ses réglages dans le panneau (le `element-settings.js` actuel), sans
   modale. Réutilise `data-lp-el` et `selection.js`.
3. **Structure dans le canevas** : lignes, colonnes, glisser-déposer. C'est le
   gros morceau : l'habillage de la modale (`chrome`, `drag-surface.js`,
   `preview-document.js`) vit aujourd'hui dans l'iframe de la modale, où ses
   classes `lp-bb-*` ne gênent personne. Dans le canevas, qui partage le
   document de l'éditeur, il faudra le scoper comme la CSS dérivée l'est déjà
   (`scope-css.js`).
4. **La modale disparaît** quand 2 et 3 sont là.

Ce découpage ne change ni le format stocké, ni le générateur, ni l'export : ce
qui sort de l'éditeur reste `builderState` + `builderHtml`, reconstruit par le
serveur.

## Questions ouvertes (pour Greg / Héloïse)

- **Le lien du bouton et la source d'une image sont-ils du contenu ?** Dans un
  bloc template, un rédacteur change les liens et les images. Dans un bloc
  composé, ce spike les laisse en composition, parce que le manifeste ne sait
  dire aujourd'hui que « ce sont des mots ». Les ouvrir demande une deuxième
  marque dans le manifeste (`content: true`), distincte de `translatable`
  (on ne traduit pas une URL). Proposition : texte d'abord, liens et images
  dans un second temps, par la même règle.
- **Vider un texte supprime l'élément du rendu** (ADR 0025 : un élément vide
  n'est pas envoyé). Un rédacteur peut donc faire disparaître un paragraphe
  d'un bloc composé, comme il peut vider un texte d'un bloc template. On
  l'accepte ?
- **Correction IA** : le panneau IA (ADR 0011) ne voit pas encore les textes
  d'un bloc composé. Le même chemin « texte seul » lui ouvrirait la porte.
  Hors périmètre ici.

## Ce qui a été touché

Rien dans le code. Le script de vérification était jetable et n'est pas
versionné ; ce document et le brouillon d'ADR 0040 sont les livrables.
