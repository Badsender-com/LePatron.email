#!/usr/bin/env node
'use strict';

/**
 * Reads the report of a mutation run (reports/mutation/mutation.json) and
 * lists what the test cleanup acts on:
 *
 * - the tests that kill no mutant: they run the code without checking it;
 * - the tests whose every kill another test also makes: candidates to merge
 *   or remove;
 * - the mutants that survived or that no test runs: an assertion is missing.
 *
 * Only meaningful when the run was made with --disableBail (every test that
 * covers a mutant runs, not only the first to fail), and when the mutated
 * files are the ones the listed tests are about: a server test kills nothing
 * in a run that mutated packages/shared only.
 *
 * Usage:
 *   node scripts/mutation-report.js [--tests tests/shared/] [--report path]
 */

const fs = require('fs');
const path = require('path');

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};

const reportPath = option('report', 'reports/mutation/mutation.json');
const testsPrefix = option('tests', '');
const report = JSON.parse(fs.readFileSync(reportPath, 'utf8'));
const root = report.projectRoot || process.cwd();
const relative = (file) => path.relative(root, path.resolve(root, file));

const tests = new Map();
for (const [file, { tests: list }] of Object.entries(report.testFiles || {})) {
  for (const test of list) {
    tests.set(test.id, {
      file: relative(file),
      name: test.name,
      line: test.location ? test.location.start.line : null,
      kills: new Set(),
      covers: 0,
    });
  }
}

const unchecked = [];
for (const [file, { mutants }] of Object.entries(report.files)) {
  for (const mutant of mutants) {
    for (const id of mutant.coveredBy || []) {
      if (tests.has(id)) tests.get(id).covers += 1;
    }
    for (const id of mutant.killedBy || []) {
      if (tests.has(id)) tests.get(id).kills.add(mutant.id);
    }
    if (mutant.status === 'Survived' || mutant.status === 'NoCoverage') {
      unchecked.push({
        where: `${relative(file)}:${mutant.location.start.line}:${
          mutant.location.start.column
        }`,
        status: mutant.status,
        mutator: mutant.mutatorName,
        replacement: mutant.replacement,
      });
    }
  }
}

const scope = [...tests.values()].filter(
  (test) => test.covers > 0 && test.file.startsWith(testsPrefix)
);
const label = (test) =>
  `${test.file}${test.line ? `:${test.line}` : ''} — ${test.name}`;

const killNothing = scope.filter((test) => test.kills.size === 0);

// A test is redundant when another test kills every mutant it kills. Of two
// tests with the same kills, the second one listed is.
const killers = scope.filter((test) => test.kills.size > 0);
const redundant = killers
  .map((test, index) => {
    const cover = killers.find(
      (other, otherIndex) =>
        other !== test &&
        (other.kills.size > test.kills.size ||
          (other.kills.size === test.kills.size && otherIndex < index)) &&
        [...test.kills].every((id) => other.kills.has(id))
    );
    return cover && { test, cover };
  })
  .filter(Boolean);

const lines = [];
lines.push(`# Mutation report${testsPrefix ? ` — ${testsPrefix}` : ''}`, '');
lines.push(
  `${scope.length} tests cover mutated code; ${killNothing.length} kill nothing, ${redundant.length} only repeat another test's kills; ${unchecked.length} mutants unchecked.`,
  ''
);
lines.push('## Tests that kill no mutant', '');
killNothing.forEach((test) =>
  lines.push(`- ${label(test)} (covers ${test.covers})`)
);
lines.push('', '## Tests whose kills another test makes', '');
redundant.forEach(({ test, cover }) =>
  lines.push(
    `- ${label(test)} (${test.kills.size})`,
    `  - also killed by ${label(cover)}`
  )
);
lines.push('', '## Mutants no test catches', '');
unchecked.forEach((mutant) =>
  lines.push(
    `- ${mutant.where} ${mutant.status} ${mutant.mutator}: \`${String(
      mutant.replacement
    )
      .replace(/\s+/g, ' ')
      .slice(0, 80)}\``
  )
);
process.stdout.write(lines.join('\n') + '\n');
