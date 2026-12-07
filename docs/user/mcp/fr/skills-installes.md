# Les skills LePatron dans votre assistant

[← Connecter un assistant](./connecter-un-assistant.md)

Les skills de l'entreprise plateforme arrivent toutes seules dans les assistants qui savent installer les skills d'un serveur MCP, comme Claude. Vous n'avez rien à télécharger ni à mettre à jour.

## Ce que fait l'assistant

- **Il connaît les skills sans qu'on les lui nomme.** L'assistant lit la description de chaque skill et choisit celle qui convient à votre demande. Il peut vous dire en une phrase à quoi elle sert : c'est son accroche.
- **Il lit les expertises dont une skill a besoin.** Une skill de tâche arrive avec les expertises qu'elle consomme, celles que votre entreprise peut lire.
- **Il suit les nouvelles versions.** Quand l'entreprise plateforme publie une version, ouvre une skill à toutes les entreprises, la retire ou l'archive, LePatron prévient l'assistant, qui relit la liste. Au plus tard, il la relit au bout d'une heure.
- **Il sait se servir de LePatron.** La skill d'usage, `using-lepatron`, lui explique quel outil fait quoi, dans quel ordre, et quand signaler un retour d'expérience.

Vous ne voyez que les skills de votre entreprise, avec vos droits, vérifiés à chaque lecture. Une skill retirée à votre entreprise ne répond plus, même si l'assistant l'avait installée.

## Dans Claude

Les skills des serveurs MCP (« Skills over MCP ») sont en bêta publique dans Claude et Claude Code.

- **Offres Pro, Max et Ultra :** c'est activé par défaut. Connectez LePatron ([Claude](./claude.md)) : ses skills apparaissent parmi celles de Claude.
- **Offre Team :** un admin de l'organisation Claude doit d'abord activer Skills over MCP dans les réglages de l'organisation. Tant que ce n'est pas fait, Claude lit les skills LePatron comme dans les autres assistants.

## Dans les autres assistants

Un assistant qui n'installe pas les skills d'un serveur MCP lit les mêmes skills, dans les mêmes mots que la skill installée : son accroche, la langue dans laquelle l'appliquer, sa version, son texte et ses sources, et l'invitation à signaler un retour d'expérience. Il les lit :

- comme **commandes** (les _prompts_ MCP) que vous choisissez : la commande d'une skill de tâche joint en plus le texte complet des expertises qu'elle consomme ;
- comme **ressources** que l'assistant lit quand il les trouve avec `find_skills` : comme la skill installée, la ressource renvoie à ses expertises, que l'assistant lit au besoin ;
- la skill d'usage est listée parmi les ressources ;
- un client qui ne lit ni les ressources ni les instructions du serveur lit la skill d'usage avec `fetch skill:using-lepatron`, vers laquelle pointent les outils qu'un assistant appelle en premier.

## Référence

- [Skills over MCP, tasks and more](https://claude.com/fr/resources/articles/skills-over-mcp-tasks-and-more) (Anthropic)
