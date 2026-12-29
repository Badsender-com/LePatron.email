'use strict';

// What the compiler refuses before it renders anything.
//
// Every refusal here stands for a mistake that would otherwise compile to
// plausible-looking markup with a hole silently missing — and the only symptom
// would be an email that looks wrong in production.

const {
  escapeForContext,
  MARKUP,
} = require('../../packages/shared/block-builder/slot-contexts.js');
const {
  fallbackOf,
} = require('../../packages/shared/block-builder/manifest.js');

/**
 * A default of the type the generator and the editor expect.
 *
 * The editor coerces a stored value to the type of its default, and the
 * templates format what they are given: a string size lands in arithmetic, a
 * number label breaks a `slice`. So the type is part of the contract, not a
 * detail of the literal.
 */
function checkDefault(where, slot) {
  // The generator always fills a MARKUP slot, and a value it refuses renders
  // as nothing rather than as a fallback: a default would never be read.
  if (slot.context === MARKUP) {
    if (slot.default !== undefined || slot.fallback !== undefined) {
      throw new Error(
        `${where} is MARKUP: it takes no default and no fallback. The ` +
          'generator always fills it, and a refused value renders nothing.'
      );
    }
    return;
  }
  if (slot.context === 'PX') {
    if (!Number.isInteger(slot.default)) {
      throw new Error(`${where} is PX: its default must be an integer.`);
    }
  } else if (typeof slot.default !== 'string') {
    throw new Error(
      `${where} is ${slot.context}: its default must be a string.`
    );
  }
  if (slot.fallback !== undefined && typeof slot.fallback !== 'string') {
    throw new Error(`${where}: a fallback, when given, must be a string.`);
  }
  checkFallback(where, slot);
  checkTranslatable(where, slot);
}

/**
 * `translatable` only where it decides something: on an ATTR slot, which may
 * hold prose or a keyword. TEXT, RICH_TEXT and INLINE_TEXT are always translated; on a URL,
 * a colour or a size the flag would send a value the markup depends on to the
 * provider, and bring back a broken one.
 */
function checkTranslatable(where, slot) {
  if (slot.translatable === undefined) return;
  if (typeof slot.translatable !== 'boolean') {
    throw new Error(`${where}: translatable, when given, must be a boolean.`);
  }
  if (slot.context !== 'ATTR') {
    throw new Error(
      `${where} is ${slot.context}: only an ATTR slot may declare ` +
        'translatable (TEXT, RICH_TEXT and INLINE_TEXT always are, the others never).'
    );
  }
}

/**
 * A fallback the placeholder can carry, and that its own context accepts.
 *
 * It lands in `[[name|CONTEXT|fallback]]`: a `]` would end the placeholder
 * early and the slot would vanish from the template, a `|` would cut the
 * fallback short. And it is emitted as written when a value is refused, with
 * no escaping of its own — so it must be something the context would have let
 * through anyway.
 */
function checkFallback(where, slot) {
  const fallback = fallbackOf(slot);
  if (/[[\]|]/.test(fallback)) {
    throw new Error(
      `${where}: the fallback "${fallback}" contains [, ] or |, which ` +
        'would break the [[name|CONTEXT|fallback]] placeholder.'
    );
  }
  // No fallback passed, so a refused value comes back as '' and cannot pass
  // for the fallback itself.
  if (escapeForContext(fallback, slot.context) !== fallback) {
    throw new Error(
      `${where}: the fallback "${fallback}" is not a valid ${slot.context} ` +
        'value, and it would be emitted unescaped.'
    );
  }
}

/**
 * Every prop must be declared, and every declared prop must carry a context the
 * engine knows. A prop nobody declared would otherwise render a sentinel into
 * the shipped HTML, or — worse — reach the output with no escaping at all.
 *
 * @param {string} name
 * @param {Object} manifest what `<name>.slots.js` exports
 * @returns {{slots: Object, variants: Object, isLayout: boolean}}
 */
function checkManifest(name, manifest) {
  const slots = (manifest && manifest.slots) || {};

  if (Object.keys(slots).length === 0) {
    throw new Error(`${name}.slots.js exports no slots.`);
  }

  // Declared by the manifest, not inferred from the file name: unlocking the
  // one context that does not escape has to be something a reviewer sees.
  const isLayout = manifest && manifest.kind === 'layout';

  Object.entries(slots).forEach(([slotName, slot]) => {
    if (!slot || !slot.context) {
      throw new Error(
        `${name}.slots.js: slot "${slotName}" declares no context.`
      );
    }
    // The whole security argument for MARKUP is where it may be declared. An
    // element's slots are filled from stored state — from what a user typed —
    // so a MARKUP slot there would hand that state to the output unescaped. A
    // layout's are filled by the generator with its own markup.
    if (slot.context === MARKUP && !isLayout) {
      throw new Error(
        `${name}.slots.js: slot "${slotName}" is MARKUP, which only a layout ` +
          "may declare. An element's slots are filled from stored state, so " +
          "MARKUP there would ship it unescaped. Add `kind: 'layout'` to " +
          'the manifest only if the generator — never a user — fills this slot.'
      );
    }
    checkDefault(`${name}.slots.js: slot "${slotName}"`, slot);
  });

  // A component with no variants compiles to one template. With variants it
  // compiles to one per entry, each rendered with those props FIXED — which is
  // how a `v-if` is allowed to exist at all: the generator joins strings, it
  // never branches, so every branch has to be resolved here.
  //
  // `{ default: {} }` keeps the two cases on the same path.
  const variants = manifest.variants || { default: {} };

  return { slots, variants, isLayout };
}

const quoted = (names) => names.map((n) => `"${n}"`).join(', ');

/**
 * defineProps and the manifest name the same props, both ways.
 *
 * - a prop defineProps declares and the manifest does not has no context: it
 *   would get no sentinel, render as nothing, and leave a hole in the markup.
 * - a slot the manifest declares and defineProps does not would reach the
 *   component as a stray attribute, not as a prop the template can place.
 *
 * Checked on the declarations themselves, not on the render: a prop with no
 * sentinel renders nothing, so nothing in the output could reveal it.
 */
function checkPropsDeclared(name, bindings, slots, variants) {
  const declared = Object.keys(bindings).filter(
    (prop) => bindings[prop] === 'props'
  );

  const known = new Set(Object.keys(slots));
  Object.values(variants).forEach((fixed) =>
    Object.keys(fixed).forEach((prop) => known.add(prop))
  );

  const undeclared = declared.filter((prop) => !known.has(prop));
  if (undeclared.length) {
    throw new Error(
      `${name}.vue declares ${quoted(undeclared)}, which ${name}.slots.js ` +
        'neither lists as a slot nor fixes in a variant. A prop with no ' +
        'context would render as nothing at all.'
    );
  }

  const missing = [...known].filter((prop) => !declared.includes(prop));
  if (missing.length) {
    throw new Error(
      `${name}.slots.js names ${quoted(missing)}, which ${name}.vue does not ` +
        'declare in defineProps.'
    );
  }
}

// How the compiled render reads what is NOT a declared prop: compiled with the
// script's bindings, a prop is `$props.x`; anything else is `_ctx.x`, or
// `$setup.x` for a name bound in <script setup>.
const FOREIGN_REFERENCE = /(?:\b_ctx|\$setup)\.([A-Za-z_$][\w$]*)/;

/**
 * The template reads nothing but its props.
 *
 * Read from the compiled render, which has already resolved every name the
 * template uses: an expression the compiler could not tie to a prop would
 * render as `undefined` — or not at all — with no sentinel to give it away.
 *
 * @param {string} name
 * @param {string} code the compiled render function
 */
function checkTemplateReferences(name, code) {
  const foreign = FOREIGN_REFERENCE.exec(code);
  if (foreign) {
    throw new Error(
      `${name}.vue: the template reads "${foreign[1]}", which is not a prop ` +
        'declared in defineProps. Only props reach the render — write the ' +
        'prop itself (`label`, not `props.label`).'
    );
  }
}

module.exports = { checkManifest, checkPropsDeclared, checkTemplateReferences };
