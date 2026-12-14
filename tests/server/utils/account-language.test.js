'use strict';

jest.mock('../../../packages/server/utils/logger.js', () => ({
  warn: jest.fn(),
}));

const logger = require('../../../packages/server/utils/logger.js');
const {
  resolveLanguage,
} = require('../../../packages/server/utils/account-language.js');

describe('the language of an account', () => {
  beforeEach(() => logger.warn.mockClear());

  it.each([
    ['fr', 'fr'],
    ['fr-FR', 'fr'],
    ['FR', 'fr'],
    ['en', 'en'],
    ['en-US', 'en'],
    ['EN', 'en'],
    [' en_GB ', 'en'],
  ])('reads %p as %p', (lang, language) => {
    expect(resolveLanguage(lang)).toBe(language);
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('is English for an account without a language, and says nothing', () => {
    expect(resolveLanguage(undefined)).toBe('en');
    expect(resolveLanguage('')).toBe('en');
    expect(logger.warn).not.toHaveBeenCalled();
  });

  it('is English for a language the application does not translate, and logs it', () => {
    expect(resolveLanguage('de')).toBe('en');
    expect(logger.warn).toHaveBeenCalledWith(
      expect.stringContaining('"de" is not a translated language')
    );
  });

  it('logs an account value quoted and cut', () => {
    resolveLanguage(`x${'y'.repeat(100)}`);

    const [message] = logger.warn.mock.calls[0];
    expect(message).toContain(`"x${'y'.repeat(19)}"`);
    expect(message).not.toContain('y'.repeat(20));
  });
});
