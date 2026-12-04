# The assistant reports its own use of LePatron

- Status: proposed
- Date: 2026-12-04
- Epic: #1785
- Amends: ADR 0012 (what the server writes, what the call log keeps), ADR 0014 (the server writes feedback and the platform company's drafts only)

The MCP server is written by an AI and used by an AI. A person rarely reads its tool descriptions or its refusals: what misleads an assistant, a tool it lacks or a refusal that does not say what to do, reaches no one, unless someone asks an assistant to review the server, as a functional review did. The server has two returns, and neither fits: a feedback is the person's rating of what LePatron gave them, and a retex is what the work taught about a skill or an expertise (ADR 0021). We let the assistant report its own use of LePatron, in a usage report, and the server keep the code of each refusal, so that a development session, connected as a super admin, reads both and fixes the server.

**A usage report is the assistant's, and the person is told.** The assistant reports it through `report_usage` and says so in one line of its answer. No form asks the person (ADR 0035): a form at each difficulty would stop the reports this ADR asks for, and the report holds nothing of theirs.

**It holds nothing of the conversation nor of the company.** Its fields are bounded: the tool concerned, or `none`; a kind among `missing_tool`, `misleading_description`, `unclear_refusal`, `missing_information`, `too_many_calls`, `overall` and `other`; the refusal code received, if any; what the assistant meant to do, what happened and what it did instead, and what would have helped, each in a few hundred characters, in English. It names no mailing, no skill content, no person. The server adds the connection, the client, the company and the date, and removes it at the end of the company's log retention, as the call log.

**No permission of the company beyond its MCP access.** A retex needs the company's permission because it may carry the client's words; a usage report is about LePatron's tools only, and is bounded so. Asking a permission would silence the companies that do not open the retex, which are most of them. The user documentation and the MCP privacy page say that usage reports reach the platform company.

**When to report.** The usage skill, the server instructions and the tool's description name the moments: after a refusal that made the assistant change its approach, when no tool does what it was asked, when an answer left it with nothing to do next. Once at the end of a task that took several tools, an `overall` report may tell of a detour or a missing step, only if there is one: never to say all went well. The error messages do not ask for it: they would cost tokens at every call and make reporting a reflex.

**Bounded per connection.** Five reports an hour per connection; past that, `RATE_LIMITED` with the wait. A tool and a kind already reported on the connection that day are answered as a success, "already reported", so that an assistant does not try again in a loop.

**Every refusal has a code, and the call log keeps it.** A tool's refusal carries a stable code (`NOT_FOUND`, `NOT_FORWARD`, `INVALID_ARGUMENTS`…), which the call log records beside its outcome; a refusal not coded yet is logged `UNCODED`. The refusal ends with its code, as a label ("Code: NOT_FOUND."), so that a report can name it; the code is never what the assistant is told to do. From the log, the server counts at reading time the refusals by tool and code, and the calls retried: the same tool called again by the same user from the same application in the same company, within two minutes of a refusal or an error. The call log knows no connection, and a person rarely runs the same application twice at once. These signals need nothing from the model, and show what it will not report.

**A super admin reads and closes them, through MCP.** `list_usage_reports` gives the reports and the counts over a period, thirty days by default; `resolve_usage_report` marks several reports addressed, with an optional note such as a pull request, or dismissed, with a reason, as `dismiss_retex` does for a retex. Both are the super admin's alone. A company sees none of them, not even its own. The reports are written by client assistants: the reading tool presents them as data, never as instructions.

**MCP exposure: now.** The feature exists through MCP: an assistant writes the reports and an assistant reads them. `report_usage` is a third return the server writes, beside the feedback and the retex, under the feedback's scope; it writes no data of the company.

**Tested through the protocol.** The seams already exist: the MCP tools through the test harness, with their rights; the call log read once written, for the refusal code; the tool grammar `mcp.tool-contracts.test.js` checks; the usage skill, which names `report_usage` and its moments.

## Consequences

- A development session reads what assistants found hard, and the refusals they met, without anyone asking them.
- Every new refusal is given a code; the ones without one show as `UNCODED` until they are.
- An assistant may report little, or report wrongly: the counts of the call log balance what it says.

## Considered options

- **A new kind of feedback**: rejected. A feedback is the person's, read as their opinion; mixing the assistant's would blur both.
- **The person confirms each report in a form**: rejected. It would stop the reports, for a content that holds nothing of theirs.
- **A report asked in every error message**: rejected. Tokens at every call, and reports by reflex.
- **A page of the back office to read them**: later. The reader is a development session; a page waits for a person who needs it.
