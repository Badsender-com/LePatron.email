# The right panels share one shell; comments move to Vue, an approval is an event, and an email is ready by one rule

- Status: proposed
- Date: 2026-11-05
- Completes: ADR 0010 (one right-hand place, one open at a time), ADR 0003 and 0009 (quality control)
- Amends: ADR 0004 (who may approve an email), ADR 0010 (how the editor knows the AI is allowed)
- Design reference: `docs/design/refonte-panneaux-droite/`

ADR 0010 gave the comments, the quality control and the AI panel one place and one "which panel is open" state, but each panel still draws its own header, close button, foot, empty and loading states, with three sets of tokens; the comments panel is Knockout markup that Vue cannot wrap. We redesign the three panels at once, on one grammar the left bar can later take up, and settle on the way four rules the panels disagreed on.

**One Vue shell, one root per panel.** A shell component draws what every panel has: the non-modal dialog, the header and its close button, the scrolling body, the foot, the empty, loading and error states. The Knockout `rightPanel` binding keeps what it does today on the panel's container: one panel open at a time, hidden and inert when closed, Escape, focus on open and back to the button that opened it. Each panel keeps its own Vue root inside its container, and one mixin mirrors Knockout observables into Vue, instead of three hand-written bridges.

**The comments panel is rewritten in Vue.** Its state moves to a controller of Knockout observables with no DOM, as the AI panel's did (ADR 0010, amendment), so the pieces that live in the canvas and stay in Knockout read and write the same state: the comment markers rail beside the email, the "Comment this block" block tool, the quality control's "Add a comment", the comment counter. The panel is rebuilt directly in the new design, rather than first styled in Knockout then ported.

**The panel buttons leave the top bar for a vertical rail**, below the top bar, on the right edge. An open panel sits between the rail and the canvas and pushes the canvas; below about 1450 px of window width, the email partly goes under the open panel. The left bar does not fold to make room.

**The filter of the comments only reads; the target of a new comment is explicit.** Filtering the list on a block no longer means commenting that block. The foot of the panel names the target ("Sur : Tout l'email" or the selected block), which follows the canvas selection by default and can be changed. The active marker of the rail is the target's. Once a comment is sent, the target goes back to following the selection.

**A block has one name in the three panels**: its type and its place among the blocks of the email, « Content · bloc 3 », on a comment, in the « Sur » field, on a marker of the rail, on a finding of the quality control and a correction of the AI panel; a block outside the main list (a header, a footer) by its type alone. The filter chip of the comments shows the type alone, with its count (« Cover · 1 »). Blocks are no longer numbered among those of their type (« Hero #2 »).

**Comments refresh every 30 seconds** while the panel is open and the browser tab is visible, and at every reopening, with one request per cycle. A comment already shown is updated in place, so a reply or an edit under way is not lost; new comments wait behind a "N nouveaux commentaires · Afficher" pill rather than shift the list under the reader. A reply or a deletion by another user applies at the next refresh: a reply joins its thread, a deleted comment goes; only new root comments wait behind the pill. A comment the user is replying to or editing is never removed nor replaced while that input is open: it stays, with what is being written, until the input closes or the user shows the new comments. The server checks the access to the email with a light read, not the whole email. Panel closed, nothing refreshes: the counter and the markers rail keep what was last loaded, and catch up at the next opening.

**An approval is an event of the thread, not a comment to resolve.** It stays in the comments collection, with its `decision`, but has no type, no priority and no block: the server forces them, and refuses to change them afterwards. It counts nowhere a comment counts: neither in the unresolved counters of the server, the editor and the email list, nor in the rail. Its default text is "Bon pour envoi" ("Ready to send"). It is neither resolved nor reopened, and nobody replies to it. Only its author edits its text, and only while they still hold `mailing.approve`. Its author, or whoever moderates the comments of the company, withdraws it by deleting it, as any comment. It holds until it is withdrawn or lifted: saving the email again, whatever changed, does not lift it. An email is approved when its last root comment not deleted is an approval, as before, and no blocking comment is open (below). A new root comment lifts the approval, and the thread says so; deleting that comment makes the email approved again; when the last two root comments are approvals, withdrawing the later one leaves the email approved by the earlier.

**No approval while a blocking comment is open.** The button is disabled with the reason; the server refuses the approval (409 `COMMENT_APPROVAL_BLOCKED`) when a root comment, not an approval, is unresolved and blocking; and computing "approved" requires no such comment, so reopening an older blocking comment, or a race between the check and the insert, lifts the approval by itself. Whoever may comment may resolve a blocking comment, its author or not: the rule holds the approval back while the blocking comment is open, not until its author agrees.

**Approving is a capability of its own**, `mailing.approve`, held by the reviewer and the three admins, not by the writer nor the regular user. See the amendment of ADR 0004. The other decision a comment may carry, `changes_requested`, is not a right: any role that comments may send it, and nothing reads it as one.

**An email is ready when no error or warning is left unignored and every check ran**; an info counts only if it is blocking. It is the rule the top bar badge already called `cleared`, renamed `ready`, and now the one rule for the badge of the rail button, the card of the quality panel and the banner of the send test tab, which counted errors only. On the badges, red means blocking and the accent means a number; the rule is about the badges, not the banners. With every check turned off there is no verdict, and the rail button has no badge. What blocks the download and the ESP export does not change: it reads the blocking findings, not this rule.

**A result from before an edit keeps what it said, and says it is to re-run.** Nothing is erased until the user runs the checks again: the findings and their counts stay. The rail badge keeps its colour (red for blocking findings, the accent for issues to fix) and shows the re-run arrow in place of the number; an email that was ready takes the neutral look, since it can no longer be said ready. The button's name and tooltip still give the count, then that the results date from before the last changes. The send test banner keeps its message and offers « Relancer le contrôle » and « Voir le contrôle »; « Relancer le contrôle » from the send test tab runs the checks in the background: the tab stays open and sending stays possible. When a check could not run, the banner offers both « Relancer le contrôle » and « Voir les résultats ». Running the checks again by themselves after an edit is investigated in #1704.

**The AI tools are hidden from whoever may not edit the content**, with every way into them: the server tells the editor, once, whether this user may use text generation on this email, from the same rule as the text generation routes. The "Outils IA" button, the panel and the registry of AI actions follow only this flag, `canUseTextGeneration`, and never wait for the current user to load: this amends ADR 0010, where the registry read the `mailing.edit-content` capability.

**Through MCP, the approval is read, never given.** An assistant sees the `approved` status of the mailing tools (`list_mailings`, `get_mailing`), which reads the same rule as the email list, the blocking comments included. It neither comments nor approves: an approval says, for the team, that the email may be sent, a binding act a person makes in the editor, looking at the email, not one an assistant makes on someone's behalf.

## Considered Options

- **A Knockout shell repeating the classes of the Vue one**, the comments staying in Knockout: two implementations of the same grammar, which drift as soon as one changes; and the comments panel, the largest file of the editor, stays the least tested.
- **One Vue root for the three panels**: mounting replaces the containers that carry the `rightPanel` binding, so hidden, inert, Escape and focus would have to be rewritten in Vue while the open state stays in Knockout.
- **The panel over the canvas, without pushing it**: the AI panel follows the selection in the canvas and corrections go to a block; a panel covering the email hides what it talks about, at every width.
- **An `Approval` model of its own**: "approved" would compare two collections, with their own routes and deletion, for no gain over a `decision` already stored.
- **An approval created resolved**: it would show folded, and reopening it would put it back in the counters.
- **A dedicated approval route**: it would change the route list and the guard test for a single flag on a comment; the capability is checked where the comment is created.
- **Clearing the badge and the banner as soon as the email changes**: the user loses what the last run found, often still true, until they run the checks again; and a grey « to re-run » badge says nothing of how much was left to fix.
- **Hiding the AI tools in the editor from the user's capabilities**: the capabilities arrive after the editor starts, so the button would appear late and shift its neighbours, and each way in would need its own check.

## Consequences

- The comments panel is migrated in steps that each leave the editor working: the rail and the controller first, then the views, then the switch; the old panel and its styles are deleted at the end.
- Approvals already stored as "blocking" or on a block stop counting as soon as the counters exclude approvals; no migration is needed for the counts.
- The "N errors are still to fix" banner of the send test tab now counts warnings too: its wording changes.
- Below about 1050 px of window width, the rail covers the right edge of the canvas even with every panel closed; accepted, as for an open panel below about 1450 px.
- A rail button's name and tooltip say the same words, its panel then what its badge says: the rail's tooltip neither describes the button nor writes to its live region, so a screen reader hears them once.
- Escape closes the innermost open menu of a panel (the target, the type, the priority) before the panel. The disabled "Approuver l'email" button is described by its visible reason; each rail button names its panel and what its badge says; the new comments pill is announced politely.
- An approval does not follow the content: an email edited after it was approved stays approved until someone posts a root comment or withdraws the approval.
- A reviewer may resolve a blocking comment posted by someone else, then approve.
- Approvals posted before this ADR, by a writer or a regular user who may no longer approve, are kept as they are and still count: no migration lifts them. The accepted edge case: a writer who deletes their own later root comments brings their old approval back, since it is again the latest root comment.
- A client may approve with a stale view: the server rule and the 30-second refresh, not the disabled button, keep a blocking comment from being approved over.

## Amendment: the right of the top bar

The top bar keeps its place and stays in Knockout; its right follows the same grammar as the panels, with the same tokens (`--primary`, `--accent`) as the panels' kit. It holds the preview (a segmented control), the history, then « Sauvegarder » and « Exporter » on the accent. The image gallery stays there until the left bar's own iteration takes it in. « Exporter » is the download when there is one way out, else a menu that a button opens and closes, and Escape closes. When the user may not save, « Sauvegarder » stays focusable and says why.
