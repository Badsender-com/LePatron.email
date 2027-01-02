# Rephrasing writes a new text: the model rewrites the words, the code keeps the links, and asks only when it cannot write

- Status: proposed
- Date: 2026-12-31
- Epic: #1926

A user wants to try another way of saying what a block or a text field says: clearer, shorter, warmer, or by their own instruction. **Reformuler le texte** is an AI action on a selected block or text field. It shows the rewritten text before anything changes in the email; a field is then replaced, a block replaced or duplicated with the new text in the copy, to compare both or prepare an A/B test. The spelling correction (ADR 0011) places small changes inside the existing HTML; a rewriting has no such places, since the whole sentence changes. What must not change, the links and the personalization variables, is therefore held by the code, not by an instruction to the model.

## Decisions

- **A feature skill of its own, `redaction.reformulation`, for a field as for a block.** One contract: the fields in, versions out, each version holding the fields it rewrites. A field gets three versions, from different angles; a block gets one, since three versions of a whole block are too long to compare. "Proposer d'autres" sends back the versions already seen. It runs on the text generation feature, like the other actions (ADR 0042): same engine, quotas, rights and rate limit.
- **Eleven orientations, and a free instruction, one of the two at least.** Clarity and length: plain language, shorter, longer. Tone: punchier, more diplomatic, more formal, warmer, more playful. Angle: reader's experience, reader's benefit, educational. The code holds their identifiers and labels; what each asks for is written in an expertise, so that it changes without a deployment. "Plain language" is not an action of its own: it is this action with that orientation.
- **The text is rewritten in its own language.** The instruction and the interface may be in another one. The angle and the questions, which the user reads, are in the language of the interface. The server sets aside, as for a broken link, a text that came back in another language: on a benchmark of thirteen models, two small ones answered an English email in French more often than not. It tells the language by its small words, in seven languages, and lets through what it cannot tell.
- **The model never sees the address of a link.** The editor sends each field as text with markers: `{link1}…{/link1}` around the words of a link, `{bold}…{/bold}` around bold words, `{nbsp}` for a non-breaking space, as the correction does. The address and the look of the link stay in the editor, which puts them back by number.
- **The server checks what comes back, field by field.** Each link is there exactly once, not empty, and no other; the personalization variables are the same, each as many times; no bold where the original had none. The words in bold may be others. In a field, a version that breaks a rule is set aside and counted. In a block, the field that breaks a rule is left out of the version and keeps its text, and the panel names it: one bad button must not lose a good title.
- **The typography is set by the code.** An ordinary space where a non-breaking one belongs becomes one, and the apostrophes take the form of the original, whatever the model. No space is ever added: where one belongs depends on the language.
- **A new figure is flagged, not refused.** A number absent from the original, the instruction and the answers may be an invention or a rewriting ("deux" become "2"): the code cannot tell, the user can.
- **The form of address is kept.** "Tu" or "vous" stays, unless the instruction or the orientation asks to change it. This is a rule of the skill, checked by its test cases: no code tells it reliably in every language.
- **Questions are the exception.** When the request cannot be met with the text, the email, the orientation and the instruction, the skill answers one to three short questions instead of versions. Asking for the reader's benefit of a text that names none is such a case; a text that could merely be better with more detail is not. The answers are facts the rewriting may use. **There is one round:** once the user answered, or chose to go on without answering, the server tells the skill it may no longer ask, and refuses an answer that asks again. Without answers, the skill writes with what it has and invents nothing. The server keeps nothing between the two requests: the editor sends the questions back with their answers.
- **A family of its own, `rephrasing`.** Its steps (questions, versions of several fields, a choice per field, replace or duplicate) fit neither the proposals, which write one text into one field, nor the corrections.
- **A block is applied field by field.** Every rewritten field is ticked; the user unticks those to keep as they are. In a duplicate, an unticked field keeps the text of the original.
- **Applying is one step of the undo, duplicating included.** Undoing a duplication removes the copy. A fixed block of the template, outside the lists of blocks, is offered replacing only: the template gives it no place to be duplicated. So is any block to a user who may not edit the structure of the email (`mailing.edit-structure`), a writer for instance: a copy is a new block.
- **Bold and links are the only partial styles kept.** A style that covers the whole field, such as its color or size, is kept. One that covers a few words cannot follow a rewritten sentence: the panel says it will be lost, before applying.
- **Not for the subject, the preheader or the alternative texts.** The first two have their own actions, with their own rules of length; an alternative text describes an image the model does not see.
- **A transversal expertise that names the scope is read; the others are not.** The rewriting needs the writing principles, plain language, and the promise and its coherence, which are transversal, but not every transversal expertise of the category: the prompt would grow with each new one. The filter of the feature keeps a transversal expertise only when it also carries the scope `reformulation`.

## Considered options

- **Send the HTML and ask the model to keep it.** Simpler, but a model changes or drops an address without a trace, and a wrong link in a sent email cannot be called back.
- **Let the skill ask whenever it would help.** Better texts at times, but a form before each result slows down every request for the few that need it. The answer comes first.
- **One request per field for a block.** The title, the text and the button would no longer answer one another.

## MCP exposure

Never as a tool: an assistant connected through MCP already rewrites text by itself, and LePatron writes nothing into a mailing from there. It reads the same expertises, once they are opened to its company.

## Consequences

The skill is published after the code that reads it is deployed, for the platform company alone at first: the action stays hidden from clients until it is opened to every company, after the recette (ADR 0013). Its test cases cover at least an email in a language other than French, links, bold, the form of address, a request that must ask a question and one that must not.
