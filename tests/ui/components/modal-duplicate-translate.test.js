'use strict';

// "Duplicate and translate" tells the user why the AI refused, in their
// language, never with the server's error code.

const { loadVueComponent } = require('../load-vue-component.js');
const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
const en = require('../../../packages/ui/helpers/locales/en.js').default;

const component = loadVueComponent(
  'components/mailings/modal-duplicate-translate.vue',
  { vuex: { mapMutations: () => ({}) } }
);
const { translateErrorMessage } = component.methods;

// $t as a stub: the key, then its parameters.
const vm = { $t: (key, params) => (params ? [key, params] : key) };
const messageFor = (response) => translateErrorMessage.call(vm, { response });

describe('modal-duplicate-translate error message', () => {
  it('says how many minutes to wait when the AI rate limit refuses', () => {
    expect(
      messageFor({
        status: 429,
        headers: { 'retry-after': '42' },
        data: { message: 'AI_RATE_LIMITED' },
      })
    ).toEqual(['translation.rateLimitedMinutes', { minutes: 1 }]);
  });

  it('says how many hours to wait when a day ceiling refuses', () => {
    expect(
      messageFor({ status: 429, headers: { 'retry-after': '5400' } })
    ).toEqual(['translation.rateLimitedHours', { hours: 2 }]);
  });

  it('says to try again later when the wait is not given', () => {
    expect(messageFor({ status: 429, headers: {} })).toBe(
      'global.errors.tooManyRequests'
    );
  });

  it('says the request is too large on 413', () => {
    expect(
      messageFor({ status: 413, data: { message: 'AI_PAYLOAD_TOO_LARGE' } })
    ).toBe('translation.payloadTooLarge');
  });

  it('falls back to the generic error without a message', () => {
    expect(messageFor({ status: 500 })).toBe('global.errors.errorOccured');
  });

  it.each([
    ['fr', fr],
    ['en', en],
  ])('has the messages in %s', (_, locale) => {
    [
      'rateLimitedMinutes',
      'rateLimitedHours',
      'payloadTooLarge',
    ].forEach((key) =>
      expect(locale.translation[key]).toEqual(expect.any(String))
    );
  });
});

// The source language starts on the email's own (ADR-0023), read from its
// governance context; the user may still change it.
describe('modal-duplicate-translate source language', () => {
  const MAILING = { id: 'mailing-1', name: 'Soldes' };

  // The dialog's options as Vue would bind them, with the API stubbed.
  function dialog({ languages, language, failContext = false }) {
    const vm = {
      ...component.data(),
      groupId: 'group-1',
      initDestinationTree: () => {},
      resetDestination: () => {},
      $t: (key) => key,
      $axios: {
        $get: jest.fn(async (url) => {
          if (url === '/mailings/mailing-1/governance-context') {
            if (failContext) throw new Error('404');
            return { language };
          }
          return {
            features: [
              {
                featureType: 'translation',
                isActive: true,
                integration: { isActive: true },
                config: { availableLanguages: languages },
              },
            ],
          };
        }),
      },
    };
    Object.entries(component.methods).forEach(([name, method]) => {
      vm[name] = method.bind(vm);
    });
    Object.defineProperty(vm, 'sourceLanguageOptions', {
      get: () => component.computed.sourceLanguageOptions.call(vm),
    });
    return vm;
  }

  it("pre-fills the email's language", async () => {
    const vm = dialog({ languages: ['en-gb', 'fr', 'nl'], language: 'fr' });

    await vm.open(MAILING);

    expect(vm.form.sourceLanguage).toBe('fr');
  });

  it('picks the first option of that language when none is exact', async () => {
    const vm = dialog({ languages: ['fr', 'en-us', 'en-gb'], language: 'en' });

    await vm.open(MAILING);

    // The options are sorted by label: UK before US.
    expect(vm.form.sourceLanguage).toBe('en-gb');
  });

  it('leaves the source empty when no option has that language', async () => {
    const vm = dialog({ languages: ['en-gb', 'nl'], language: 'fr' });

    await vm.open(MAILING);

    expect(vm.form.sourceLanguage).toBe('');
  });

  it('leaves the source empty when the email has no language, or it cannot be read', async () => {
    const unknown = dialog({ languages: ['fr', 'nl'], language: null });
    const unread = dialog({ languages: ['fr', 'nl'], failContext: true });

    await unknown.open(MAILING);
    await unread.open(MAILING);

    expect(unknown.form.sourceLanguage).toBe('');
    expect(unread.form.sourceLanguage).toBe('');
  });

  it("leaves the source empty when the group's single language, already the target, is the email's", async () => {
    const vm = dialog({ languages: ['fr'], language: 'fr' });

    await vm.open(MAILING);

    expect(vm.form.targetLanguage).toBe('fr');
    expect(vm.form.sourceLanguage).toBe('');
  });

  it('is valid only when the source and the target differ', () => {
    const vm = dialog({ languages: ['fr', 'nl'] });
    vm.config.hasActiveIntegration = true;
    const isFormValid = () => component.computed.isFormValid.call(vm);
    vm.form = {
      newName: 'Soldes - FR',
      sourceLanguage: 'fr',
      targetLanguage: 'fr',
    };

    expect(isFormValid()).toBeFalsy();
    vm.form.targetLanguage = 'nl';
    expect(isFormValid()).toBeTruthy();
  });

  it('keeps a source the user already chose', () => {
    const vm = dialog({ languages: ['fr', 'nl'] });
    vm.mailing = MAILING;
    vm.config.availableLanguages = ['fr', 'nl'];
    vm.form.sourceLanguage = 'nl';

    vm.prefillSourceLanguage(MAILING, 'fr');

    expect(vm.form.sourceLanguage).toBe('nl');
  });
});
