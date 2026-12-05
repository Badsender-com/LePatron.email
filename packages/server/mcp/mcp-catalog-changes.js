'use strict';

/**
 * The catalog changes of an item, as a company sees them (ADR 0031): each
 * version published, created or updated, dated by its publication; each
 * opening to every company and each withdrawal, by its audience history,
 * archivings and republications included (`audience-spans.js`). A company other than the platform company sees an item only
 * while it was open to every company: its opening is when the item appears,
 * created, after a withdrawal too; a version published while the
 * item was kept to the platform company is never one of its changes.
 *
 * Pure: it reads the item as stored, its versions, its audience and its
 * audience history, and answers plain changes, with what each reader may
 * read of them (`mcp-list-changes.js`).
 */

const {
  versionLabel,
  compareVersions,
} = require('../ai-skill/services/version-helpers.js');
const {
  releaseNoteOf,
  changeLogOf,
} = require('../ai-skill/services/release-texts.js');
const { Audiences } = require('../ai-skill/constant/skill-constants.js');
const {
  audienceSteps,
  openSpans,
} = require('../ai-skill/services/audience-spans.js');
const { isoOf } = require('./mcp-catalog-dates.js');

const time = (date) => new Date(date).getTime();

/**
 * The publications of an item, the first first. Versions published at the
 * same instant, as a follow of production brings a whole history at once on
 * a copy (ADR 0031), are one publication: of the last of them.
 */
function publications(item) {
  const published = (item.versions || [])
    .filter((version) => version.activatedAt)
    .sort(
      (a, b) =>
        time(a.activatedAt) - time(b.activatedAt) || compareVersions(a, b)
    );
  return published.filter(
    (version, index) =>
      index === published.length - 1 ||
      time(published[index + 1].activatedAt) !== time(version.activatedAt)
  );
}

// A version published as the item opened is told by the opening.
const within = (spans, at) => spans.some((s) => s.from < at && at < s.to);

// The version an item was at, at a date: the last published by then.
function versionAt(item, at) {
  const before = publications(item).filter((v) => time(v.activatedAt) <= at);
  return before.length ? before[before.length - 1] : null;
}

/**
 * The versions an item published, each as a change: `created` for its first,
 * `updated` for the others, from the version it replaced.
 *
 * @param {Object} item the stored skill or expertise
 * @param {{ everyAudience: boolean }} reader whether the reader sees every
 *   audience (the platform company)
 * @returns {Array<{ change, at, from, version }>}
 */
function publicationChanges(item, { everyAudience }) {
  const spans = everyAudience ? null : openSpans(item);
  return publications(item)
    .map((version, index, all) => ({
      change: index === 0 ? 'created' : 'updated',
      at: time(version.activatedAt),
      from: index === 0 ? null : all[index - 1],
      version,
    }))
    .filter(({ at }) => everyAudience || within(spans, at));
}

// Whether a company saw the item while it was open to it: a version was
// published before the span ended. One it never saw is never withdrawn from
// it, so it never learns even its title.
const seenWithin = (item, span) =>
  publications(item).some((version) => time(version.activatedAt) < span.to);

/**
 * What the platform company is told of a step of the history: a change of
 * audience while the item is not archived, an archiving, and a
 * republication of an item open to every company.
 */
function platformChangeOf({ archiving, before, after }) {
  if (archiving) {
    if (after.archived) return 'withdrawn';
    return after.audience === Audiences.ALL ? 'opened' : null;
  }
  if (before.archived) return null;
  return after.audience === Audiences.ALL ? 'opened' : 'withdrawn';
}

/**
 * The openings and withdrawals a reader sees: the platform company each
 * change of audience and each archiving; another company the start of each
 * span it was open to it, as a creation, and each end of a span in which it
 * saw the item: it never learns that an item existed before it was opened,
 * nor that it was opened again.
 */
function audienceChanges(item, { everyAudience }) {
  if (everyAudience) {
    return audienceSteps(item)
      .steps.map((step) => ({ change: platformChangeOf(step), at: step.at }))
      .filter(({ change }) => change)
      .map((found) => ({ ...found, version: versionAt(item, found.at) }));
  }
  return openSpans(item).flatMap((span) => [
    ...(span.from > -Infinity && versionAt(item, span.from)
      ? [
          {
            change: 'created',
            at: span.from,
            version: versionAt(item, span.from),
          },
        ]
      : []),
    ...(span.to < Infinity && seenWithin(item, span)
      ? [{ change: 'withdrawn', at: span.to }]
      : []),
  ]);
}

// A withdrawn item is told by its title alone: it may no longer be read.
function asWithdrawal(kind, item, { at }) {
  return {
    kind,
    id: item.id,
    title: item.title,
    change: 'withdrawn',
    at: isoOf(at),
  };
}

/**
 * What a reader is answered of a change, a publication or an opening, by
 * the version it brings: every reader its release note, written for all of
 * them; the platform company and a super admin through any connection its
 * change log; a super admin the retex the version addressed. An opening
 * brings the version opened, from none.
 */
function asChange(kind, item, found, reader) {
  const { version, from } = found;
  return {
    kind,
    id: item.id,
    title: item.title,
    pitch: item.pitch || null,
    category: item.category,
    change: found.change,
    at: isoOf(found.at),
    fromVersion: from ? versionLabel(from) : null,
    toVersion: version ? versionLabel(version) : null,
    releaseNotes: version ? releaseNoteOf(version) : null,
    ...(reader.changelog && {
      changelog: version ? changeLogOf(version) : null,
    }),
    ...(reader.consultant && {
      addressesRetex: ((version && version.retexIds) || []).map(String),
    }),
    ...(reader.everyAudience && { audience: item.audience }),
    ...(item.uri && { uri: item.uri }),
    ...(item.fetchId && { fetchId: item.fetchId }),
  };
}

/**
 * The changes of an item a reader sees, in a period.
 *
 * @param {'skill'|'expertise'} kind
 * @param {Object} item the stored item, with its `id` and, when the reader
 *   may read it now, its `uri`
 * @param {{ everyAudience: boolean, changelog: boolean, consultant: boolean }}
 *   reader whether it sees every audience (the platform company), reads the
 *   change log (the platform company, or a super admin), and the retex (a
 *   super admin)
 * @param {{ since: number, until: number }} period in milliseconds, inclusive
 */
function changesOf(kind, item, reader, { since, until }) {
  const inPeriod = ({ at }) => at >= since && at <= until;
  return [
    ...publicationChanges(item, reader)
      .filter(inPeriod)
      .map((found) => asChange(kind, item, found, reader)),
    ...audienceChanges(item, reader)
      .filter(inPeriod)
      .map((found) =>
        found.change === 'withdrawn'
          ? asWithdrawal(kind, item, found)
          : asChange(kind, item, found, reader)
      ),
  ];
}

module.exports = { changesOf, publications };
