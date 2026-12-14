// The rules of the import modal of the skills export (ADR 0018), apart from
// the modal so they are tested on their own.

const IMPORTABLE = ['new', 'update'];

// One key per item of the file: an expertise and a skill may share an id.
export const keyOf = (item) => `${item.kind}:${item.id}`;

// Only a new item or an update can be imported; an item up to date has
// nothing to bring, a blocked one says why.
export function isSelectable(item) {
  return IMPORTABLE.includes(item.state);
}

// Checked at first: everything that can be imported.
export function defaultSelection(items) {
  return items.filter(isSelectable).map(keyOf);
}

// A list reads better joined than as "a,b".
const joined = (params) =>
  Object.fromEntries(
    Object.entries(params).map(([key, value]) => [
      key,
      Array.isArray(value) ? value.join(', ') : value,
    ])
  );

// What a warning of the preview fills its words with: the expertises it
// names, the schemas this instance lacks, the features that use the item,
// the nature the imported version brings, in words (`t`), or why a
// publication was or would be refused, its code in words with what it names
// (`errorText`).
export function warningValues(warning, t, errorText = (code) => code) {
  const { code: _code, message, ...named } = warning;
  return {
    ids: (warning.expertiseIds || []).join(', '),
    schemas: (warning.schemaIds || []).join(', '),
    features: (warning.features || []).join(', '),
    nature: warning.nature ? t(`aiSkills.natures.${warning.nature}`) : '',
    reason: message ? errorText(message, joined(named)) : '',
  };
}

// The selection, as the import route takes it.
export function importPayload(keys) {
  const idsOf = (kind) =>
    keys
      .filter((key) => key.startsWith(`${kind}:`))
      .map((key) => key.slice(kind.length + 1));
  return { expertiseIds: idsOf('expertise'), skillIds: idsOf('skill') };
}

// How many items each outcome of the import holds.
export function reportCounts(report) {
  return ['created', 'updated', 'skipped', 'failed'].reduce(
    (counts, outcome) => ({
      ...counts,
      [outcome]: (report[outcome] || []).length,
    }),
    {}
  );
}

// What the import wrote, each linked to its page in the back office, with
// what to know about it.
function linksOf(report, keep) {
  return [...(report.created || []), ...(report.updated || [])]
    .filter((item) => keep(item))
    .map(({ kind, id, version, warnings }) => ({
      id,
      version,
      to: kind === 'skill' ? `/ai-skills/${id}` : `/ai-expertise/${id}`,
      warnings: warnings || [],
    }));
}

const isActive = ({ status }) => status === 'active';

// The new items the import published, as they are where they come from
// (ADR 0039).
export function publishedLinks(report) {
  return linksOf(report, isActive);
}

// The drafts the import wrote, where a person publishes them, with what to
// know before publishing them. A report without a status, from a server
// before ADR 0039, wrote only drafts.
export function draftLinks(report) {
  return linksOf(report, (item) => !isActive(item));
}
