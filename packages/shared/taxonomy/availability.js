'use strict';

// The availability of a nested dimension's values (ADR-0032), read the same way
// by the save rule, the editor's selects and the translated copy: three copies
// of the rule had already started to disagree.
//
// No syntax that needs a Babel helper here (spread, classes, `for...of`): the
// editor's build compiles this file, as it does constants.js.

/**
 * Whether a dimension's values depend on the value its parent dimension has:
 * the parent is one of the company's active dimensions. A parent deactivated,
 * or never declared (the email type of a company whose standard dimensions are
 * not seeded yet), no longer narrows anything: the values are offered
 * everywhere.
 *
 * @param {{parentName: (string|null|undefined)}} dimension
 * @param {{has: function(string): boolean}} activeNames the active dimensions'
 *   names, a Set or a Map keyed by name
 * @returns {boolean}
 */
function isNested(dimension, activeNames) {
  return Boolean(
    dimension && dimension.parentName && activeNames.has(dimension.parentName)
  );
}

/**
 * Whether a value is offered under the parent value an email has: under the
 * parent values its availability lists, or under all of them when it lists
 * none. A nested value needs a parent value; a value not nested is offered
 * everywhere.
 *
 * @param {Object} value `parentIds` as the editor receives it, or `_parents`
 *   as stored
 * @param {*} parentValue the id of the email's value of the parent dimension
 * @param {Object} [options]
 * @param {boolean} [options.nested=true] false when the dimension does not
 *   hang under an active parent (see isNested)
 * @returns {boolean}
 */
function offeredUnder(value, parentValue, options) {
  if (options && options.nested === false) return true;
  if (!parentValue) return false;
  const parentIds = ((value && (value.parentIds || value._parents)) || []).map(
    String
  );
  return (
    parentIds.length === 0 || parentIds.indexOf(String(parentValue)) !== -1
  );
}

module.exports = { isNested, offeredUnder };
