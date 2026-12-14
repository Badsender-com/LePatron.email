# LePatron serves its skills as installable skills, with a skill on how to use it

- Status: proposed
- Date: 2026-12-04
- Epic: #1757
- Amends: ADR 0012 (the server serves the Skills extension beside its prompts and resources), ADR 0013 (a task skill is also a skill a client installs)
- Amends: ADR 0031 (the pitch opens the skill's body, and is its description when it has none; the sources stay in the body, not a file of the skill; in the drafts mode, the drafts are served, not the active version)
- Amended by ADR 0038 (the usage skill is also read through `fetch skill:using-lepatron`, which the entry tools' descriptions point to; its name is reserved to it)

A LePatron skill reaches an assistant today as a prompt and as a resource. The person must know it exists, open it by its name, and read it again when it changes: an assistant never picks it up by itself. The MCP Skills extension (`io.modelcontextprotocol/skills`) lets a server serve skills that the client installs, lists to its model by their description, and updates when the server says they changed. Claude and Claude Code serve it in public beta since November 2026: on by default for the Pro, Max and Ultra plans, once an admin turns it on for the Team plan. And an assistant reading LePatron for the first time does not know how its tools fit together: which one finds a skill, which one reads a mailing, when to report a retex.

**Three epics, this one first.** A richer assistant is three pieces of work: serving the skills as installable skills, with a skill on how to use LePatron (this ADR); asking the person through the client, by elicitation, and running the publication check as a task (a later epic, on the publication of ADR 0019); comparing two versions in an MCP App (after it). The order follows who gains: every user here, the consultants who publish next, a comfort last.

**The catalog serves what `find_skills` serves.** The task skills, and the feature skills marked as served to assistants (ADR 0013), that the connected company may read. The same rule, the same answer: an assistant never installs a skill it could not find. In the drafts mode (ADR 0014), the catalog serves the drafts as `find_skills` does.

**A skill is a directory.** Its `SKILL.md` and, under `references/`, one file per expertise its version consumes, named by the expertise's id, among those the company may read. An expertise the company may not read is left out, as the skill's resource leaves it out today. The client reads these files only when the skill says to.

**Its name is its skillId, readable by a client.** The skillId with its dots and underscores turned into hyphens, as the Skills extension asks for a name: `redaction.subject-ideas` becomes `redaction-subject-ideas`, `html_integration.measure-weight` becomes `html-integration-measure-weight`, served at `skill://lepatron/redaction-subject-ideas/SKILL.md`. When two skillIds give the same name, the first one stays and the second is not served: the server logs a warning, the client is told nothing. The skillId itself stays in the skill's header, so the assistant names it to the other tools.

**The description is for the model; the pitch is for the person.** The frontmatter's description is the item's description, which tells an assistant when to use it; an item without one gives its pitch (ADR 0031). The pitch opens the body, as its first line.

**One text, framed, through every way in.** The installed skill, the skill's resource and its prompt serve the same text, in the same words: the pitch; a line saying that the skill is written in French and is to be applied in the user's language; a version line pointing to `list_changes` and to `compare_versions` for whoever may read them (ADR 0031); the skill's text and its sources; after it, a line asking to report a retex with `report_retex` when the skill misses (ADR 0021). One difference, which the way in decides: a task skill's prompt still attaches the full text of the expertises it consumes, a prompt being a message the user sends at once (ADR 0013), while the resource and the installed skill point to them, the installed skill as its files under `references/`.

**The prompts and the resources stay.** The clients that do not serve the Skills extension, and those that do with it turned off, read the skills as before. Nothing is withdrawn.

**Installed, but read again.** The catalog is private to the connection (`cacheScope: private`): two companies read two catalogs. A client keeps it an hour, and not at all in the drafts mode, where a draft changes by the minute. Each file carries its digest, so a client fetches again only what changed. When a skill is published, opened to every company, withdrawn or archived, the server tells the connected clients that the list changed, and the next read answers the new catalog. It tells them once every write of the change is done, the expertises opened with a skill included; only when what a list shows may have changed (a title, a description, a pitch, an audience, the mark for assistants, the status or the active version of an item published); and at most once a second, the changes in between told together. It tells them in the process that made the change, each worker of a cluster being one: a client connected to that process is told at once, one connected to another process or another instance of the app learns it within the hour of its cache. A stream of changes is bounded: its opening counts against the rate limit as a call does (ADR 0012), a user holds ten at most, and each closes after the hour of the cache, for its client to open it again with its token checked again. Every request checks again who calls and what their company may read (ADR 0012): a skill withdrawn from a company is answered as not found, even to a client that installed it.

**A skill on how to use LePatron.** Written in the code, in English, versioned with it: it says which tool does what, in which order, and when to report a retex. It is served as `skill://lepatron/using-lepatron/SKILL.md`, and as a resource for the clients without the extension; the server's instructions point to it. It is not a skill of the catalog: no one publishes it, no company is denied it, and it changes only with a release. A test checks that it names every tool the server registers, so a new tool cannot be left out of it.

**A page for the users.** The user documentation (`docs/user/`, in French and in English) says that the LePatron skills arrive by themselves in Claude, that a Team admin must turn Skills over MCP on, and that the other clients go on reading the prompts and the resources.

**MCP exposure: now, read only.** This epic is the MCP exposure itself. It writes nothing: what the Skills extension serves is read with the `mcp:read` scope, under the rights of the person who connected, asked again on every request, as for every other read (ADR 0012).

**Tested through the protocol.** The seam is the MCP server as a client calls it, through the test harness: listing the skills, getting one, reading its files, under each company's rights, in the drafts mode, with their digests, and the notification that the list changed. The tests read the skills with the SDK's skills client, which checks every file against its digest. The usage skill has its own tests: among them, the one that checks it names every tool the server registers.

## Consequences

- An assistant in Claude lists the LePatron skills to its model without the person asking, and follows their new versions within the hour.
- Every skill has three ways in, the installed skill, the resource and the prompt, and one framed text: a change to what a skill says shows in all three. Only a task skill's prompt carries its expertises in full; the resource and the installed skill point to them.
- The notifications stay in one process: a client connected to another process or instance learns a change within the hour of its cache, not at once.
- The skillId and the Skills extension's name differ: whoever reads a client's list of skills reads the hyphenated name, and the header gives the skillId back.
- The usage skill must change with every new tool: the test makes it a release's business, not someone's memory.
- The Skills extension is experimental in the SDK: how it is wired to a server may change in a minor release, and the SDK is pinned.

## Considered options

- **Serve every skill and expertise, the catalog whole**: rejected. An assistant would install what `find_skills` never answers it, and a feature skill not marked for assistants was kept from them on purpose.
- **Serve the expertises as skills of their own**: rejected. An expertise is read through the skill that consumes it, or by `find_applicable_expertises`; as skills, they would crowd the model's list with know-how that tells no task.
- **Withdraw the prompts and the resources once the skills are served**: rejected. Most clients do not serve the extension yet, and some users turn it off.
- **The usage skill in the database, edited in the back office**: rejected. It describes the code: it must change with it, in the same release, under its test.
- **Name a skill by its title**: rejected. A title changes and may collide; the skillId is stable and already the item's name everywhere.
- **No cache, read again on every use**: rejected. A client would fetch every skill on every session, and the digests already say what changed; the drafts mode alone needs no cache.
