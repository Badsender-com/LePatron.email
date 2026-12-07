'use strict';

// What a template receives for a value of a dimension (ADR-0015), written by the
// editor when it publishes an email's values and by the translated copy when its
// language value changes: one rule, so both write the same thing.
//
// No syntax that needs a Babel helper here: the editor's build compiles this
// file, as it does constants.js.

// What an identifier may hold to be published as is (ADR-0015, Consequences).
// A template may render a root property as HTML (in a `data-ko-editable`), and
// the email type's identifier has no format of its own: anything else is
// published as the value's id.
const PUBLISHABLE_IDENTIFIER = /^[A-Za-z0-9_-]+$/;

/**
 * A value with no identifier, or one a template should not receive, is
 * published under its id: stable, and never mistaken for no value at all.
 *
 * @param {{id: *, canonicalType: (string|undefined)}} value the editor's `id`,
 *   or the stored `_id`
 * @returns {string}
 */
function publishedIdentifier(value) {
  const identifier = value.canonicalType;
  return identifier && PUBLISHABLE_IDENTIFIER.test(identifier)
    ? identifier
    : String(value.id || value._id);
}

module.exports = { publishedIdentifier };
