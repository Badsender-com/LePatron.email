# Spike — composer un bloc dans le canevas, sans fenêtre

> Fait le 18/12/2026 sur `develop` (df4a121e). Point de départ :
> [wysiwyg-block-builder-review.md](./wysiwyg-block-builder-review.md) (mars
> 2026), qui abandonnait déjà la modale. Le prototype est jetable et n'est pas
> versionné : il chargeait le **vrai** binding `wysiwyg` de l'éditeur
> (`bindings/wysiwygs.js`), Knockout 3.5.0, TinyMCE 4.5.8 et le **vrai**
> générateur partagé, dans une page seule, pilotée par Playwright. Il n'a pas
> tourné dans l'éditeur complet (pas de base ni de `$root` Mosaico) : ce qui
> touche au panneau, à la galerie et à l'upload est lu dans le code, pas
> essayé.
>
> Décisions en brouillon :
> [ADR 0040](../adr/0040-a-composed-block-s-texts-are-content-not-composition.md)
> (les textes sont du contenu, côté droits) et
> [ADR 0041](../adr/0041-a-composed-block-is-edited-in-the-canvas-on-the-generator-s-markup.md)
> (le canevas édite le bloc sur le HTML du générateur).

## La question posée

Peut-on éditer un bloc composé directement dans le canevas, sans passer par
une fenêtre, et ainsi utiliser les outils du canevas : import d'image, édition
de texte, etc. ?

## Verdict : oui, avec la barre de texte complète du canevas

Le canevas peut éditer un bloc composé avec ses propres outils, sans réécrire
le générateur ni toucher à l'export. Le prototype l'a fait :

| Essai (Playwright)                                     | Résultat                                                            |
| ------------------------------------------------------ | ------------------------------------------------------------------- |
| Taper dans un texte, avec le TinyMCE du canevas        | `builderState` et `builderHtml` à jour, **aucun re-rendu** du bloc  |
| Taper dans le libellé du bouton                        | idem                                                                |
| Remplacer l'image (outil posé sur l'image)             | `src` à jour dans l'état                                            |
| Ajouter un élément, changer une couleur (panneau)      | bloc re-rendu, nouveau texte éditable, éditions précédentes gardées |
| Coller `<span style>` et `<img onerror>` dans un texte | rien de tout ça dans l'état : le nettoyeur du générateur l'écarte   |
| Blocs template au-dessus et en dessous                 | toujours visibles, c'est le but                                     |

**Le point à trancher : la barre de texte du canevas écrit plus que ce que le
bloc composé garde.** Sur une cellule, le binding `wysiwyg` ouvre la barre
complète (couleur, fond, « Formats », trait, code) et met chaque ligne dans un
`<p>`. Le texte d'un bloc composé n'accepte que `b/strong, i/em, u, a, br`
(`rich-text.js`). Résultat mesuré : « Jusqu'à -50 %… ⏎ Ligne deux » est stocké
`Jusqu'à -50 %….Ligne deux` : le retour à la ligne est perdu, comme toute
couleur posée à la barre. Deux voies :

1. **Brider la barre du canevas sur un texte composé** (gras, italique,
   souligné, lien, retour à la ligne en `<br>`), c'est-à-dire la configuration
   du champ de la modale (`rich-text-field.js`). Aucun changement d'export.
2. **Élargir ce que garde le texte composé** (paragraphes, couleur en ligne,
   peut-être les liens colorés de `link-with-color.js`). Plus proche des blocs
   template, mais c'est un changement du générateur (nouvelle version, règles
   du nettoyeur, tests de rendu Outlook) et un choix de design : la couleur
   d'un texte est aujourd'hui un réglage de l'élément, pas du balisage.

**Décision de Greg (18/12) : voie 2.** Le marketeur garde la barre qu'il
connaît. Le texte composé n'est pas stocké brut pour autant, comme dans un bloc
template : il est exporté octet pour octet (sans inliner ni CSS du template) et
le canevas l'affiche dans le document de l'éditeur. Il faut donc :

- **élargir la liste du nettoyeur** (`rich-text.js`) à ce que produit la barre
  (`ext/utils/tinymce-config.js`) : `p`, `sup`, `sub`, liens colorés, `span`
  avec une liste fermée de propriétés de style (couleur, fond, taille,
  espacement des lettres, souligné, barré), dont les valeurs sont vérifiées.
  Le bouton « code » reste, ce qui sort de la liste est écarté ;
- **donner aux `<p>` des marges explicites** dans le générateur, puisque la
  CSS du template ne s'applique pas, sinon Outlook met les siennes ;
- passer le générateur en **1.2.0**, avec des tests de rendu, dont Outlook.

Estimation : 2 à 4 jours, le filtre des styles étant la partie sensible (revue
sécurité). Indépendant de l'édition dans le canevas : les deux avancent en
parallèle.

## Comment ça marche (la technique retenue)

Le canevas de Mosaico n'édite que des **observables Knockout** : le binding
`wysiwyg` prend un observable de texte, `wysiwygImg` (le gabarit
`img-wysiwyg.tmpl.html` : upload, galerie, éditeur d'image, glisser-déposer)
prend un observable `_src`, et `$root.selectItem` ouvre le panneau. Rien de
tout ça ne dépend du convertisseur de gabarits. Il suffit donc de donner à
chaque emplacement éditable d'un bloc composé son observable, posé sur le bon
nœud du rendu.

1. **Une session d'édition par bloc** : l'état lu une fois (`parseState`), et
   un observable par emplacement éditable (`content` d'un texte, `label` d'un
   bouton, `src` d'une image).
2. **Rendu avec le générateur, trous marqués** : une copie de l'état où chaque
   emplacement éditable vaut un jeton, passée à
   `generate(état, { elementIds: true })`. Le HTML est analysé inerte
   (`<template>`, aucune image chargée), chaque jeton retrouvé, vidé, et le
   nœud reçoit le binding du canevas. Le rendu reste celui du générateur : pas
   de deuxième moteur de rendu, le défaut que pointait la revue de mars.
3. **Écriture** : un observable qui change écrit la valeur (nettoyée) dans
   l'état, puis `builderState` et `builderHtml` ensemble. Le canevas ne se
   re-rend **pas** depuis `builderHtml` pendant la frappe, d'où l'absence du
   problème de curseur qu'on craignait.
4. **Re-rendu** seulement quand la structure ou un réglage change (panneau,
   ajout, déplacement), comme l'a montré l'essai.

## Ce qu'il reste à construire, et les risques

- **Le binding de bloc.** `syntheticBlock` sert aujourd'hui les deux blocs
  synthétiques. Le bloc composé en aurait un à lui en mode canevas ; le bloc
  Code HTML garde l'actuel, neutralisation DOMPurify comprise. Le HTML du
  générateur n'a pas besoin de cette neutralisation (tout est échappé), mais
  c'est à faire valider en revue sécurité.
- **L'image.** Le prototype a posé un bouton à lui. Le vrai `wysiwygImg`
  attend en plus `_width`, `_height`, `_size`, un gabarit nommé et `$root` : à
  brancher dans l'éditeur, c'est là que se jouent l'import d'image, la galerie
  et l'éditeur d'image. Le générateur refuse une `src` en `data:`
  (`isSafeUrl`) : seules les URL de la galerie passeront, ce qui est déjà le
  cas des images importées.
- **Le libellé du bouton** est du texte simple (`TEXT`, échappé) : il lui faut
  un TinyMCE sans aucune mise en forme, sinon un gras s'afficherait `<b>`.
- **Le panneau.** Un clic sur un élément du bloc doit ouvrir ses réglages
  (`element-settings.js` de la modale) dans le panneau de droite, ou dans les
  onglets de gauche de la maquette de l'étape 3. C'est un composant Vue dans
  un panneau Knockout : le pont existe déjà pour d'autres panneaux (ADR 0020).
- **La structure** (lignes, colonnes, glisser-déposer). L'habillage de la
  modale (`chrome`, `drag-surface.js`) vit dans une iframe ; le canevas
  partage le document de l'éditeur, ses classes `lp-bb-*` devront être
  scopées comme la CSS dérivée (`scope-css.js`). C'est le plus gros morceau.
- **Annuler / rétablir.** Chaque écriture met à jour deux observables ; il
  faudra une seule étape d'annulation par changement, comme « Appliquer ».
- **Les droits** (ADR 0040). Un rédacteur (`writer`) doit pouvoir écrire les
  textes d'un bloc composé ; aujourd'hui le serveur le refuse, faute de
  distinguer un texte d'une composition. Le tri existe déjà dans les
  manifestes (`translatableOf`) et a été vérifié par un script : texte,
  libellé et alt passent ; lien, couleur, largeur et ajout d'élément restent
  de la composition. La `src` d'une image n'y est pas : la mettre côté contenu
  est une des questions ci-dessous.

## Ordre proposé

1. Texte dans le canevas avec la barre complète, avec la règle de droits de
   l'ADR 0040 ; en parallèle, le texte composé élargi (générateur 1.2.0).
2. Image dans le canevas avec le vrai `wysiwygImg`.
3. Sélection d'un élément dans le canevas, réglages dans le panneau.
4. Structure dans le canevas. La modale disparaît.

Hormis le texte élargi (générateur 1.2.0), rien de tout ça ne change le
format stocké ni l'export : ce qui sort reste `builderState` + `builderHtml`,
reconstruit par le serveur.

## Questions ouvertes (pour Greg / Héloïse)

- **Lien du bouton, image** : du contenu, que le rédacteur peut changer comme
  dans un bloc template ? Si oui, le manifeste gagne une marque « contenu »
  distincte de « traduisible » (on ne traduit pas une URL).
- **Vider un texte** fait disparaître l'élément du rendu (ADR 0025). On
  l'accepte pour un rédacteur ?
