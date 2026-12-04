'use strict';

/**
 * The published history of a skill or an expertise as it travels to
 * another instance (ADR 0031), by the follow of a copy and by the skills
 * export alike: the versions published before the active one, and the name
 * of whoever wrote each, never their account.
 */

const { Users } = require('../../common/models.common.js');
const { SkillStatuses } = require('../constant/skill-constants.js');
const { compareVersions } = require('./version-helpers.js');

/**
 * The versions published before the active one, the oldest first.
 *
 * @param {Object} doc the stored item, lean, with all its versions
 * @param {Object} [active] its active version
 * @returns {Object[]}
 */
const pastVersionsOf = (doc, active) =>
  (doc.versions || [])
    .filter(
      (v) =>
        v !== active &&
        v.status === SkillStatuses.ARCHIVED &&
        Boolean(v.activatedAt)
    )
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

/** A version's author by name, as it travels, or nothing. */
const authorOf = (version, names) => {
  const name = version.createdBy && names.get(String(version.createdBy));
  return name ? { authorName: name } : {};
};

module.exports = { pastVersionsOf, authorNames, authorOf };
