/**
 * @jest-environment jsdom
 */

'use strict';

const {
  runQualityChecks,
} = require('../../../packages/editor/src/js/ext/quality/engine.js');
const { fakeViewModel, exportOf } = require('./fake-view-model');

const heroBlocks = [
  { id: 'ko_heroBlock_1', type: 'heroBlock' },
  { id: 'ko_heroBlock_2', type: 'heroBlock' },
];

const reportEveryBlock = {
  id: 'fake',
  category: 'content',
  severity: 'warning',
  run: (ctx) =>
    ctx.blocks.map((block) => ({
      messageKey: 'Fake',
      blockId: block.id,
      propertyPath: 'text',
      value: block.text,
    })),
};

describe('runQualityChecks', () => {
  it('exports the HTML only once, and not at all when it is given', () => {
    const vm = fakeViewModel();
    runQualityChecks(vm);
    expect(vm.exportHTML).toHaveBeenCalledTimes(1);

    vm.exportHTML.mockClear();
    runQualityChecks(vm, { html: '<p></p>' });
    expect(vm.exportHTML).not.toHaveBeenCalled();
  });

  it('completes each finding with its rule, block label and fingerprint', () => {
    const vm = fakeViewModel({ blocks: heroBlocks });
    // The block's name, as the other right panels give it (ADR 0020).
    vm.t = (key, params = {}) => `bloc ${params.place}`;
    const { findings } = runQualityChecks(vm, { rules: [reportEveryBlock] });

    expect(findings).toHaveLength(2);
    expect(findings[1]).toMatchObject({
      ruleId: 'fake',
      category: 'content',
      severity: 'warning',
      messageKey: 'Fake',
      params: {},
      blockId: 'ko_heroBlock_2',
      blockLabel: 'Hero · bloc 2',
      propertyPath: 'text',
    });
  });

  it('changes the fingerprint when the faulty value changes', () => {
    const run = (text) =>
      runQualityChecks(
        fakeViewModel({ blocks: [{ ...heroBlocks[0], text }] }),
        { rules: [reportEveryBlock] }
      ).findings[0].fingerprint;

    expect(run('a')).toBe(run('a'));
    expect(run('a')).not.toBe(run('b'));
  });

  it('tells identical findings of a block apart, the same way every run', () => {
    const twice = {
      ...reportEveryBlock,
      run: () => [
        { messageKey: 'Fake', blockId: 'ko_heroBlock_1', value: 'Read more' },
        { messageKey: 'Fake', blockId: 'ko_heroBlock_1', value: 'Read more' },
      ],
    };
    const run = () =>
      runQualityChecks(fakeViewModel({ blocks: heroBlocks }), {
        rules: [twice],
      }).findings.map((f) => f.fingerprint);

    const [first, second] = run();
    expect(first).not.toBe(second);
    expect(run()).toEqual([first, second]);
  });

  it('lists every check with its status, passed ones included', () => {
    const passing = { ...reportEveryBlock, id: 'passing', run: () => [] };
    const vm = fakeViewModel({ blocks: heroBlocks });
    const { checks } = runQualityChecks(vm, {
      rules: [reportEveryBlock, passing],
    });

    expect(checks).toMatchObject([
      { ruleId: 'fake', category: 'content', status: 'failed', count: 2 },
      { ruleId: 'passing', category: 'content', status: 'passed', count: 0 },
    ]);
  });

  it('returns the context it built, for the remote pass to reuse', () => {
    const { ctx } = runQualityChecks(fakeViewModel({ blocks: heroBlocks }), {
      rules: [],
    });
    expect(ctx.blocks).toHaveLength(2);
    expect(ctx.remote).toBeNull();
  });

  it('lists what to ask the server about on the local pass only', () => {
    const html = exportOf({
      ko_heroBlock_1: '<a href="https://brand.com">Go</a>',
    });
    const vm = fakeViewModel({ blocks: heroBlocks, html });
    expect(runQualityChecks(vm, { rules: [] }).resources.links).toEqual([
      'https://brand.com',
    ]);
    expect(
      runQualityChecks(vm, { rules: [], remote: { links: {} } }).resources
    ).toEqual({ links: [], images: [] });
  });

  it('says what a passed check found, with its parameters', () => {
    const passing = {
      ...reportEveryBlock,
      titleKey: 'Weight',
      passKey: 'Weighs __size__ KB',
      passParams: () => ({ size: 12 }),
      run: () => [],
    };
    const { checks } = runQualityChecks(fakeViewModel(), { rules: [passing] });

    expect(checks[0]).toMatchObject({
      titleKey: 'Weight',
      passKey: 'Weighs __size__ KB',
      passParams: { size: 12 },
    });
  });

  it('says the pass a check picks for this email, its own when it cannot tell', () => {
    const picking = (passKeyOf) => ({
      ...reportEveryBlock,
      passKey: 'Every image is fine',
      passKeyOf,
      passParams: () => ({ count: 2 }),
      run: () => [],
    });
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const passOf = (rule) =>
      runQualityChecks(fakeViewModel(), { rules: [rule] }).checks[0];

    expect(passOf(picking(() => '__count__ not judged'))).toMatchObject({
      status: 'passed',
      passKey: '__count__ not judged',
      passParams: { count: 2 },
    });
    expect(passOf(picking(() => null)).passKey).toBe('Every image is fine');
    const broken = passOf(
      picking(() => {
        throw new Error('boom');
      })
    );
    expect(broken).toMatchObject({
      status: 'passed',
      passKey: 'Every image is fine',
      passParams: {},
    });
    console.error.mockRestore();
  });

  it('keeps running the other checks when one of them throws', () => {
    const broken = {
      ...reportEveryBlock,
      id: 'broken',
      run: () => {
        throw new Error('boom');
      },
    };
    jest.spyOn(console, 'error').mockImplementation(() => {});
    const vm = fakeViewModel({ blocks: heroBlocks });
    const { findings, checks } = runQualityChecks(vm, {
      rules: [broken, reportEveryBlock],
    });

    expect(findings).toHaveLength(2);
    expect(checks[0]).toMatchObject({ ruleId: 'broken', status: 'error' });
    console.error.mockRestore();
  });

  it('traces an exported node back to the block it lives in', () => {
    let traced;
    const tracer = {
      ...reportEveryBlock,
      run: (ctx) => {
        traced = Array.from(ctx.doc.querySelectorAll('span')).map((node) =>
          ctx.blockIdOf(node)
        );
        return [];
      },
    };
    const html = exportOf(
      { ko_heroBlock_1: '<table><tr><td><span>in</span></td></tr></table>' },
      { frame: '<span>frame</span>' }
    );
    runQualityChecks(fakeViewModel({ blocks: heroBlocks, html }), {
      rules: [tracer],
    });

    expect(traced).toEqual([null, 'ko_heroBlock_1']);
  });

  it('judges the blocks of every container, not only the main one', () => {
    const vm = fakeViewModel({
      blocks: [heroBlocks[0]],
      containers: {
        footerBlocks: [{ id: 'ko_textBlock_9', type: 'textBlock' }],
      },
    });
    const { findings } = runQualityChecks(vm, { rules: [reportEveryBlock] });

    expect(findings.map((f) => f.blockId)).toEqual([
      'ko_heroBlock_1',
      'ko_textBlock_9',
    ]);
  });

  it('reads a template without a main container', () => {
    const vm = fakeViewModel();
    vm.content = () => ({ tracking: () => ({ trackingUrls: () => [] }) });

    const { findings, checks } = runQualityChecks(vm, {
      rules: [reportEveryBlock],
    });
    expect(findings).toEqual([]);
    expect(checks).toEqual([
      expect.objectContaining({
        ruleId: 'fake',
        category: 'content',
        status: 'passed',
        count: 0,
      }),
    ]);
  });

  describe('when the engine itself fails', () => {
    beforeEach(() => jest.spyOn(console, 'error').mockImplementation(() => {}));
    afterEach(() => console.error.mockRestore());

    it('reports no finding when the email cannot be read', () => {
      const vm = fakeViewModel();
      vm.content = () => {
        throw new Error('boom');
      };

      expect(runQualityChecks(vm, { rules: [reportEveryBlock] })).toEqual({
        findings: [],
        checks: [{ ruleId: 'fake', category: 'content', status: 'error' }],
        // Nothing to ask the server about either.
        html: '<html><body></body></html>',
        resources: { links: [], images: [] },
        ctx: null,
        turnedOff: [],
      });
    });

    it('fails only the rule whose findings cannot be completed', () => {
      const malformed = { ...reportEveryBlock, id: 'bad', run: () => [null] };
      const vm = fakeViewModel({ blocks: heroBlocks });
      const { findings, checks } = runQualityChecks(vm, {
        rules: [malformed, reportEveryBlock],
      });

      expect(checks.map((c) => c.status)).toEqual(['error', 'failed']);
      expect(findings).toHaveLength(2);
    });
  });
});
