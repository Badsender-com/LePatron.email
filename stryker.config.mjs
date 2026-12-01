// Mutation testing (Stryker): changes the code in small ways (a condition
// flipped, a value replaced) and checks that a test fails each time. A mutant
// that survives points to a test missing or too weak; a test that kills no
// mutant protects nothing. See tests/README.md, "Mutation testing".
//
// Runs one package at a time, the files given on the command line:
//   yarn test:mutation --mutate 'packages/shared/**/*.js'
//
// Light on the machine on purpose: two test processes, and each mutant only
// runs the tests that cover it.

/** @type {import('@stryker-mutator/api/core').PartialStrykerOptions} */
export default {
  testRunner: 'jest',
  jest: { projectType: 'custom', configFile: 'jest.config.js' },
  coverageAnalysis: 'perTest',
  // A mutant in code run at load time (a constant, a table) is covered by
  // every test that imports the module, often the whole suite: one such
  // mutant costs a full run. Only the mutants inside functions are tested.
  ignoreStatic: true,
  concurrency: 2,
  timeoutMS: 10000,
  // Results are kept between runs: only the mutants of changed code or tests
  // run again.
  incremental: true,
  incrementalFile: 'reports/mutation/stryker-incremental.json',
  reporters: ['clear-text', 'progress', 'html', 'json'],
  htmlReporter: { fileName: 'reports/mutation/mutation.html' },
  jsonReporter: { fileName: 'reports/mutation/mutation.json' },
  clearTextReporter: { allowColor: false, logTests: false, maxTestsToLog: 0 },
  // The sandbox copies the repository: what no test reads stays out.
  ignorePatterns: [
    '.claude',
    'captures',
    'coverage',
    'cypress',
    'docs',
    // public/lang is read by the server and its tests: only the heavy
    // static folders stay out.
    'public/dist',
    'public/fa',
    'public/mdi',
    'public/source',
    'packages/documentation',
    'reports',
    'tmp',
    'uploads',
  ],
  tempDirName: '.stryker-tmp',
  cleanTempDir: 'always',
};
