# A new item arrives published, and a missing schema imports as a draft

- Status: proposed
- Date: 2026-12-10
- Issue: #1867
- Amends: ADR 0018 (the active version of the file arrives as a draft; a skill whose schema the target lacks is blocked)

Tried live, importing the skills of one instance into another: every item arrived as a draft, so each one had to be published again by hand on the target, though it was published where it came from and nothing on the target served it yet. A skill naming a schema the target's code did not hold yet was blocked, though the model has accepted since ADR 0019 a draft that names one, and refuses only its publication. We keep the status an item has at its source when the target does not hold it, and let a missing schema through as a draft.

**A new item arrives published.** An item the target does not hold is written, its past versions archived (ADR 0031), then its version is published through the same gate as a publication from the back office: schemas known, consumed expertises here, a task skill's procedure, release texts. The human review ADR 0018 asked for protected what the target already served; a new item replaces nothing, and it still reaches the platform company alone, not served to assistants, until someone opens it (ADR 0013). A new item a feature of this instance's code uses, a feature skill it names or an expertise its filters match, arrives as a draft instead: its publication waits for the publication guard, which replays the feature's calls (ADR 0019), and the import never runs it. The preview says so, naming the feature.

**What the gate would refuse is said before.** The preview runs the publication gate at no cost on each new item as it would be written, and an item it refuses is announced as a draft, with the reason; a consumed expertise the file brings is left to the import. A skill whose consumed expertise this import left as a draft stays a draft too: published before it, it would be served without it.

**An update stays a draft.** An item the target holds arrives as a draft beside its active version, which keeps serving until a person publishes it, as ADR 0018 says.

**A missing schema imports as a draft.** A skill whose version names a schema this instance's code lacks is no longer blocked: it is written as a draft, new or update, with a warning in the preview and in the report, and published once the code that holds the schema ships. A task skill whose consumed expertise is missing here arrives as a draft too.

**A refused publication leaves a draft.** When the gate refuses the publication of a new item, the item stays as written, a draft, and the report gives the reason, with what the refusal names (schema, fields, expertises, maximum). Nothing is undone: the import goes on item by item (ADR 0018).

**A version without release texts is published with a note naming its origin.** Versions published before release notes were asked for (ADR 0031) carry none, and the gate requires them: the import gives "Version importée depuis <origin>." for the missing text, the origin cut to 200 characters, never a change it does not know.

**The preview and the report say it.** Each importable item of the preview says how it arrives, published or as a draft; the report lists the items published apart from the drafts to review.

Out of scope: publishing an update at import, and carrying drafts between instances, which stay where they are written (ADR 0018).
