/**
 * @jest-environment jsdom
 */

'use strict';

// The AI actions are hidden from whoever may not edit the content (ADR 0020):
// the editor reads `canUseTextGeneration` alone, computed by the server for
// this user on this email, at once: no wait on the current user, no check of
// its capabilities, which the server already made.

const fs = require('fs');
const path = require('path');
const ko = require('knockout');
const {
  canUseTextGeneration,
} = require('../../../packages/editor/src/js/ext/ai-panel/text-generation-access.js');

const MAIN = fs.readFileSync(
  path.join(__dirname, '../../../packages/editor/src/tmpl/main.tmpl.html'),
  'utf8'
);

const SKILLS = [
  'redaction.objet',
  'redaction.pre-header',
  'redaction.correction',
];

describe('the AI actions, for this user on this email', () => {
  it('shows the panel button from canUseTextGeneration', () => {
    const condition = /<!-- ko if: ([^>]*) -->\s*<button id="ai-toggle"/.exec(
      MAIN
    )[1];
    expect(condition).toContain('$root.canUseTextGeneration()');
    expect(condition).not.toContain('hasTextGenerationFeature');
  });

  it('does not depend on the current user', () => {
    const condition = /<!-- ko if: ([^>]*) -->\s*<button id="ai-toggle"/.exec(
      MAIN
    )[1];
    expect(condition).not.toMatch(/currentUser|userCan/);
    // Not known yet, or without the capability: the server's flag decides.
    for (const currentUser of [undefined, ko.observable(null)]) {
      const vm = { metadata: { canUseTextGeneration: true }, currentUser };
      expect(canUseTextGeneration(vm)).toBe(true);
    }
  });

  it.each([
    ['the server says yes', true, true],
    ['the server says no', false, false],
  ])('follows the server alone: %s', (_label, canUse, allowed) => {
    const vm = {
      metadata: {
        canUseTextGeneration: canUse,
      },
    };
    expect(canUseTextGeneration(vm)).toBe(allowed);
  });

  it.each([
    ['the server says no', false, false],
    ['the server says yes', true, true],
  ])('mounts the panel and its ways in when %s', (_label, canUse, mounted) => {
    jest.isolateModules(() => {
      const plugin = require('../../../packages/editor/src/js/vue/aiPanelPlugin.js');
      document.body.innerHTML = '<div id="ai-panel"></div>';
      const vm = {
        metadata: {
          canUseTextGeneration: canUse,
        },
        // The current user is not known yet: the panel mounts all the same.
        currentUser: ko.observable(null),
        selectedBlock: ko.observable(null),
        selectedItem: ko.observable(null),
        t: (key) => key,
      };
      plugin.viewModel(vm);
      plugin.init(vm);
      expect(vm.aiPanelReady()).toBe(mounted);
      plugin.dispose();
    });
  });

  it.each([
    [false, false],
    [true, true],
  ])(
    'offers AI actions in the registry context: %s gives %s',
    (canUse, expected) => {
      const {
        createEditorAccess,
      } = require('../../../packages/editor/src/js/ext/ai-panel/editor-access.js');
      const vm = {
        metadata: {
          canUseTextGeneration: canUse,
          textGenerationSkills: SKILLS,
        },
        content: ko.observable({}),
      };
      expect(createEditorAccess(vm).context().textGeneration).toBe(expected);
    }
  );

  it.each([
    [false, false],
    [true, true],
  ])('adds the text editor AI button: %s gives %s', (canUse, expected) => {
    jest.isolateModules(() => {
      global.$ = global.jQuery = require('jquery');
      // The module's own knockout, in this isolated registry.
      const isolatedKo = require('knockout');
      isolatedKo.bindingHandlers.wysiwyg = {};
      const extend = require('../../../packages/editor/src/js/ext/badsender-extend-text-editor.js');
      const plugin = extend({ tinymce: {}, lang: 'en' });
      plugin.viewModel({
        metadata: {
          canUseTextGeneration: canUse,
          textGenerationSkills: SKILLS,
        },
      });
      expect(
        String(isolatedKo.bindingHandlers.wysiwyg.fullOptions.toolbar1 || '')
      ).toEqual(
        expected
          ? expect.stringContaining('aiactions')
          : expect.not.stringContaining('aiactions')
      );
    });
  });
});
