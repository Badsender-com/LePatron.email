'use strict';

const _ = require('lodash');
const ko = require('knockout');
const {
  getSubject,
  canWriteSubject,
  setSubject,
  watchSubject,
} = require('../email-subject');
const { extractEmailCopy } = require('../text-generation/email-copy');
const { readEmail } = require('../mailbox-summary/email-reading');
const {
  readPreheader,
  canWritePreheader,
  writePreheader,
} = require('../email-preheader');
const { canUseTextGeneration } = require('./text-generation-access');
const { watchHistory } = require('./watch-history');
const { listTextFields } = require('../block-text-fields');
const { BLOCK_ID, idOfPath } = require('../block-element-ids');
const { getBlockDefault } = require('../quality/ownership');
const {
  extractBlockTranslatableContent,
  injectBlockTranslations,
} = require('../../utils/block-content-extractor');
const { goToBlock, findBlockById } = require('../block-navigation');
const { blockName } = require('../comments/comments-blocks');
const { userCan } = require('../user-can');
const { CAPABILITIES } = require('../../../../../shared/access/roles.js');

const unwrap = ko.utils.unwrapObservable;

const hasId = (block, blockId) => {
  const value = unwrap(block);
  return Boolean(value) && typeof value === 'object' && unwrap(value.id) === blockId;
};

// The blocks of a container of the content (`xBlocks`, converter/parser.js).
const blocksOf = (container) => {
  const value = unwrap(container);
  return (value && unwrap(value.blocks)) || [];
};

/**
 * A block of the email by its id, as the observable its fields are written
 * to: a block of a container (`xBlocks`, converter/parser.js), or one of the
 * template's fixed blocks, declared at the root of the content (a header, a
 * footer).
 */
function blockById(viewModel, blockId) {
  const content = viewModel.content() || {};
  for (const key of Object.keys(content)) {
    if (hasId(content[key], blockId)) return content[key];
    if (/Blocks$/.test(key)) {
      const found = blocksOf(content[key]).find((block) =>
        hasId(block, blockId)
      );
      if (found) return found;
    }
  }
  return null;
}

/**
 * Where a block sits in its list of blocks: `{ container, index }`. Null for a
 * fixed block of the template, which is in none.
 */
function placeOf(viewModel, blockId) {
  const content = viewModel.content() || {};
  for (const key of Object.keys(content).filter((k) => /Blocks$/.test(k))) {
    const index = blocksOf(content[key]).findIndex((block) =>
      hasId(block, blockId)
    );
    if (index !== -1) return { container: unwrap(content[key]), index };
  }
  return null;
}

/**
 * The paths of a block's text fields, read from its model alone: the same
 * fields as `listTextFields`, without their role, sample or rendering. Cheap
 * enough to ask on each selection and each toolbar.
 */
const textPathsOf = (viewModel, blockId) =>
  Object.keys(
    extractBlockTranslatableContent(ko.toJS(blockById(viewModel, blockId)))
  );

// Whether the rendering hides an element: by itself or by an ancestor, up to
// its block.
function isHiddenIn(element, block) {
  const view = element.ownerDocument.defaultView;
  for (let node = element; node && node !== block; node = node.parentElement) {
    if (node.hidden) return true;
    const style = view.getComputedStyle(node);
    if (style.display === 'none' || style.visibility === 'hidden') return true;
  }
  return false;
}

/**
 * Whether the canvas hides a field. Each editable text is rendered with the id
 * `<blockId>_<path>`, the first dot an underscore: a text field the canvas does
 * not render at all is hidden too. An alternative text has no element of its
 * own: it shows with its block.
 */
function hiddenInCanvas(blockId) {
  const block = document.getElementById(blockId);
  return (path, role) => {
    if (!block) return true;
    if (role === 'alt') return isHiddenIn(block, null);
    const element = document.getElementById(`${blockId}_${idOfPath(path)}`);
    return !element || isHiddenIn(element, block);
  };
}

const canvasOf = () =>
  document.getElementById('main-wysiwyg-area') || document;

// The template's sample value of a block's field, to leave it out unchanged.
const sampleForOf = (viewModel) => {
  const defs = ko.toJS(viewModel.blockDefs) || [];
  return (blockType, field) => {
    const def = defs.find((d) => d.type === blockType);
    return def && typeof def[field] === 'string' ? def[field] : undefined;
  };
};

// How long the email stays still before it is read again: not at each key.
const EMAIL_CHANGE_DELAY_MS = 300;

/**
 * What the AI actions read from and write into the email being edited: the
 * `editor` of an action session, and the context of the action registry.
 * Everything is read when asked, not once: the subject is typed in a form, the
 * template decides whether there is a preheader.
 */
function createEditorAccess(viewModel) {
  // A subject the user generated and copied, for an email whose subject lives
  // in the sending platform: the preheader builds on it all the same.
  let rememberedSubject = null;
  const knownSubject = () => getSubject(viewModel) || rememberedSubject || '';

  return {
    get mailingId() {
      return viewModel.metadata.id;
    },
    get canApplySubject() {
      return canWriteSubject(viewModel);
    },
    get canApplyPreheader() {
      return canWritePreheader(viewModel);
    },
    // The text on screen, the sample values of the template left out.
    emailCopy() {
      return extractEmailCopy(canvasOf(), { sampleFor: sampleForOf(viewModel) });
    },
    // The email as a mailbox reads it (ADR 0042): its subject, its preheader
    // when it shows, and every block on screen, header and footer included.
    emailReading() {
      return readEmail(canvasOf(), {
        subject: getSubject(viewModel),
        preheader: canWritePreheader(viewModel)
          ? readPreheader(viewModel).value
          : undefined,
        sampleFor: sampleForOf(viewModel),
      });
    },
    // Whether the email shows text at all, the template's own included: an
    // email with no copy of its own may still hold the template's.
    hasTemplateCopy() {
      return extractEmailCopy(canvasOf()).length > 0;
    },
    getSubject: () => getSubject(viewModel) || '',
    knownSubject,
    rememberSubject: (value) => {
      rememberedSubject = value;
    },
    setSubject: (value) => setSubject(viewModel, value),
    // A preheader switched off is no current text: it shows nowhere.
    getPreheader: () =>
      canWritePreheader(viewModel) ? readPreheader(viewModel).value : '',
    setPreheader: (value) => writePreheader(viewModel, value),
    // The blocks of the email in reading order, as the canvas renders them.
    blocks() {
      const canvas = document.getElementById('main-wysiwyg-area') || document;
      return Array.from(canvas.querySelectorAll('[id^="ko_"]'))
        .map((element) => BLOCK_ID.exec(element.id))
        .filter(Boolean)
        .map(([blockId, blockType]) => ({ blockId, blockType }));
    },
    // As the other right panels name a block (ADR 0020): « Text · bloc 2 ».
    blockLabel: (blockId) => blockName(viewModel, blockId),
    // Any block of the email, the template's fixed ones included.
    canGoToBlock: (blockId) => Boolean(findBlockById(viewModel, blockId)),
    goToBlock: (blockId) => goToBlock(viewModel, blockId),
    // The text fields of a block, with their HTML, as the rendering shows them.
    textFieldsOf(blockId) {
      const block = ko.toJS(blockById(viewModel, blockId)) || {};
      const blockDef = getBlockDefault(ko.toJS(viewModel.blockDefs), block.type);
      return listTextFields(block, {
        blockDef,
        isHidden: hiddenInCanvas(blockId),
      }).map((field) => ({ ...field, html: field.value }));
    },
    // Only the paths of those fields: to match the element being edited.
    textPathsOf: (blockId) => textPathsOf(viewModel, blockId),
    readField: (blockId, path) =>
      _.get(ko.toJS(blockById(viewModel, blockId)), path),
    writeField: (blockId, path, html) =>
      injectBlockTranslations(blockById(viewModel, blockId), { [path]: html }),
    // A fixed block of the template has no list to hold its copy. A copy
    // changes the structure: same right as the block toolbar's « Dupliquer ».
    canDuplicateBlock: (blockId) =>
      userCan(viewModel, CAPABILITIES.MAILING_EDIT_STRUCTURE) &&
      Boolean(placeOf(viewModel, blockId)),
    // The copy goes right after the block. The canvas gives it its id as it
    // renders it, within this call.
    duplicateBlock(blockId) {
      const { container, index } = placeOf(viewModel, blockId);
      viewModel.duplicateBlock(index, container);
      return unwrap(unwrap(blocksOf(container)[index + 1]).id) || null;
    },
    // All a block holds, to tell whether anything of it changed.
    blockContent: (blockId) =>
      JSON.stringify(ko.toJS(blockById(viewModel, blockId))),
    hasBlock: (blockId) => Boolean(blockById(viewModel, blockId)),
    removeBlock(blockId) {
      const { container, index } = placeOf(viewModel, blockId);
      viewModel.removeBlock(blocksOf(container)[index], container);
    },
    startMultiple: () => viewModel.startMultiple(),
    stopMultiple: () => viewModel.stopMultiple(),
    undo: () => viewModel.undo.execute(),
    redo: () => viewModel.redo.execute(),
    onHistory: (callback) => watchHistory(viewModel, callback),
    /**
     * Called once the email changed, however it did: an edit, a block moved or
     * removed, an undo, the subject. The rendering is watched, not the model:
     * it is what `emailReading` reads, and it is updated after the model.
     * @returns {Function} stops watching
     */
    onEmailChange(callback) {
      const later = _.debounce(callback, EMAIL_CHANGE_DELAY_MS);
      const observer = new MutationObserver(later);
      observer.observe(canvasOf(), {
        subtree: true,
        childList: true,
        characterData: true,
        // An alternative text, and what hides an element.
        attributeFilter: ['alt', 'class', 'hidden', 'style'],
      });
      const stopSubject = watchSubject(viewModel, later);
      return () => {
        observer.disconnect();
        stopSubject();
        later.cancel();
      };
    },
    // The context the action registry decides from.
    context() {
      // For this user on this email, not only for the company: what the
      // text generation routes would accept.
      const textGeneration = canUseTextGeneration(viewModel);
      return {
        textGeneration,
        // The skills that run for the email's company: an action is offered
        // only while the skill it calls is published and open to it.
        skills:
          (viewModel.metadata && viewModel.metadata.textGenerationSkills) ||
          [],
        hasSubject: Boolean(knownSubject().trim()),
        hasSubjectField: canWriteSubject(viewModel),
        // The whole content is read only when an action may need it.
        hasPreheaderField: textGeneration && canWritePreheader(viewModel),
        // Whether a block has any text, hidden or not, read when an action
        // asks: a binding that calls it follows the block's fields.
        blockHasText: (blockId) => textPathsOf(viewModel, blockId).length > 0,
      };
    },
  };
}

module.exports = { createEditorAccess };
