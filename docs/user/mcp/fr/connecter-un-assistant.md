# Connecter un assistant IA à LePatron

Votre assistant IA (Claude, ChatGPT, Copilot…) peut lire LePatron en votre nom :

- les expertises et les skills de l'entreprise plateforme, pour s'en servir quand vous lui demandez d'écrire ou de relire un email, avec leurs nouveautés ([Suivre les nouveautés](./nouveautes.md)) ;
- vos mailings : il les liste (par workspace, dossier, auteur, tags ou dates, avec leur statut) et en lit le texte, ou le HTML de l'aperçu. Les variables de personnalisation, comme `{{firstname}}` ou `<%= recipient.firstName %>` d'Adobe Campaign, restent telles quelles ; une balise Adobe Campaign mal fermée ou mal tapée, comme `<;%=`, lui est signalée, pour qu'il vous la montre avant l'envoi. Claude, ChatGPT, Microsoft 365 Copilot et VS Code affichent aussi l'email lui-même dans la conversation, sans exécuter aucun script ; les images hébergées hors de LePatron, comme le logo d'un template sur un CDN, y apparaissent aussi : LePatron les récupère et les sert lui-même. Une image dont l'adresse commence par `http://` et non `https://`, une image qu'il ne peut pas récupérer, ou une image qui n'est ni un PNG, ni un JPEG, ni un GIF, ni un WebP, apparaît par son texte alternatif. Les pixels de suivi de l'email sont récupérés comme les autres images.

Il le fait avec **vos droits**, dans **une seule entreprise** : la vôtre, que l'écran de connexion affiche. Il ne modifie ni vos emails, ni les skills, ni vos réglages : il n'envoie à LePatron que vos avis, quand vous le lui demandez, vos retours d'expérience, que vous approuvez un par un ([Retours d'expérience](./retours-d-experience.md)), et ses propres signalements d'usage ([ci-dessous](#ce-que-lassistant-signale-de-lui-même)).

Un super admin, lui, choisit l'entreprise sur l'écran de connexion, parmi toutes celles qui ont le module MCP et l'accès MCP activé ; pour travailler dans une autre, il connecte l'assistant de nouveau. Une application déclarée à la main par une entreprise ne se connecte qu'à elle, pour un super admin aussi. Quelle que soit l'entreprise choisie, les retours d'expérience d'un super admin vont à l'entreprise plateforme, sans approbation un par un, et son assistant lit et écarte ceux de toutes les entreprises ([Retours d'expérience](./retours-d-experience.md)). Enfin, connecté à l'entreprise plateforme, un super admin peut autoriser son assistant à rédiger, publier et ouvrir les skills et les expertises ([Publier depuis un assistant](./publier-depuis-un-assistant.md)).

Cette connexion passe par le protocole MCP (Model Context Protocol), que ces assistants savent tous utiliser.

## Avant de commencer

- **Votre entreprise doit avoir le module MCP.** Il fait partie de l'abonnement, et un super admin l'ouvre. Sans lui, la section Accès MCP indique « Non inclus ».
- **L'accès MCP doit être activé pour votre entreprise.** L'admin technique de l'entreprise, ou un super admin, l'active dans **Paramètres › Fonctionnalités IA › Accès MCP**, avec l'interrupteur de la section. S'il est coupé, la connexion est refusée.
- **Connectez-vous avec votre propre compte LePatron**, celui de tous les jours.
- **L'adresse du serveur MCP** est celle de votre LePatron suivie de `/mcp`, par exemple `https://app.lepatron.email/mcp`. Votre admin technique la copie dans **Paramètres › Fonctionnalités IA › Accès MCP**, sous « Adresse à donner à vos utilisateurs ». Les autres valeurs qu'un assistant peut demander sont sur la page des clients MCP (ligne « Clients enregistrés à la main », lien **Gérer**), sous « Paramètres du serveur ».

## Choisissez votre assistant

| Assistant                                       | Qui fait l'installation                           | Page                        |
| ----------------------------------------------- | ------------------------------------------------- | --------------------------- |
| Claude (claude.ai, Claude Desktop, Claude Code) | vous, ou le propriétaire de l'organisation Claude | [Claude](./claude.md)       |
| ChatGPT Business, Enterprise, Edu               | un admin de l'espace de travail ChatGPT           | [ChatGPT](./chatgpt.md)     |
| Microsoft Copilot Studio, Microsoft 365 Copilot | l'informatique de votre entreprise                | [Microsoft](./microsoft.md) |
| VS Code avec GitHub Copilot                     | vous                                              | [VS Code](./vscode.md)      |

## Ce qui se passe à la connexion

1. L'assistant ouvre une fenêtre LePatron. Connectez-vous si besoin (mot de passe, SSO de l'entreprise, double authentification).
2. L'écran **« Connecter … à LePatron »** indique :
   - quelle application demande l'accès ;
   - vers quel site vous serez renvoyé ;
   - ce qu'elle pourra faire ;
   - l'entreprise à laquelle la connexion sera liée ;
   - pour un super admin, ce que la connexion change pour lui.
3. Vérifiez le nom de l'application. Si l'écran précise que l'application « s'est enregistrée elle-même », ne continuez que si vous venez de lancer la connexion depuis votre assistant.
4. Cliquez sur **Autoriser**. Vous revenez dans votre assistant, qui est connecté.

L'écran de consentement s'affiche à chaque nouvelle connexion : c'est là qu'un super admin choisit l'entreprise ; tout autre utilisateur y voit la sienne.

Les assistants installés sur votre ordinateur, comme Cursor ou Claude Code, se connectent par une adresse `localhost` : LePatron renvoie sa réponse sur votre propre machine. Un assistant qui demande à revenir par une adresse qui lui est propre (`cursor://…`) est refusé.

## Travailler pour plusieurs entreprises

Une connexion est liée à une seule entreprise, et toutes les conversations d'un même assistant la partagent. Un super admin qui travaille pour plusieurs entreprises ajoute donc **un connecteur par entreprise**, chacun sous son propre nom, et choisit l'entreprise sur l'écran de consentement de chacun. Dans Claude Code, par exemple :

```bash
claude mcp add --transport http lepatron-plateforme https://app.lepatron.email/mcp
claude mcp add --transport http lepatron-client https://app.lepatron.email/mcp
```

Chaque réponse vient ainsi de l'entreprise du connecteur appelé, sans risque qu'une conversation change l'entreprise d'une autre. Par le connecteur d'un client, l'assistant lit le catalogue de ce client, daté comme il le voit ; le journal des modifications et les retours d'expérience, eux, suivent le super admin et restent lisibles ([Suivre les nouveautés](./nouveautes.md)). Une tâche planifiée, comme le suivi hebdomadaire des nouveautés, utilise le connecteur de l'entreprise plateforme.

## Ce que l'assistant signale de lui-même

Les outils de LePatron sont écrits pour des assistants, et l'assistant est souvent le seul à voir ce qui coince : un outil qui manque, une description qui l'a trompé, un refus qui ne lui disait pas quoi faire. Il le signale alors à l'équipe de LePatron, par un **signalement d'usage**, et vous le dit en une ligne dans sa réponse.

Un signalement d'usage doit parler des outils de LePatron, jamais de votre travail :

- il nomme l'outil concerné, ce que l'assistant voulait faire, ce qui s'est passé et ce qui l'aurait aidé, en quelques phrases, en anglais ;
- c'est l'assistant qui l'écrit, et LePatron lui demande de n'y mettre rien de votre conversation : ni le contenu d'un email, d'une skill ou d'une expertise, ni le nom d'une personne ou d'une entreprise ;
- LePatron refuse un signalement qui contient une adresse email, une adresse web ou un identifiant, le remet sur une ligne et en limite la longueur. Un nom écrit en toutes lettres, en revanche, ne peut pas être filtré : là, seule la consigne donnée à l'assistant le protège ;
- il garde qui l'a envoyé (vous, votre entreprise, la connexion) et quand ;
- il ne vous demande pas de confirmation, et ne dépend pas de l'autorisation des retours d'expérience : il est couvert par l'accès MCP de votre entreprise, et l'écran de connexion vous le dit ;
- il n'est lu que par l'équipe de LePatron, qui s'en sert pour corriger ses outils ; votre entreprise n'en voit aucun ;
- il est effacé à la fin de la durée de conservation des logs de votre entreprise, comme le journal des appels, et avec l'entreprise si elle est supprimée.

Un assistant envoie cinq signalements par heure au plus, et le même problème sur le même outil une fois par 24 heures. Le nombre de signalements par jour est aussi limité pour chaque utilisateur et pour chaque entreprise.

## Voir et révoquer vos applications connectées

L'icône en forme de prise, en bas de la barre latérale, ouvre **Applications connectées**. Vous y voyez, pour chaque connexion, l'assistant, l'entreprise, la date de connexion et la dernière utilisation. Un même assistant connecté sur deux ordinateurs apparaît deux fois.

**Révoquer** coupe l'accès immédiatement : l'assistant est refusé dès sa requête suivante. Pour l'utiliser de nouveau, il faut le reconnecter.

L'admin technique de l'entreprise, ou un super admin, peut aussi tout révoquer d'un coup, dans **Paramètres › Fonctionnalités IA**, section Accès MCP, **Tout révoquer**, par exemple si un accès a fuité.

Une connexion dure 90 jours au plus : passé ce délai, l'assistant vous demande de le reconnecter. Changer de mot de passe déconnecte aussi tous vos assistants, tout comme la réinitialisation de votre double authentification par un admin. Chaque connexion est gardée à part : au-delà de 10 connexions d'un même assistant dans la même entreprise, la plus ancienne est révoquée.

## Si la connexion échoue

| Message                                                                          | Cause                                                                                                                                                                                                                          | Que faire                                         |
| -------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------------- |
| Le module MCP n'est pas inclus dans l'abonnement de votre entreprise             | l'entreprise n'a pas le module MCP                                                                                                                                                                                             | contacter l'entreprise plateforme                 |
| Votre entreprise n'a pas l'accès MCP                                             | l'accès MCP est coupé                                                                                                                                                                                                          | demander à l'admin technique de l'activer         |
| Cette application est réservée aux utilisateurs de l'entreprise qui l'a déclarée | le client MCP appartient à une autre entreprise                                                                                                                                                                                | utiliser le connecteur de votre propre entreprise |
| Cette demande de connexion a expiré, ou a été lancée depuis un autre navigateur  | plus de 10 minutes se sont écoulées, ou la fenêtre a été ouverte dans un autre navigateur                                                                                                                                      | relancer la connexion depuis l'assistant          |
| L'assistant dit ne plus avoir accès                                              | l'application a été révoquée, l'accès MCP a été coupé ou le module MCP fermé, votre mot de passe a changé, votre double authentification a été réinitialisée, votre compte a été désactivé, ou la connexion a plus de 90 jours | reconnecter l'assistant une fois l'accès rétabli  |
