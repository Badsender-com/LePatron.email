const {
  trimEndOf,
  withoutSpacesAtLineEnds,
} = require('../../../packages/shared/text-rephrasing/line-ends.js');

describe('the ends of the lines of a marked text', () => {
  it.each([
    ['One line  ', 'One line'],
    ['First \nSecond ', 'First\nSecond'],
    ['In {bold}bold {/bold}', 'In {bold}bold{/bold}'],
    [
      'In {link1}{bold}both  {/bold}{/link1}\nNext',
      'In {link1}{bold}both{/bold}{/link1}\nNext',
    ],
    ['A variable {{name}} ', 'A variable {{name}}'],
    ['  Before is kept', '  Before is kept'],
    ['', ''],
  ])('takes the spaces off %j', (marked, expected) => {
    expect(withoutSpacesAtLineEnds(marked)).toBe(expected);
  });

  it('takes the given characters off the end, and there only', () => {
    expect(trimEndOf('https://example.com/a,b).', '.,)')).toBe(
      'https://example.com/a,b'
    );
    expect(trimEndOf('...', '.')).toBe('');
  });
});
