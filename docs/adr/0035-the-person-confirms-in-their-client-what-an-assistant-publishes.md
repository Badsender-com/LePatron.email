# The person confirms in their client what an assistant publishes, opens or reports

- Status: proposed
- Date: 2026-12-04
- Epic: (to come)
- Amends: ADR 0019 (publishing and opening from an assistant, in two steps), ADR 0021 (the user's approval of a retex)

Publishing a draft, opening an item to every company and reporting a retex from an assistant all wait for the person's agreement. Today the server cannot tell whether that agreement was given. `publish_draft` and `set_audience` answer a confirmation key at their first call and take it back at the second; `report_retex` takes `approvedByUser: true`. In both cases the model sends the proof, and a model that skips the question, or misreads the answer, publishes, opens or reports all the same. A retex may carry a client's words: the agreement to send it must be the person's.

The MCP elicitation lets the server ask the person itself: the client shows a form whose words the server wrote, and answers with what the person chose. In the 2026 protocol it rides the call itself: the tool answers that it needs the person's input, with the form and a state the client sends back, and the client calls again with the answer. It needs no session, and so works with our server, built on every request (ADR 0012). In the 2025 protocol, which our endpoint serves without a session, a server cannot send the client a request: no form there.

**Elicitation in this epic; the tasks later.** The 2026 protocol moved the tasks out of its core into an extension, which the SDK 2.4.0 does not serve: it keeps their vocabulary only. Writing that extension by hand means writing it again with the next SDK. The publication check is already a task of the server (ADR 0019), read again with `read_publication_check`; it becomes an MCP task once the SDK serves the extension, in an epic of its own.

**Three confirmations go through the person.** The confirmation of `publish_draft`, once its check is done; the confirmation of `set_audience`; and a user's approval of a retex when they are not a super admin. Writing and trying drafts and dismissing a retex stay as they are: they bind the platform company alone, and are undone.

**Whenever the client can, the person confirms.** A client that declares the elicitation, in form mode, in its request, is asked the user's confirmation, and the confirmation key alone no longer publishes or opens anything for it: it brings up the form. A client that does not declare it, and any client in the 2025 protocol, confirms with the key, as before. The client declares what it can; the model does not choose. The tools do not change: no new tool, no new argument, no new scope. The second call of `publish_draft` and `set_audience` is the same; to a client that can, it answers the form, carrying the key as its state, and publishes or opens when the client calls again with the person's yes. `read_publication_check` stays a read: it never brings up a form, which leads to a write. `report_retex` asks at its first call, and `approvedByUser` is then ignored.

**The form says what matters, in the account's language.** A message and one yes-or-no field. For a publication: the version, how many test cases were replayed and how many differ, what the publication warns of, and the release note; the assistant still shows each case before and after in the conversation. For an opening: the version opened, what the change leaves behind, the expertises kept to the platform company. For a retex: what it says and the passage it is about. The client shows the form to the person as it is, with no model to translate it, and the protocol tells the server no language of the conversation: the words are in the language of the person's LePatron account, French or English. A form written by the model, in any language, was rejected: the person would decide on the model's words, which is what the confirmation is meant to avoid. The facts of the form, versions, counts and identifiers, read in any language, and the release note is in French as the skills are.

**The state the client sends back proves nothing by itself.** It comes back from outside and is checked as a confirmation key is. For a publication or an opening, it is the key, already bound to the draft or the change checked, to the person and to an hour. For a retex, it binds a digest of the retex's arguments, the person and an hour, signed the same way: the retex kept is the one the person read. A state that does not verify, has expired or does not match the arguments is refused as an invalid key.

**A no changes nothing.** A person who declines or cancels the form is answered: nothing published, opened or sent. The tool does not ask again by itself. A retex declined is counted as one dropped for want of approval, as today.

**The company's permission comes first.** A super admin reports a retex without a form, as soon as it occurs (ADR 0021). For another user, the company's permission is checked before the form: the person is never asked to approve a retex their company refuses anyway.

**MCP exposure: now.** The epic is about MCP alone. It adds no tool, no capability and no scope: it makes the confirmations the server already takes the person's own.

**Tested through the protocol.** The seam is the MCP server as a client calls it, through the test harness. In the 2026 protocol, a client that declares the elicitation answers each form as the test says, accepting, declining or cancelling. The tests check the form's message and field in the account's language, that a no publishes, opens and sends nothing, that the key alone publishes nothing for such a client, that a changed state or a retex changed between the two calls is refused. A client without the capability, and the 2025 protocol, keep the key, as the existing tests check.

## Consequences

- Through a client that can, nothing is published, opened or reported for a client user without the person saying yes in a form the server wrote.
- Whether Claude speaks the 2026 protocol decides whether its users see the forms: until it does, they keep the confirmation key. A walkthrough in a real Claude settles it.
- A person whose assistant speaks another language than their account reads the form in French or in English.
- The publication check stays a task read again by the assistant until the SDK serves the tasks extension.

## Considered options

- **Write the tasks extension by hand**: rejected. The SDK does not follow it yet; it would be written again.
- **Keep the confirmation key valid alongside the form**: rejected. The model could send the key without asking, and the form would guarantee nothing.
- **A form in the language of the conversation, written by the assistant**: rejected. The person would decide on the model's words.
- **A language given by the assistant, with the server's own texts**: rejected for now. The server has texts in French and English only, so any other language would fall back to the account's.
- **Show each test case before and after in the form**: rejected. A form is a message and a few fields; the assistant shows the cases in the conversation.
