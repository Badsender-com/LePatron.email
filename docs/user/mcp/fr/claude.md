# Connecter Claude à LePatron

[← Connecter un assistant](./connecter-un-assistant.md)

LePatron s'ajoute à Claude comme **connecteur personnalisé** (custom connector). Claude s'enregistre seul auprès de LePatron : il n'y a ni identifiant ni secret à saisir.

## claude.ai et Claude Desktop

Un connecteur ajouté sur claude.ai est aussi disponible dans Claude Desktop, avec le même compte Claude.

Les intitulés ci-dessous sont ceux de l'interface anglaise de Claude.

### Offres Team et Enterprise

1. **Le propriétaire de l'organisation Claude** ajoute le connecteur, une fois pour tous :
   1. **Organization settings › Connectors › Add**, puis **Custom › Web** ;
   2. nom : `LePatron` ; URL : l'adresse du serveur MCP, par exemple `https://app.lepatron.email/mcp` ; **Continue** ;
   3. garder les réglages d'authentification détectés ;
   4. **OAuth client** : **Use Claude's published identity (Recommended)** ;
   5. **Add**.
2. **Chaque utilisateur** ouvre ensuite **Customize › Connectors**, trouve **LePatron** (marqué « Custom »), clique sur **Connect** et donne son accord sur l'écran LePatron.

### Offres individuelles (Pro, Max)

**Customize › Connectors › + Add › Add custom connector** : saisir le nom et l'URL, garder les réglages proposés (**Use Claude's published identity**), puis **Add** et **Connect**.

### Utilisation

Dans une conversation, activez LePatron avec le bouton **+**, puis **Connectors**. Claude peut alors :

- lire les expertises de l'entreprise plateforme et retrouver celles qui s'appliquent à votre demande ;
- utiliser les skills de l'entreprise plateforme, installées dans Claude ([Les skills dans votre assistant](./skills-installes.md)) et proposées aussi parmi les commandes ;
- dire ce qui a changé dans les skills et les expertises sur une période ([Suivre les nouveautés](./nouveautes.md)) ;
- envoyer un avis à l'entreprise plateforme quand vous le lui demandez ;
- signaler un retour d'expérience sur une skill ou une expertise, avec votre accord ([Retours d'expérience](./retours-d-experience.md)).

### Ne plus confirmer chaque lecture

C'est Claude, et non LePatron, qui vous demande d'autoriser chaque appel d'un outil. LePatron lui indique seulement quels outils ne font que lire. Dans les réglages du connecteur LePatron de Claude, autorisez une fois pour toutes les outils de lecture (`find_skills`, `find_applicable_expertises`, `list_changes`, `search`, `fetch`, `list_mailings`, `get_mailing`…), et gardez la confirmation pour ceux qui écrivent (`report_retex`, `submit_feedback`, les brouillons et la publication).

## Claude Code

Dans un terminal :

```bash
claude mcp add --transport http lepatron https://app.lepatron.email/mcp
```

Puis, dans une session Claude Code, tapez `/mcp`, choisissez **lepatron** et **Authenticate** : le navigateur ouvre l'écran de consentement LePatron.

Ajoutez `--scope user` pour disposer de LePatron dans tous vos projets.

## Référence

- [Utiliser les connecteurs sur claude.ai](https://support.claude.com/en/articles/11175166-using-connectors-in-claude-ai) (Anthropic)
