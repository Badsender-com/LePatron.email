/**
 * @jest-environment jsdom
 */

'use strict';

// The AI actions of the editor: shown to whoever the text generation routes
// accept, hidden from the others rather than answered with a refusal. The
// server decides, for each role and where the email lives, before the editor
// starts (`canUseTextGeneration`, ADR 0020; every role is covered by
// tests/server/mailing/mailing.schema.find-one-for-mosaico-text-generation.test.js).
// The editor follows that flag alone, without waiting for the current user:
// one condition for the « Actions IA » button, the panel and the field icons
// (ext/ai-panel/text-generation-access.js).

jest.mock('axios', () => ({ get: jest.fn(), post: jest.fn() }));
// The panel's component is not under test: it only records the panel it got.
jest.mock(
  '../../../packages/editor/src/js/vue/components/ai-panel/ai-panel',
  () => ({
    AiPanel: {
      props: ['vm', 'panel'],
      created() {
        global.mockMountedPanels.push(this.panel);
      },
      template: '<div class="ai-panel-stub"></div>',
    },
  })
);

const fs = require('fs');
const path = require('path');
const ko = require('knockout');
const axios = require('axios');
const Vue = require('vue/dist/vue.common');

global.ko = ko;
Vue.config.productionTip = false;
Vue.config.devtools = false;

const currentUserPlugin = require('../../../packages/editor/src/js/ext/badsender-current-user.js');
const aiPanelPlugin = require('../../../packages/editor/src/js/vue/aiPanelPlugin.js');
const {
  createEditorAccess,
} = require('../../../packages/editor/src/js/ext/ai-panel/editor-access.js');
const {
  placeFieldIcons,
} = require('../../../packages/editor/src/js/ext/ai-panel/field-icons.js');
const {
  ROLES,
  CAPABILITIES,
  capabilitiesOfRole,
} = require('../../../packages/shared/access/roles.js');

const MAIN = fs.readFileSync(
  path.join(__dirname, '../../../packages/editor/src/tmpl/main.tmpl.html'),
  'utf8'
);
// The « Actions IA » button of the top bar, with the condition around it.
const AI_BUTTON = /<!-- ko if: typeof \$root\.canUseTextGeneration[\s\S]*?<!-- \/ko -->/.exec(
  MAIN
)[0];

const FIELDS = `
  <div id="main-toolbox">
    <div class="email-metadata__field">
      <div class="email-metadata__label-row"><label for="email-metadata-subject">Objet</label></div>
      <input id="email-metadata-subject" type="text">
    </div>
    <div class="propEditor">
      <span class="propLabel"><span>Preheader</span></span>
      <div class="propInput"><input type="text" data-bind="value: preheaderText"></div>
    </div>
  </div>`;

/**
 * An editor started as the template loader does: every plugin's `viewModel`,
 * the bindings, then every `init`; the current user arrives afterwards.
 * `canUse` is what the server says for this user on this email.
 */
function startEditor({ canUse = true, canWrite } = {}) {
  let arrive;
  axios.get.mockReturnValue(
    new Promise((resolve) => {
      arrive = (role) => resolve({ data: userOf(role) });
    })
  );
  const metadata = {
    id: 'm1',
    groupId: 'g1',
    canUseTextGeneration: canUse,
    textGenerationSkills: [
      'redaction.objet',
      'redaction.pre-header',
      'redaction.correction',
    ],
    canWrite,
  };
  const vm = {
    metadata,
    t: (key) => key,
    selectedBlock: ko.observable(null),
    content: () => ({ preheaderText: 'Préheader' }),
    emailMetadataStore: {
      isActive: () => true,
      snapshot: () => ({ subject: 'Objet' }),
    },
  };
  currentUserPlugin({ metadata }).viewModel(vm);
  aiPanelPlugin.viewModel(vm);

  document.body.innerHTML = `
    <div id="top-bar">${AI_BUTTON}</div>
    ${FIELDS}
    <div id="ai-panel"><ai-panel-plugin></ai-panel-plugin></div>`;
  ko.applyBindings(vm, document.getElementById('top-bar'));
  aiPanelPlugin.init(vm);

  return {
    vm,
    arrive: async (role) => {
      arrive(role);
      await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}

const userOf = (role) => ({
  role,
  capabilities: capabilitiesOfRole(role),
  group: { id: 'g1' },
});

const button = () => document.getElementById('ai-toggle');
const fieldIcons = () =>
  [...document.querySelectorAll('[data-ai-target]')].map(
    (icon) => icon.dataset.aiTarget
  );

beforeEach(() => {
  global.mockMountedPanels = [];
  jest.clearAllMocks();
});

afterEach(() => {
  aiPanelPlugin.dispose();
  ko.cleanNode(document.body);
  document.body.innerHTML = '';
});

describe('the AI actions of the editor', () => {
  it.each([
    [true, true],
    [false, false],
  ])(
    'the server says %s: the button, the panel and the field icons alike',
    async (canUse, shown) => {
      const { vm, arrive } = startEditor({ canUse });
      await arrive(ROLES.REGULAR_USER);

      expect(vm.canUseTextGeneration()).toBe(shown);
      expect(Boolean(button())).toBe(shown);
      expect(global.mockMountedPanels).toHaveLength(shown ? 1 : 0);
      expect(createEditorAccess(vm).context().textGeneration).toBe(shown);

      // The icons are placed from the panel's offer, as the panel does.
      if (shown) {
        const [panel] = global.mockMountedPanels;
        placeFieldIcons(document.getElementById('main-toolbox'), {
          actionsFor: panel.offerNow(),
          onOpen: panel.openTarget,
        });
        expect(fieldIcons()).toEqual(['subject', 'preheader']);
      }
    }
  );

  it('offers no field icon, nor opens an action from one, when the server says no', async () => {
    const { vm, arrive } = startEditor({ canUse: false });
    await arrive(ROLES.REVIEWER);
    // The registry's context alone, as a panel would read it.
    const {
      createAiPanel,
    } = require('../../../packages/editor/src/js/ext/ai-panel/ai-panel-controller.js');
    const isOpen = ko.observable(false);
    const panel = createAiPanel({
      ko,
      editor: createEditorAccess(vm),
      api: { generate: jest.fn() },
      isOpen,
      selection: ko.observable(null),
    });

    placeFieldIcons(document.getElementById('main-toolbox'), {
      actionsFor: panel.offerNow(),
      onOpen: panel.openTarget,
    });
    panel.openTarget({ kind: 'subject' });

    expect(fieldIcons()).toEqual([]);
    expect(isOpen()).toBe(false);
    expect(panel.session()).toBeNull();
    panel.dispose();
  });

  it('shows the tools at once, before the current user is known', () => {
    const { vm } = startEditor();

    expect(vm.currentUser()).toBeFalsy();
    expect(vm.canUseTextGeneration()).toBe(true);
    expect(button()).not.toBeNull();
    expect(global.mockMountedPanels).toHaveLength(1);
  });

  it('does not check the current user again: the server already did', async () => {
    const { vm, arrive } = startEditor();
    await arrive(ROLES.REVIEWER);

    expect(capabilitiesOfRole(ROLES.REVIEWER)).not.toContain(
      CAPABILITIES.MAILING_EDIT_CONTENT
    );
    expect(vm.canUseTextGeneration()).toBe(true);
    expect(button()).not.toBeNull();
  });
});
