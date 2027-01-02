# Recette de « Reformuler le texte » (31/12/2026, complétée le 02/01/2027)

En local, avec de vraies réponses de l'IA : Claude Opus 5.5, le modèle réglé pour la génération de texte sur la base de développement. Skill et expertise `redaction.reformulation`, version 1.0.

## Les 24 cas de test

| Passage                                  | Appels | Contrat | Liens, variables, gras |
| ---------------------------------------- | ------ | ------- | ---------------------- |
| Premier passage                          | 24     | 24/24   | 24/24                  |
| Après retouche, neuf cas joués deux fois | 18     | 18/18   | 18/18                  |
| Garde de publication                     | 24     | 24/24   | 24/24                  |

- Questions posées aux cas 11 et 16 seulement, ceux qui en demandent une.
- Durée d'un appel au premier passage, six à la fois : 6,9 s en médiane, 11,9 s au plus.
- Environ 8 200 jetons lus et 550 écrits par appel.

## Ce que la lecture a fait corriger

| Constat                                                                                     | Correction                    |
| ------------------------------------------------------------------------------------------- | ----------------------------- |
| Petites promesses inventées : « vous n'avez rien à faire », « au moment qui vous convient » | Règle ajoutée à l'expertise   |
| Apostrophes droites dans un texte qui emploie les courbes                                   | Règle ajoutée à la skill      |
| Retour à la ligne ajouté à un texte d'une ligne                                             | Règle ajoutée à la skill      |
| Un bouton nommé `cta` + marque, sans séparation, était traité comme un paragraphe           | `block-text-fields.js`, testé |

## Dans l'éditeur

Sur une newsletter en anglais, interface en français, sans sauvegarder l'email.

- [x] Bloc entier, « Plus court » : trois textes proposés, un titre gardé, remplacement puis annulation
- [x] Champ de six liens, « Langage clair » : les six adresses et leurs styles sont conservés, « by following this link » devient un libellé explicite
- [x] Consigne qui demande un chiffre absent : une question en français, puis trois versions avec la réponse
- [x] Bloc entier, « Bénéfice pour le lecteur » : la copie arrive après l'original, qui ne change pas
- [x] Bloc fixe (pied de page) : pas de bouton « Dupliquer »
- [x] Mot en italique dans un texte du bloc : l'avertissement de mise en forme perdue s'affiche avant d'appliquer
- [x] Compte rédacteur : l'action est proposée. « Dupliquer » l'était aussi, alors que ce rôle ne peut pas modifier la structure : corrigé, puis revu à l'écran
- [x] Compte relecteur : aucune action IA n'est proposée

Durées relevées : de 2,4 s (question) à 17,2 s (champ de six liens, trois versions).

## Limites

- Dans l'éditeur, seuls des modèles Claude ont été essayés. Hors de l'éditeur, 18 modèles sont passés par le même service sur des emails de test fictifs : aucun lien ni variable cassé dans les versions gardées, mais trois petits modèles répondent souvent en français à un email anglais. Le serveur écarte ces versions.
- Un titre anglais fait de possessifs (« Today's deals: Mum's favourites ») était pris pour du français, et sa reformulation écartée : corrigé, testé.
- La qualité des textes a été jugée par relecture, pas par des utilisateurs.
- Sur un texte ironique, « Plus court » peut perdre l'ironie.
