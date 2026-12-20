# The mailbox summary simulation is an analysis: the code reads the email, the model only simulates

- Status: proposed
- Date: 2026-12-20
- Epic: #1879

Apple Mail, Gmail and Outlook now summarise an email with AI before or when it is opened. Before sending, a user wants to know what each of them would keep, what action the reader would understand, and which facts of the offer risk being lost. **Simuler le résumé des messageries** is an AI action on the whole email, in the AI panel, with nothing selected. It shows one simulation per mailbox restitution (Apple's list line, Apple on opening, Gmail, Outlook), each with the action it lets the reader understand, then the facts at risk, what the mailboxes do not read, and the limits of this email. It writes nothing into the email. It replaces the idea of #1236, which offered three or four generic bullets: a single summary would hide that each mailbox reads a different part of the email.

## Decisions

- **A feature skill of its own, `qc.simulation-resume`.** ADR 0013 gives a task skill no path in the editor, so the task skill `qc.resume-messagerie`, which assistants run through MCP with `get_mailing`, stays as it is. The feature skill writes the same method a second time; the knowledge lives once, in the two expertises both read (`qc.lecture-ia-messageries`, `redaction.ecrire-pour-resumes-ia`). The feature finds them by their scope, `resume-messagerie`, like every feature (ADR 0013), not by the task skill's ordered list.
- **It runs on the text generation feature.** Same integration and model, same quotas, same editor flag (ADR 0020), same rights as generating the subject. This widens what ADR 0016 calls text generation, which only wrote text so far: an analysis needs no setup of its own from each company. A feature type of its own comes when a second analysis needs its own model.
- **The code reads the email, the model simulates.** The editor builds an email reading from the render: the subject, the preheader, then the blocks in order, each with its role (title, text, button, image with its alternative text, header or footer of the template). The code decides what is read and what is not, the position of each block, and the main button: the first button of the body, outside the template's header and footer; the others go to the model as competing actions; without a button, blocks are placed in thirds of the body. ADR 0016 already says what is counted is computed in code. The server still never reads the saved mailing: what the user sees, saved or not, is what is simulated.
- **A structured output, fixed labels around it.** The skill returns the simulations, the facts at risk (fact, risk among not read, probably left out and ambiguous, reason, mailboxes, rule ids), the unread content that carries information and the limits, through a zod schema. The code drops a rule id that the writing expertise does not hold, as it screens the subject proposals. The warning that this is a simulation, the display conditions of each mailbox and the date of verification are fixed labels of the panel, the date being the one of the reading expertise's version: they never vary with the model. Simulations are written in the email's language (its locale when the taxonomy gives one, ADR 0023, otherwise detected and returned by the model), the rest in the user's language.
- **A third action family, analysis: run, read, run again.** ADR 0010, amended by #1192, foresaw that reading the email would bring its own steps. Nothing is stored: the result lives while the panel is open, and once the email changes the panel says so and offers to run it again. A stored result would soon be wrong, and two runs never give the same summary anyway.
- **No brief in this version.** The task skill can compare the email with a brief to find a condition missing from it; the action has no field for one.
- **A request that waits for its answer.** The output is long, but it stays one request, with a longer timeout and a pending state. If the recette measures more than 30 seconds on average, it becomes a job, like the export to an image host.
- **The seven test cases of the recette become the feature skill's test cases.** Their input is an email reading, their expected output a diagnosis, never a summary: the publication guard replays them at each version.

## MCP exposure

Already there, nothing new. An assistant connected through MCP runs the task skill `qc.resume-messagerie` on a mailing it reads with `get_mailing`; the feature adds the editor's way to the same knowledge, not a tool.

## Consequences

The feature skill is created for the platform company alone: the action stays hidden from clients until it is opened to every company, after the recette (ADR 0013).
