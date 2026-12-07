# LePatron skills in your assistant

[← Connect an assistant](./connect-an-assistant.md)

The platform company's skills arrive by themselves in the assistants that install the skills of an MCP server, such as Claude. There is nothing to download or to update.

## What the assistant does

- **It knows the skills without being told their names.** The assistant reads each skill's description and picks the one that fits your request. It can tell you in one sentence what a skill is for: its pitch.
- **It reads the expertises a skill needs.** A task skill comes with the expertises it consumes, those your company may read.
- **It follows the new versions.** When the platform company publishes a version, opens a skill to every company, withdraws or archives it, LePatron tells the assistant, which reads the list again. At the latest, it reads it again after an hour.
- **It knows how to use LePatron.** The usage skill, `using-lepatron`, tells it which tool does what, in which order, and when to report a retex.

You only see your company's skills, under your rights, checked on every read. A skill withdrawn from your company no longer answers, even if the assistant had installed it.

## In Claude

The skills of MCP servers ("Skills over MCP") are in public beta in Claude and Claude Code.

- **Pro, Max and Ultra plans:** on by default. Connect LePatron ([Claude](./claude.md)): its skills appear among Claude's.
- **Team plan:** an admin of the Claude organization must first turn Skills over MCP on in the organization settings. Until then, Claude reads the LePatron skills as the other assistants do.

## In the other assistants

An assistant that does not install the skills of an MCP server reads the same skills, in the same words as the installed skill: its pitch, the language to apply it in, its version, its text and its sources, and the invitation to report a retex. It reads them:

- as **commands** (MCP prompts) that you pick: a task skill's command also attaches the full text of the expertises it consumes;
- as **resources** the assistant reads when it finds them with `find_skills`: like the installed skill, the resource points to its expertises, which the assistant reads when it needs them;
- the usage skill is listed among the resources;
- a client that reads neither the resources nor the server's instructions reads the usage skill with `fetch skill:using-lepatron`, which the tools an assistant calls first point to.

## Reference

- [Skills over MCP, tasks and more](https://claude.com/resources/articles/skills-over-mcp-tasks-and-more) (Anthropic)
