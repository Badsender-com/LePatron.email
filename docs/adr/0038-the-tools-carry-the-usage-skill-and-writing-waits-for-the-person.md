# The tools carry the usage skill, and writing waits for the person

- Status: proposed
- Date: 2026-12-05
- Epic: #1820
- Amends: ADR 0021 (two converging retex make a change at once), ADR 0034 (the usage skill is served as an installed skill and a resource, which the server's instructions point to)

An assistant reads the usage skill through the server's instructions, its resource, or the Skills extension. Some clients pass none of the three: a connector added through claude.ai passes neither the instructions nor the resources, and a command line client reads the instructions only after its first tool call. What every client reads is the tools' descriptions and their answers. And the instructions given to whoever manages the platform write without asking: they report their own retex as they occur, and, when two converge, propose the change at once, a draft written in production that the person never agreed to. In a development session that works on production, retex and drafts pile up as the work goes. We let the tools carry the usage skill, and the writings that leave something behind wait for the person.

**`fetch skill:using-lepatron` reads the usage skill**, for every connected user, as it is served elsewhere. It is still no skill of the catalog: `search` and `find_skills` never list it, and its name is reserved, refused to a skill of the catalog in the back office as through `create_task_skill`.

**The tools an assistant calls first point to it.** The descriptions of `search`, `fetch`, `find_skills`, `find_applicable_expertises`, `list_workspaces` and `list_mailings` say, in a fixed sentence: read the usage skill first, fetch `skill:using-lepatron`. A test holds the sentence to that list. Not every tool: twenty descriptions repeating it would weigh on each. Not the first answer of a connection: the server keeps nothing between two requests.

**Three kinds of writing, by what they leave behind.**

1. **Reporting**, without asking, telling the person in one line: `report_usage`, and `report_retex` for a super admin, signals someone reads later; `use_drafts` too, which changes only what the connection reads.
2. **Writing once the person agreed in the conversation**: `create_expertise`, `create_task_skill`, `propose_expertise_change` and `propose_skill_change`, even when two retex converge; `dismiss_retex` and `resolve_usage_report`, which close what others reported. The assistant offers ("two retex converge: shall I draft the change?") and writes after a yes.
3. **Publishing and opening**, as before: the form or the confirmation key (ADR 0035).

A feedback stays what the person says of LePatron (`submit_feedback`), and a client user's retex keeps its approval (ADR 0021, 0035).

**The agreement is the conversation's.** No parameter carries it, and no form asks it: a draft reaches no client until a person publishes it, a closed retex stays readable, and a flag the assistant fills in itself proves nothing. The rule goes where every client reads it: the description of each tool of the second kind says it writes only once the user agreed to it in the conversation; the server's instructions and the usage skill say the same, and no longer say "without asking" nor "at once".

**MCP exposure: now, texts and a reading.** No tool writes anything new: ADR 0012 and ADR 0014 stay as they are.

## Considered Options

- **The usage skill's sentence in every tool's description**: rejected. Six entry tools are enough to be read before any other call.
- **A notice in the first answer of a connection**: rejected. The server is stateless per request; knowing a connection's first call would need state it does not keep.
- **An `approvedByUser` flag on the writing tools**: rejected. The assistant fills it in itself, as it says the words; the flag adds a field and no proof.
- **A form before every draft (ADR 0035)**: rejected. A draft is reversible and published by a person; a form at each one would stop the drafts the retex loop asks for.
- **Asking before a super admin's own retex too**: rejected. A retex is a signal read later and closed when wrong; asking at each would stop the reports ADR 0021 asks for.
