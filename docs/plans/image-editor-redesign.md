# Refonte de l'éditeur d'image

Épique : [#1717](https://github.com/Badsender-com/LePatron.email/issues/1717) · décisions : [ADR 0033](../adr/0033-the-image-editor-composes-layers-over-a-base-image.md) · vocabulaire : `GLOSSARY.md` (éditeur d'image, image de base, calque).

Branche : `feat/image-editor-ui`, **une seule PR** (le ticket 01 inclus), avec un commit par ticket et le numéro du ticket dans le message.

## Ce qui change

L'éditeur passe d'une image retouchée à une composition : l'image de base (redimensionner, recadrer, transformer) et des calques (texte, image, rectangle, ellipse) par-dessus. Il est reconstruit en composant Vue 2.6 sur un module Konva, comme le panneau de la galerie. Konva reste.

- **Mise en page** : barre du haut (fermer, zoom, annuler/refaire, calques, enregistrer), canvas pleine largeur, dock d'outils en bas, barre contextuelle au-dessus du dock.
- **Outils gardés** : redimensionner, recadrer, transformer, texte, image, formes, coins, arrière-plan, ombre, ajustements (noir et blanc, luminosité, contraste).
- **Outils retirés** : flou, pixelisation, inversion. Non ajoutés : dessiner, stickers, cadre, ouvrir une autre image. Fusionner et la liste de l'historique viendront plus tard.
- **Inchangé** : la sauvegarde est une copie numérotée (ADR 0006), le contrat `OpenEditor(next, abort, …)`, les droits de la galerie.

## Tickets

| Ticket | Livre                                                    | Bloqué par                             |
| ------ | -------------------------------------------------------- | -------------------------------------- |
| #1718  | ADR, glossaire, plan, tests skippés aux deux seams       | —                                      |
| #1719  | Coque, zoom, fermeture, enregistrement d'une copie       | #1718                                  |
| #1720  | Pivoter, miroir, annuler/refaire                         | #1719                                  |
| #1721  | Redimensionner                                           | #1720                                  |
| #1722  | Recadrer                                                 | #1720                                  |
| #1723  | Sélecteur de couleur et couleurs de la marque            | #1719                                  |
| #1724  | Calques et texte                                         | #1720, #1723                           |
| #1725  | Polices hébergées                                        | #1724                                  |
| #1726  | Image ajoutée (fichier ou galerie)                       | #1724                                  |
| #1727  | Formes                                                   | #1724                                  |
| #1728  | Coins arrondis                                           | #1720                                  |
| #1729  | La transparence décide le format                         | #1728                                  |
| #1730  | Ombre portée                                             | #1724, #1729                           |
| #1731  | Couleur d'arrière-plan                                   | #1723, #1729                           |
| #1732  | Ajustements                                              | #1720                                  |
| #1733  | Accessibilité                                            | #1721, #1722, #1725–#1727, #1730–#1732 |
| #1734  | Suppression de l'ancien éditeur, nettoyage, QA, captures | #1733                                  |

## Tests

Deux seams, sous `tests/editor/image-editor/`, écrits en entier et skippés par #1718 :

- le modèle de la session d'édition (`session.*.test.js`) : historique, transformation, redimensionnement, recadrage, calques, texte, coins, format enregistré, ombre, ajustements ;
- le contrat de `OpenEditor` (`open-editor.contract.test.js`), avec le canvas remplacé par une doublure : enregistrer, fermer, zoom, dialogue.

Jest n'a pas d'implémentation de canvas : le rendu (ombres, coins, polices) se vérifie à la main dans l'application, avec des captures avant/après dans la PR. Chaque ticket retire le `.skip` de ses groupes, nommés en tête de bloc.

## À vérifier avant la PR

- Recoupement : une PR ouverte (#1609) modifie les actions de la galerie dont l'ouverture de l'éditeur dépend ; une autre (#1709) refait les panneaux de droite et la barre du haut.
- Le bouton « Enregistrer » (place et libellé) est à revoir une fois la première version devant des utilisateurs.
- `yarn editor:build` puis une vraie vérification dans le navigateur : build et tests verts ne suffisent pas sur `packages/editor/`.
