'use strict';

const {
  MAX_AVOID,
  MAX_TOTAL_LENGTH,
} = require('../../../../../../shared/text-rephrasing/rephrasing-limits');
const { orUndefined } = require('../actions/text');
const { errorKey } = require('./errors');
const { readTexts } = require('./rephrasing-fields');
const { createWriter } = require('./rephrasing-writer');

/**
 * The steps of the rephrasing (ADR 0043): an orientation or an instruction,
 * questions when no text can be written without them, versions to read, then
 * the text replaced, or the block duplicated with it. Nothing is written into the email
 * before the user applies.
 */

const textOf = (version) => version.fields.map(({ text }) => text).join('\n');

// The last versions seen, as many as a request holds.
function toAvoid(seen) {
  let length = 0;
  const kept = [];
  for (const text of seen.slice(-MAX_AVOID).reverse()) {
    length += text.length;
    if (length > MAX_TOTAL_LENGTH) break;
    kept.unshift(text);
  }
  return kept.length ? kept : undefined;
}

/**
 * @param {{ definition: Object, target: Object, api: { generate: Function }, editor: Object }} params
 */
function createRephrasingSession({ definition, target, api, editor }) {
  // Every key present from the start: the panel makes this object reactive.
  const state = {
    action: definition.id,
    target,
    // What was asked last, and what the versions shown answer to: a request
    // that fails leaves them.
    orientation: null,
    instruction: '',
    shown: null,
    isLoading: false,
    error: null,
    // What the skill must know before it can write: [{ question, hint }].
    questions: [],
    versions: [],
    // The texts the versions were written from, by path: { role, text, losesStyle }.
    sources: {},
    // The texts that could not be sent: [{ role, reason }].
    aside: [],
    // Set aside by the server for a broken rule.
    dropped: 0,
    // The last request brought no version: those shown, if any, stay.
    nothingNew: false,
    selectedIndex: null,
    // The fields of the version the user keeps as they are.
    unticked: [],
    // The text changed since the versions were written: nothing was applied.
    stale: false,
    // Once applied: { kind: 'replaced' | 'duplicated' }.
    applied: null,
  };
  // Every version shown for this request: the next ones move away from them.
  let seen = [];
  // Another request was made: once it brings versions, what was seen before
  // no longer counts.
  let isNew = false;
  const writer = createWriter({ editor, blockId: target.blockId });

  function show(versions, { fields, aside, ...asked }) {
    state.versions = versions;
    state.questions = [];
    state.shown = asked;
    state.sources = Object.fromEntries(
      fields.map(({ path, ...source }) => [path, source])
    );
    state.aside = aside;
    seen = (isNew ? [] : seen).concat(versions.map(textOf));
    isNew = false;
    // A block has one version: there is nothing to pick.
    state.selectedIndex = target.kind === 'block' && versions.length ? 0 : null;
    state.unticked = [];
    state.applied = null;
    writer.forget();
  }

  async function ask({ orientation, instruction, answers }) {
    const { fields, aside, error } = readTexts(editor, target);
    state.error = error;
    state.stale = false;
    state.nothingNew = false;
    if (error) return;
    const content = editor.emailCopy();
    const body = {
      mailingId: editor.mailingId,
      target,
      fields: fields.map(({ path, role, text }) => ({ path, role, text })),
      content: content.length ? content : undefined,
      orientation: orientation || undefined,
      instruction: orUndefined(instruction),
      // Present, even empty, once the user was asked: no second round.
      answers,
      avoid: isNew ? undefined : toAvoid(seen),
    };
    state.isLoading = true;
    try {
      const data = await api.generate(definition.route, body);
      if (data.questions && data.questions.length) {
        state.questions = data.questions;
        return;
      }
      state.dropped = data.dropped || 0;
      state.nothingNew = !data.versions.length;
      if (!state.nothingNew) {
        const asked = { orientation, instruction, answers };
        show(data.versions, { fields, aside, ...asked });
      }
    } catch (err) {
      state.error = errorKey(err);
    } finally {
      state.isLoading = false;
    }
  }

  const picked = () => state.versions[state.selectedIndex] || null;
  const tickedFields = () =>
    picked()
      ? picked().fields.filter(({ path }) => !state.unticked.includes(path))
      : [];

  // How it was applied last: the editor's redo brings it back.
  let kind = null;
  // False, and nothing written, when a text changed since the request.
  function apply(how) {
    if (!session.canApply()) return false;
    const write = how === 'duplicated' ? writer.duplicate : writer.replace;
    const done = write(tickedFields(), state.sources);
    state.stale = !done;
    if (done) {
      kind = how;
      state.applied = { kind };
    }
    return done;
  }

  const session = {
    state,
    request({ orientation = null, instruction = '' } = {}) {
      state.orientation = orientation;
      state.instruction = instruction;
      state.questions = [];
      isNew = true;
      return ask({ orientation, instruction });
    },
    // The same request with what the user answered, a question left blank
    // left out. The questions stay until versions come: a request that fails
    // loses no answer.
    answer(given) {
      const answers = state.questions
        .map(({ question }, i) => ({
          question,
          answer: (given[i] || '').trim(),
        }))
        .filter(({ answer }) => answer);
      const { orientation, instruction } = state;
      return ask({ orientation, instruction, answers });
    },
    skipQuestions: () => session.answer([]),
    // Back to the request, to ask something else.
    dropQuestions() {
      state.questions = [];
    },
    // Of what is shown, whatever was asked since without an answer.
    requestMore() {
      state.orientation = state.shown.orientation;
      state.instruction = state.shown.instruction;
      isNew = false;
      return ask(state.shown);
    },
    // The text of the target as it stands, marked: shown before any version.
    current: () => readTexts(editor, target),
    // Calls back once the email changed; returns what stops it.
    onEmailChange: (callback) =>
      editor.onEmailChange ? editor.onEmailChange(callback) : () => {},
    select(index) {
      state.selectedIndex = index;
    },
    toggleField(path) {
      state.unticked = state.unticked.includes(path)
        ? state.unticked.filter((other) => other !== path)
        : [...state.unticked, path];
    },
    canApply: () => !state.applied && tickedFields().length > 0,
    // A fixed block of the template is replaced only.
    canDuplicate: () =>
      target.kind === 'block' && editor.canDuplicateBlock(target.blockId),
    // The fields applying would write.
    tickedFields,
    replace: () => apply('replaced'),
    duplicate: () => session.canDuplicate() && apply('duplicated'),
    // « Annuler »: false when the text was edited since.
    revert() {
      if (!state.applied || !writer.revert()) return false;
      state.applied = null;
      return true;
    },
    // The editor's own undo and redo, from the panel.
    undo: () => editor.undo(),
    redo: () => editor.redo(),
    // After the editor's undo or redo.
    refresh() {
      const isThere = writer.isThere();
      if (isThere === false) state.applied = null;
      if (isThere && !state.applied) state.applied = { kind };
    },
    // « Terminé »: opened again, the action starts from the text as it is.
    restart() {
      seen = [];
      state.questions = [];
      state.versions = [];
      state.shown = null;
      state.selectedIndex = null;
      state.applied = null;
      state.error = null;
      state.stale = false;
      state.nothingNew = false;
      writer.forget();
    },
  };
  return session;
}

module.exports = { createRephrasingSession };
