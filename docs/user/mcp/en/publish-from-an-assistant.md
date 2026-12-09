# Writing, publishing and opening skills from an assistant

This page is for the platform company's team: the people who may manage the platform, that is the super admins. A company user sees none of these tools: their assistant reads LePatron without changing anything ([Connect an assistant](./connect-an-assistant.md)).

From an assistant connected with the writing right, you can:

- write drafts of skills and expertises;
- try them before they are published;
- publish a draft, in two steps;
- open a published skill or expertise to every company, or keep it to the platform company again.

## Connecting with the writing right

Connect the assistant as usual, and pick the platform company. On the consent screen, a box **"Also write, publish and open skills and expertises"** shows, unticked, for a super admin only, and only once the platform company is picked: it is not offered on a connection to a client company. Tick it for an assistant of the platform company's team, and for it alone: it gives the connection the `skills:write` right.

That right is not enough on its own. At every call, LePatron checks again that you may manage the platform and that the connection is to the platform company: if either no longer holds, the writing tools are refused, even on a connection that had the right.

Without the box, these tools do not show in the assistant.

## Writing a draft

| Tool                       | What it does                                                          |
| -------------------------- | --------------------------------------------------------------------- |
| `propose_expertise_change` | writes a change to an expertise in its open draft, or opens a new one |
| `propose_skill_change`     | the same for a skill                                                  |
| `create_expertise`         | creates an expertise, as a draft                                      |
| `create_task_skill`        | creates a task skill, as a draft                                      |

The assistant asks first, then writes: it offers the draft ("two retex converge: shall I draft the change?") and calls these tools only once you agreed in the conversation. No form asks it: a draft reaches no company until a person publishes it.

A draft is read by the platform company's team only. LePatron's users and the companies' assistants always read the published version.

## Trying a draft

The `use_drafts` tool turns the drafts mode on for the connection: every skill and expertise is then served at its latest draft, when it has one, the expertises a skill consumes included. Each content served from a draft says so.

The mode turns itself off after four hours, and at each new connection. Ask the assistant to reload the skills and expertises when it offers to.

## Publishing a draft, in two steps

The `publish_draft` tool publishes a draft of a skill or an expertise. It goes in two steps, with a check in between that runs on the server.

**First step: the check.** The assistant calls the tool without a key. Nothing is published. LePatron starts the publication guard, the same as in the back office, and answers at once, with what it will replay:

- the features that use this skill or expertise;
- the number of AI calls the check makes.

The check runs on the server, three AI calls at a time at most: count a minute or more. The assistant reads it again with `read_publication_check`, which changes nothing, until it is done. Once done, it shows:

- each test case of the feature skills concerned, with the active version and then with the draft;
- the feature skills without a test case;

and a **confirmation key**. A difference warns you, it never blocks: you decide. A check that could not end says so; start it again.

**Second step: the publication.** If you agree, the assistant calls `publish_draft` again with the key. The draft becomes the active version, and LePatron's features read it at once.

The first answer and the publication also say what the publication warns of, without stopping it: for a task skill, the expertises it consumes that are not published, or that are kept to the platform company while the skill is open to every company.

**An item with several drafts.** When a skill or an expertise has more than one draft, the tool does not choose: it lists them, and the assistant gives the version to publish (`version`, for instance `2.1`) at every call. With one draft, nothing is to give.

**Change log and release note.** Every version, minor as major, is published with its change log (`changelog`) and its release note (`releaseNotes`), as in the back office: the draft's, or those you give the assistant. The release note says, in 500 characters at most, what changes for whoever uses the item: every company that reads it will see it ([Following what is new](./catalog-changes.md)). The change log says how and why the version was written: only the platform company, and a super admin through any connector, read it. Without them, the tool refuses before the check, and the assistant has to write them. The key is bound to them: give the same at both steps.

**On a copy** (staging, development), the item published is kept on the copy, as the back office's publication offers by default: the next follow of production does not undo it. The answer says so (`keptOnCopy`).

The key is bound to that exact draft, to you, to the change log and release note checked, and to an hour. The tool refuses it in these cases:

| Case                                                                           | The tool's answer                                                                                                                               |
| ------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| the draft changed since the check                                              | "The draft changed after it was checked: call publish_draft without a confirmation to check it again."                                          |
| the key is more than an hour old, made up, or given for another item or person | "This confirmation key is not valid for this draft, or has expired: call publish_draft without one to check the draft again."                   |
| the change log or release note are not the ones checked                        | "The changelog or release notes differ from the ones checked: give the same ones, or call publish_draft without a confirmation to check again." |
| the item has several drafts and no version is given                            | ""…" has several drafts: give the version to publish.", with the drafts                                                                         |
| the item has no draft                                                          | ""…" has no draft to publish: write one first, or it is already published."                                                                     |

In the first three cases, run the check again.

The publication is recorded on the version, as in the back office: who published, from which application, and the guard's outcome (number of cases, of differences, feature skills without a case).

Publishing shows nothing to the companies: the audience decides who reads a skill or an expertise.

## Opening or closing an audience

The `set_audience` tool changes the audience of a skill or an expertise:

- `all` opens it to every company: in the editor's features, and in the assistants of the companies that have MCP access;
- `platform` keeps it to the platform company again.

It does so in two calls, as a publication does:

1. The first call changes nothing. It answers the version companies will read (`clientsRead`), what the change leaves behind, and a confirmation key.
2. Once you agree, the assistant calls the tool again with the same arguments and the key: the audience changes. The key holds for an hour, for this change, for you alone, and for the item as it was checked: if it changed in between, in any way, the tool refuses (""…" changed after the check…"), and checking again is enough.

When the audience is already the one asked, the tool says so (`changed: false`) and changes nothing, at either call. On a copy (staging, development), the item is kept on the copy, so the next follow of production does not undo the change; the answer says so (`keptOnCopy`).

Companies always read the active version, never a draft. A skill or expertise never published is not opened: ""…" was never published: publish a version before opening it." Nor is an archived one, until a version of it is published again: ""…" is archived: publish a version of it again before opening it." The back office refuses the same, with "This item was never published…" or "This item is archived: publish a version again before opening it to all companies."

Closing an audience is immediate: the companies' assistants no longer read it at their next call.

The tool follows the same rules as the back office:

- **Opening a task skill:** the answer lists the expertises it consumes that stay kept to the platform company (`platformOnlyExpertises`): the other companies' assistants follow the skill without them. To open some of them too, ask the assistant to check again with them (`openExpertiseIds`), then to confirm. Opening an expertise also applies it, at once, to the editor features of every company: choose them one by one.
- **Keeping an expertise to the platform company again:** the answer lists the task skills open to every company that consume it (`openTaskSkills`): they no longer receive it at the clients.

## Confirming in a form of your assistant

When your assistant can show the forms of an MCP server (elicitation, in the 2026 version of the protocol), LePatron asks for your agreement itself, not the assistant:

- **to publish:** at the second call of `publish_draft`, a form gives the version, how many test cases were replayed, how many fail and how many differ (a difference warns you, it never blocks), what the publication warns of, as sentences, the pitch every company will read, and the release note;
- **to open or close:** at the second call of `set_audience`, a form gives the version companies will read, the expertises opened with the skill (they apply at once in every company's editor), the pitch every company will read, and what the change leaves behind. For a skill already open whose expertises alone are opened, the form says so in its own words.

The text the assistant wrote, such as the release note, comes before what LePatron checked, shown as written by the assistant, on one line and shortened when it is long: read it in full in the conversation.

The form is written in the language of your LePatron account, as the e-mails LePatron sends you (English by default), whatever the language of your conversation. The release note stays in French, as the skills are. It asks you to choose between yes and no ("Yes, publish" or "Yes, open", and "No"); only an explicit yes publishes or opens:

- **yes:** LePatron publishes, or changes the audience;
- **no, or the form closed:** nothing is published or changed, and the tool asks you nothing more. A no to a publication is kept in the history of its check, as a cancel in the back office is; the draft stays as it is, and publishing it later takes a new check.

With such an assistant, the confirmation key is no longer enough: your answer publishes or opens, not the assistant. Your answer always counts: a no stays a no, even if the assistant calls the tool again with the key. The assistant still shows you each test case before and after in the conversation. An assistant that cannot show these forms confirms with the key, as described above.

This holds for an assistant that really shows you the form: LePatron cannot check what your application displays. Connect an application you know.

## Why the assistant asks you to confirm

`publish_draft` and `set_audience` are declared as tools that change LePatron, so assistants ask for your agreement before running them. Read what they are about to do before you accept: the decision is yours, the assistant only carries it.

## What the call log keeps

As for every MCP call, the log keeps the person, the application, the tool called, the item's identifier, the time, the duration and the outcome (succeeded or failed). It keeps neither the drafts' content nor the confirmation key. For `set_audience`, it also keeps which way the audience was asked to go, and whether the call only checked it (`audience:all:check`) or applied it (`audience:all`, `audience:platform`).

## If the tool refuses

| Answer                                                                                                                                                            | Cause                                                                                                |
| ----------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| "Not allowed: publishing skills and expertises needs the skills:write scope, the right to manage the platform, and a connection to the platform company."         | the connection lacks the writing right, is to a client company, or you no longer manage the platform |
| "Not allowed: opening or closing skills and expertises needs the skills:write scope, the right to manage the platform, and a connection to the platform company." | the same, for the audience                                                                           |

In both cases, connect the assistant again to the platform company with the writing box ticked, if you may manage the platform.
