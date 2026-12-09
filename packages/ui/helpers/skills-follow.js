// What the "Production and copies" tab of a copy shows of its follows of
// production (ADR 0019): the rules the tab reads, tested on their own.

// The lists of a follow's report.
const REPORT_LISTS = [
  'created',
  'updated',
  'moved',
  'removed',
  'upToDate',
  'kept',
  'failed',
];

// The outcomes of a follow, in the order the tab shows them: a draft
// production removed, and a previous version it no longer holds, are each
// counted apart from a whole item it removed.
export const FOLLOW_OUTCOMES = [
  'created',
  'updated',
  'moved',
  'removedDrafts',
  'removedVersions',
  'removed',
  'upToDate',
  'kept',
  'failed',
];

// An outcome is a list of items in a report, or a count.
const countOf = (value) =>
  Array.isArray(value) ? value.length : Number(value) || 0;

// What a removed entry removed: a previous version (`scope: 'version'`), a
// draft (another entry with a `version`), or the whole item.
const REMOVALS = {
  removedVersions: 'version',
  removedDrafts: 'draft',
  removed: 'item',
};
const removalOf = ({ version, scope }) => {
  if (!version) return 'item';
  return scope === 'version' ? 'version' : 'draft';
};

// The words of a removal the report details.
const REMOVED_KEYS = {
  item: 'removedItem',
  draft: 'removedDraft',
  version: 'removedVersion',
};
export const followRemovedKey = ({ removal }) =>
  `aiSkills.follow.${REMOVED_KEYS[removal] || REMOVED_KEYS.item}`;

function countIn(last, outcome) {
  if (!REMOVALS[outcome]) return countOf(last[outcome]);
  if (!Array.isArray(last.removed)) {
    return outcome === 'removed' ? countOf(last.removed) : 0;
  }
  return last.removed.filter((entry) => removalOf(entry) === REMOVALS[outcome])
    .length;
}

// The outcomes the last follow holds, the empty ones left out.
export function followOutcomes(last) {
  if (!last) return [];
  return FOLLOW_OUTCOMES.map((outcome) => ({
    outcome,
    count: countIn(last, outcome),
  })).filter(({ count }) => count > 0);
}

// Why a follow could not fetch or read production's answer, as the server
// words it: it stopped before its first item, so it wrote nothing.
const NOTHING_WRITTEN_REASONS = [
  'not_configured',
  'invalid_address',
  'unreachable',
  'token_refused',
  'production_error',
  'unreadable',
];

// Why a follow failed, as the server words it: the reasons above, one
// stopped before its end and found so by the next follow (`interrupted`),
// and one stopped on an unforeseen error past any one item (`failed`).
export const FOLLOW_FAILURE_REASONS = [
  ...NOTHING_WRITTEN_REASONS,
  'interrupted',
  'failed',
];

// The words of a failed follow, in the reader's language: a reason the
// page does not know says only that the follow failed.
export function followFailureKey(last) {
  const reason = last && last.reason;
  return `aiSkills.follow.reasons.${
    FOLLOW_FAILURE_REASONS.includes(reason) ? reason : 'unknown'
  }`;
}

// Whether a failed follow surely wrote nothing: one interrupted or stopped
// on an unforeseen error may have written items before it stopped.
export function followWroteNothing(last) {
  return NOTHING_WRITTEN_REASONS.includes(last && last.reason);
}

// Who followed: a person's button, or the night's scheduled command.
export function followLastKey(last) {
  return last && last.trigger === 'night'
    ? 'aiSkills.follow.lastNight'
    : 'aiSkills.follow.last';
}

// Who holds the follow running now.
export function followLockKey(lock) {
  return lock && lock.trigger === 'night'
    ? 'aiSkills.follow.lockNight'
    : 'aiSkills.follow.lock';
}

const STATUS_COLORS = {
  succeeded: 'success',
  partial: 'warning',
  failed: 'error',
};

export function followStatusColor(status) {
  return STATUS_COLORS[status] || 'grey';
}

// The words said once a follow ends, and their color: a follow that failed
// for some items is no success.
export function followDoneNotice(status) {
  return status === 'partial'
    ? { key: 'aiSkills.follow.donePartial', color: 'warning' }
    : { key: 'aiSkills.follow.done', color: 'success' };
}

// The page of an item in the back office.
export function itemPath(kind, id) {
  return kind === 'skill' ? `/ai-skills/${id}` : `/ai-expertise/${id}`;
}

// The code a failed item is refused with: words of the application, never
// the server's own sentence.
export function followItemErrorKey(failure) {
  const code = failure && (failure.code || failure.message);
  return code ? `aiSkills.errors.${code}` : null;
}

const listOf = (report, name) =>
  report && Array.isArray(report[name]) ? report[name] : [];

/**
 * What a follow's report says item by item, beyond its counts:
 * - `moved`: the copy's work set aside in a new item of the copy, linked;
 * - `removed`: what production no longer has, gone from the copy: a draft
 *   or a previous version (its `version`, and what it was as `removal`) or
 *   the whole item (no version), each with a unique `key`;
 * - `kept`: an item kept on the copy that production changed since;
 * - `warnings`: what an item written brings that the copy lacks, each said
 *   once though an item stands in several lists.
 *
 * @param {Object} [report] a follow's report, or the last follow when it
 *   holds its lists
 * @returns {{ moved: Object[], removed: Object[], kept: Object[],
 *   warnings: Object[] }}
 */
export function followDetails(report) {
  const said = new Set();
  const warnings = REPORT_LISTS.flatMap((outcome) =>
    listOf(report, outcome).flatMap((item) =>
      (item.warnings || []).map((warning) => ({
        ...warning,
        kind: item.kind,
        id: item.id,
      }))
    )
  )
    .concat(listOf(report, 'warnings'))
    .filter((warning) => {
      const key = JSON.stringify([
        warning.kind,
        warning.id,
        warning.code,
        warning.expertiseIds || [],
      ]);
      if (said.has(key)) return false;
      said.add(key);
      return true;
    });
  return {
    moved: listOf(report, 'moved').map(({ kind, id, copyId }) => ({
      kind,
      id,
      copyId,
      to: itemPath(kind, copyId),
    })),
    removed: listOf(report, 'removed').map((entry) => ({
      kind: entry.kind,
      id: entry.id,
      version: entry.version || null,
      removal: removalOf(entry),
      key: `${entry.kind}:${entry.id}:${entry.version || ''}`,
    })),
    kept: listOf(report, 'kept')
      .filter(
        ({ reason, productionChanged }) =>
          reason === 'kept_on_copy' && productionChanged
      )
      .map(({ kind, id }) => ({ kind, id, to: itemPath(kind, id) })),
    warnings: warnings.map((warning) => ({
      ...warning,
      to: warning.id ? itemPath(warning.kind, warning.id) : null,
    })),
  };
}
