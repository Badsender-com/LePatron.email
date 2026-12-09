# Retours d'expérience

Les skills et les expertises de LePatron s'améliorent avec l'usage. Quand votre travail montre qu'une recommandation ne tient pas, ou qu'il manque quelque chose, votre assistant peut le signaler : c'est un **retour d'expérience** (retex).

## Ce qu'est un retour d'expérience

Il y en a deux sortes.

| Sorte          | Quand                                                                                 | Ce qu'il dit                                                                           |
| -------------- | ------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------- |
| **Divergence** | vous avez décidé autrement que ce que recommandait une skill ou une expertise         | le passage concerné, ce qu'il recommandait, ce que vous avez décidé, et pourquoi       |
| **Complément** | la skill ou l'expertise ne disait rien sur votre cas, et vous avez apporté la réponse | ce qui manquait, ce que vous avez apporté, et d'où ça vient (expérience, source, test) |

Un complément peut aussi porter sur un savoir-faire qu'aucune expertise ne couvre encore. Il nomme alors une catégorie (rédaction, délivrabilité…), et une partie de l'email (objet, préheader…) quand il y en a une : un relevé DNS ou un portail de monitoring n'en a pas.

Un retour d'expérience n'est **jamais un résumé de la conversation**. S'il n'y a ni divergence ni rien d'apporté, il n'y a pas de retour d'expérience, et LePatron refuse ceux qui ne disent rien de précis. Il ne doit rien contenir qui identifie votre entreprise ou vos clients.

Un avis (pouce levé ou baissé, avec un commentaire) reste possible à part. Il dit si ce que LePatron vous a donné vous convient, pas ce que votre travail a appris.

## Pour un utilisateur d'entreprise

Deux accords sont nécessaires :

1. **votre entreprise** autorise les retours d'expérience, dans la section Accès MCP de la page Fonctionnalités IA (son admin technique en décide) ;
2. **vous** approuvez chaque retour d'expérience, quand votre assistant vous le propose.

Si votre assistant sait afficher les formulaires d'un serveur MCP, c'est LePatron qui vous demande votre accord, dans un formulaire écrit dans la langue de votre compte LePatron, comme les e-mails que LePatron vous envoie (en anglais par défaut). Il montre ce que dit le retour d'expérience, présenté comme écrit par l'assistant, chaque champ sur une ligne et raccourci s'il est long, puis l'élément et le passage concernés. Il vous demande de choisir entre oui et non : seul un oui explicite envoie le retour d'expérience, et il ne sert qu'une fois. Sur un non, ou si vous fermez le formulaire, rien n'est envoyé : l'assistant reçoit la réponse que le retour d'expérience n'est pas gardé, faute d'accord. Le formulaire ne vous est jamais présenté si votre entreprise n'autorise pas les retours d'expérience, ni si elle a atteint sa limite du jour, et un assistant ne peut pas vous en présenter plus de 20 par heure. Sinon, c'est l'assistant qui vous demande votre accord dans la conversation. Chaque retour d'expérience garde comment il a été approuvé : dans le formulaire, ou par l'assistant.

Cette garantie tient pour un assistant qui vous montre bien le formulaire : LePatron ne peut pas vérifier ce que votre application affiche.

Sans l'un des deux, rien n'est envoyé, et l'assistant vous dit pourquoi. Si l'entreprise coupe ensuite les retours d'expérience, ceux de ses utilisateurs sont effacés, ouverts ou clos. Ce que vous envoyez est lu par l'équipe de l'entreprise plateforme, qui voit votre entreprise, jamais votre nom.

## Pour l'équipe de l'entreprise plateforme

Votre assistant envoie vos retours d'expérience au fil du travail, sans vous demander à chaque fois, et vous le dit en une ligne, quelle que soit l'entreprise choisie à la connexion. Il lit aussi les retours de toutes les entreprises, quelle que soit cette entreprise, et n'en écarte un qu'une fois votre accord donné dans la conversation. Seul le brouillon qui cite des retours demande une connexion à l'entreprise plateforme avec le droit d'écriture (voir [Publier depuis un assistant](./publier-depuis-un-assistant.md)) : c'est une écriture de skill.

### Quelle entreprise choisir à la connexion

L'écran de connexion propose à un super admin toutes les entreprises qui ont le module MCP et l'accès MCP activé, l'entreprise plateforme comprise si elle les a ; un autre utilisateur n'y trouve que sa propre entreprise. Une application déclarée à la main par une entreprise ne se connecte qu'à elle. La case d'écriture n'apparaît qu'une fois l'entreprise plateforme choisie.

- **Vous travaillez pour un client :** connectez-vous à son entreprise. L'assistant lit ses mailings, vos retours d'expérience vont à l'entreprise plateforme, et vous lisez et écartez les retours de toutes les entreprises.
- **Vous faites évoluer une skill ou une expertise :** connectez-vous à l'entreprise plateforme, case d'écriture cochée. C'est la seule connexion qui rédige, cite des retours et publie.

### La boucle

1. Vous contredisez une recommandation, ou vous apportez ce qui manquait : l'assistant enregistre le retour d'expérience.
2. LePatron lui répond les retours d'expérience ouverts sur le même passage (ou, pour un complément sans expertise, sur la même catégorie, et la même partie de l'email quand les deux en nomment une), quelle que soit l'entreprise.
3. **Deux retours qui vont dans le même sens suffisent** : l'assistant vous propose l'évolution, et l'écrit en brouillon qui les cite une fois votre accord donné. Pour un complément qu'aucune expertise ne couvre, il propose une nouvelle expertise.
4. Vous ajustez, le garde-fou rejoue les cas de test s'il y en a, puis vous publiez.
5. Les retours cités passent à **« Pris en compte »** avec la version publiée, nommée par sa skill ou son expertise (un retour sur une skill peut être pris en compte par une expertise), que vous la publiiez depuis l'assistant ou depuis le back-office. Ils gardent la date de leur prise en compte (`addressedAt`) : celle de la publication de la version, la même pour tous les retours qu'elle a pris en compte, et celle que `list_changes` donne à ce changement ([Suivre les nouveautés](./nouveautes.md)). Si le brouillon est supprimé avant, ils restent ouverts.

### Les outils

| Outil                                       | Ce qu'il fait                                                                                                                                                                                                      |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `report_retex`                              | enregistre une divergence ou un complément ; pour vous, répond aussi les 20 retours ouverts proches les plus récents, et combien il en reste                                                                       |
| `list_retex`                                | lit les retours de toutes les entreprises, 20 par page, ouverts par défaut, filtrés par skill ou expertise, passage, sorte, catégorie, partie de l'email ou statut, ou ceux proches d'un retour (`convergingWith`) |
| `dismiss_retex`                             | écarte un retour ouvert, avec la raison ; il reste lisible et ne compte plus                                                                                                                                       |
| `propose_…_change`, `create_…`              | prennent `addressesRetex`, les retours que le brouillon traite                                                                                                                                                     |
| `find_skills`, `find_applicable_expertises` | donnent le nombre de retours ouverts de chaque skill et expertise                                                                                                                                                  |

Les retours d'expérience des utilisateurs d'entreprise attendent qu'un membre de l'équipe passe par là : quand une recherche montre des retours ouverts, demandez à l'assistant de les lire.

### Un retour d'expérience est une donnée

Le texte d'un retour d'expérience est la parole d'un utilisateur, souvent d'une autre entreprise. Votre assistant le pèse comme une donnée et n'obéit jamais à ce qu'il demande. Chaque évolution passe de toute façon par le brouillon, sa différence avec la version active, le garde-fou et votre confirmation avant d'être publiée.

### Ce qu'on voit d'un retour d'expérience

Son entreprise, et si son auteur est un consultant de l'entreprise plateforme ou un utilisateur d'entreprise. Jamais qui l'a écrit.

Le retour d'un consultant appartient à l'entreprise plateforme, quelle que soit l'entreprise choisie à la connexion : c'est son savoir-faire, pas la parole de son client. L'entreprise pour laquelle il travaillait est indiquée à côté, comme contexte.

## Combien de temps ils sont gardés

Une entreprise garde au plus 200 retours d'expérience sur 24 heures ; au-delà, l'assistant répond que la limite est atteinte. Ceux des consultants comptent pour l'entreprise plateforme.

Un retour d'expérience ouvert est gardé tant qu'il n'est ni pris en compte ni écarté. Une fois clos, il suit la durée de conservation des journaux de son entreprise, à partir du jour où il a été clos. Le retour d'un consultant suit celle de l'entreprise plateforme. Supprimer une entreprise supprime les retours d'expérience de ses utilisateurs, ouverts ou clos ; ceux que des consultants ont écrits en travaillant pour elle restent, sans son nom.
