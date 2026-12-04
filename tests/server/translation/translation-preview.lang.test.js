'use strict';

// The translated copy's preview says the copy's language (ADR-0023): the `lang`
// of its `<html>` is the copy's locale.

jest.mock('../../../packages/server/mailing/mailing.service', () => ({}));

const {
  withHtmlLang,
} = require('../../../packages/server/translation/translation-preview.js');

describe("the copy's preview language", () => {
  it('replaces the lang the preview has', () => {
    expect(
      withHtmlLang('<html dir="ltr" lang="fr"><body></body></html>', 'nl-BE')
    ).toBe('<html lang="nl-BE" dir="ltr"><body></body></html>');
    expect(withHtmlLang("<HTML lang='fr'><body></body></HTML>", 'nl')).toBe(
      '<html lang="nl"><body></body></HTML>'
    );
  });

  it('adds one to a preview with none', () => {
    expect(
      withHtmlLang('<!doctype html><html><body></body></html>', 'nl')
    ).toBe('<!doctype html><html lang="nl"><body></body></html>');
  });

  it('leaves the other attributes, a data-lang included', () => {
    expect(
      withHtmlLang(
        '<html data-lang="fr" xmlns:v="urn:v"><body></body></html>',
        'nl'
      )
    ).toBe(
      '<html lang="nl" data-lang="fr" xmlns:v="urn:v"><body></body></html>'
    );
  });

  it('leaves the preview as it is without a locale', () => {
    const html = '<html lang="fr"><body></body></html>';

    expect(withHtmlLang(html, null)).toBe(html);
    expect(withHtmlLang(html, undefined)).toBe(html);
    expect(withHtmlLang(html, '"><script>')).toBe(html);
  });
});
