# Tests Directory

This directory contains all unit tests for LePatron.email, organized to mirror the source code structure.

## Structure

```
/tests/
├── README.md                      # This file
├── server/                        # Backend tests
│   ├── comment/
│   │   ├── comment.test.js
│   │   ├── comment.service.test.js
│   │   └── comment.controller.test.js
│   ├── notification/
│   │   └── notification.test.js
│   └── ...                        # Other backend resources
└── ui/                            # Frontend tests
    ├── components/
    │   ├── notification-bell.test.js
    │   └── ...
    └── utils/
        ├── date-helpers.test.js
        └── ...
```

## Principles

### Mirror Source Structure

Tests mirror the source code structure exactly:

- **Source**: `packages/server/comment/comment.service.js`
- **Test**: `tests/server/comment/comment.service.test.js`

### Centralized, Not Co-located

- All unit tests are in this `/tests/` directory
- Easier to find and manage all tests
- Clear separation between source and test code
- Avoids cluttering source directories

### Import Paths

Since tests are in a separate directory, use relative paths to import source:

```javascript
// tests/server/comment/comment.test.js
const commentService = require('../../../packages/server/comment/comment.service');

// tests/ui/components/notification-bell.test.js
import NotificationBell from '../../../packages/ui/components/notification-bell.vue';
```

## Running Tests

```bash
# Run all tests
yarn test

# Run specific test file
yarn test tests/server/comment/comment.test.js

# Run tests matching pattern
yarn test -- --grep "Comment"

# Run tests in watch mode
yarn test --watch

# Run with coverage
yarn test --coverage
```

## Skipped Acceptance Tests

The first PR of a new feature ships its acceptance tests before the code (see the "New Feature Workflow" in [AGENTS.md](../AGENTS.md) and the `tdd` skill). They are written in full but skipped, so CI stays green:

```javascript
// Turned on by #1234 (search across all workspaces)
describe.skip('global mailing search', () => {
  let searchMailings;

  beforeAll(() => {
    // Not at the top of the file: the module doesn't exist until #1234.
    ({
      searchMailings,
    } = require('../../../packages/server/mailing/mailing-search.service'));
  });

  it('never returns a mailing from a workspace the user has no right on', async () => {
    // ...
  });
});
```

- Every `describe.skip` names the ticket that turns it on.
- The ticket's PR removes the `.skip`, sees the tests fail, then makes them pass.

## Writing Tests

### Backend Test Template

```javascript
// tests/server/{resource}/{resource}.test.js
'use strict';

const service = require('../../../packages/server/{resource}/{resource}.service');

describe('{Resource} Service', () => {
  beforeEach(() => {
    // Setup before each test
  });

  afterEach(() => {
    // Cleanup after each test
  });

  describe('create', () => {
    it('should create a new {resource}', async () => {
      const data = {
        /* test data */
      };
      const result = await service.create(data);

      expect(result).toBeDefined();
      expect(result.field).toBe(data.field);
    });

    it('should throw error if required field missing', async () => {
      await expect(service.create({})).rejects.toThrow();
    });
  });

  describe('findById', () => {
    it('should find {resource} by id', async () => {
      // Test implementation
    });
  });
});
```

### Frontend Test Template

```javascript
// tests/ui/components/{component}.test.js
import { mount, shallowMount } from '@vue/test-utils';
import Component from '../../../packages/ui/components/{component}.vue';

describe('Component', () => {
  it('should render correctly', () => {
    const wrapper = shallowMount(Component);
    expect(wrapper.exists()).toBe(true);
  });

  it('should emit event on click', async () => {
    const wrapper = mount(Component);
    await wrapper.find('button').trigger('click');
    expect(wrapper.emitted('click')).toBeTruthy();
  });

  it('should display prop value', () => {
    const wrapper = mount(Component, {
      propsData: { message: 'Test' },
    });
    expect(wrapper.text()).toContain('Test');
  });
});
```

### Utility Test Template

```javascript
// tests/ui/utils/{util}.test.js
import { functionName } from '../../../packages/ui/utils/{util}';

describe('functionName', () => {
  it('should handle normal case', () => {
    expect(functionName('input')).toBe('expected');
  });

  it('should handle edge case', () => {
    expect(functionName('')).toBe('');
    expect(functionName(null)).toBe(null);
  });

  it('should throw on invalid input', () => {
    expect(() => functionName(undefined)).toThrow();
  });
});
```

## Test Coverage

Check test coverage:

```bash
yarn test --coverage
```

Coverage reports are generated in `/coverage/` directory.

### Coverage Goals

- Critical paths: 80%+ coverage
- Services and controllers: 70%+ coverage
- Utilities: 90%+ coverage
- UI components: 60%+ coverage

## Mutation Testing

Coverage says which code a test runs; mutation testing says which code a test checks. [Stryker](https://stryker-mutator.io/) changes the code in small ways (a condition flipped, a value replaced, a call removed), one mutant at a time, and runs the tests that cover it: a mutant no test fails on _survived_, an assertion is missing. Configuration: [stryker.config.mjs](../stryker.config.mjs).

```bash
# One package, or one folder of it, at a time
yarn test:mutation --mutate 'packages/shared/**/*.js'

# For a cleanup: every covering test runs, not only the first to fail
yarn test:mutation --mutate 'packages/shared/gallery/*.js' --disableBail
node scripts/mutation-report.js --tests tests/shared/
```

- **Light on the machine.** Two test processes, at low priority; each mutant runs only the tests related to its file and covering it; mutants in code run at load time (constants, tables) are skipped, each would rerun every test importing the module. A file of ~100 lines takes 1–2 minutes. Results are kept in `reports/mutation/` (ignored by git), and a run only tests again the mutants of code or tests that changed.
- **Never the whole repository at once**: a package or a folder per run, one run at a time.
- **The report** (`reports/mutation/mutation.html`, or `scripts/mutation-report.js` in the terminal) lists the tests that kill no mutant, the tests whose kills another test also makes, and the mutants no test catches. Pass `--tests` the test folder of the mutated package: a test of another package kills nothing in this run, and is not useless for it.

### Cleaning up tests with it

A cleanup changes tests only, never the code under test.

- **A surviving mutant** gets the assertion that kills it, in the test that already covers the case. An equivalent mutant (same behavior, written differently) stays, noted in the PR.
- **A test that kills no mutant** is removed, unless it checks something no mutant can break (a call made with the right arguments to a mock, an error message); then it gets the assertion it lacks.
- **A test whose kills another test makes** is a candidate only. It stays when it states a case of its own (an empty input, a boundary); two tests that state the same case become one.
- The mutation score of the package does not go down, and `yarn test-ci` stays green. The PR gives the score before and after.

Tests that need a DOM name the jsdom environment of `tests/helpers/jest-environment-jsdom.js` in their docblock, not `jsdom`: Stryker can tell which test covers which code only through it.

## Best Practices

### Do

- ✅ Test behavior, not implementation
- ✅ Use descriptive test names
- ✅ Test edge cases and error conditions
- ✅ Keep tests isolated (no dependencies between tests)
- ✅ Use `beforeEach`/`afterEach` for setup/cleanup
- ✅ Mock external dependencies (API calls, database)

### Don't

- ❌ Test framework code (e.g., testing if Vue reactive works)
- ❌ Test trivial getters/setters
- ❌ Share state between tests
- ❌ Make tests depend on execution order
- ❌ Test implementation details (internal functions)

## Mocking

### Mock Database Calls

```javascript
jest.mock('../../../packages/server/utils/database', () => ({
  findOne: jest.fn(),
  create: jest.fn(),
}));
```

### Mock External APIs

```javascript
jest.mock('axios');
axios.get.mockResolvedValue({
  data: {
    /* mock data */
  },
});
```

### Mock Vue Store

```javascript
const store = {
  state: { user: { id: '123' } },
  dispatch: jest.fn(),
  commit: jest.fn(),
};
```

## CI Integration

Tests run automatically:

- On every push
- On every pull request
- Before deployment

**CI Requirements**:

- All tests must pass
- No failing tests allowed
- Coverage thresholds must be met (if configured)

## Migration Guide

If you have existing co-located tests (e.g., `comment.test.js` next to `comment.service.js`):

1. **Move** the test file to the `/tests/` directory

   ```bash
   mv packages/server/comment/comment.test.js tests/server/comment/comment.test.js
   ```

2. **Update** import paths in the test file

   ```javascript
   // Before
   const service = require('./comment.service');

   // After
   const service = require('../../../packages/server/comment/comment.service');
   ```

3. **Run** tests to verify they still work
   ```bash
   yarn test tests/server/comment/comment.test.js
   ```

## Related Documentation

- [AGENTS.md](../AGENTS.md) - Testing conventions
- [docs/AI_POLICIES.md](../docs/AI_POLICIES.md) - Testing requirements
- [packages/documentation/tests/README.md](../packages/documentation/tests/README.md) - Integration tests
