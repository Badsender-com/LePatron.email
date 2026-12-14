'use strict';

/**
 * The previous versions of a skill or an expertise as they travel to
 * another instance (ADR 0031), by the follow of a copy and by the skills
 * export alike: the versions published before the active one, and the name
 * of whoever wrote each, never their account; and, on the instance that
 * imports a file, which of them it lacks.
 */

const { Users } = require('../../common/models.common.js');
const {
  compareVersions,
  findVersion,
  wasPublished,
} = require('./version-helpers.js');

/**
 * The versions published before the active one, the oldest first.
 *
 * @param {Object} doc the stored item, lean, with all its versions
 * @param {Object} [active] its active version
 * @returns {Object[]}
 */
const pastVersionsOf = (doc, active) =>
  (doc.versions || [])
    .filter((v) => v !== active && wasPublished(v))
    .sort(compareVersions);

/**
 * The names of whoever wrote these items' versions, by id. An account
 * without a name is left out: its versions travel without an author.
 *
 * @param {Object[]} docs the stored items, lean
 * @returns {Promise<Map<string, string>>}
 */
async function authorNames(docs) {
  const ids = [
    ...new Set(
      docs.flatMap((doc) =>
        (doc.versions || [])
          .map((v) => v.createdBy && String(v.createdBy))
          .filter(Boolean)
      )
    ),
  ];
  if (!ids.length) return new Map();
  const users = await Users.find({ _id: { $in: ids } }, { name: 1 }).lean();
  return new Map(
    users
      .filter((user) => user.name)
      .map((user) => [String(user._id), user.name])
  );
}

/**
 * A version's author by name, as it travels, or nothing: the name it
 * arrived with, for a version received by a follow or an import, so it
 * keeps its author when it travels again; else its account's.
 */
const authorOf = (version, names) => {
  const name =
    version.authorName ||
    (version.createdBy && names.get(String(version.createdBy)));
  return name ? { authorName: name } : {};
};

// A version of a file as this instance stores its number.
const stored = ({ major, minor, ...content }) => ({
  versionMajor: major,
  versionMinor: minor,
  ...content,
});

/**
 * The previous versions a file's item carries (ADR 0031), as this instance
 * would take them: those it lacks are added, archived; those it holds are
 * kept as they are. Format 1 files carry none.
 *
 * @param {Object} item the file's item
 * @param {Object} [doc] this instance's item, when it has one
 * @returns {{ added: Object[], kept: Object[] }} as the file numbers them
 */
function pastVersionsToImport(item, doc) {
  const past = item.pastVersions || [];
  const held = (v) => !!doc && !!findVersion(doc, v.major, v.minor);
  return {
    added: past.filter((v) => !held(v)),
    kept: past.filter(held),
  };
}

module.exports = {
  pastVersionsOf,
  authorNames,
  authorOf,
  stored,
  pastVersionsToImport,
};
