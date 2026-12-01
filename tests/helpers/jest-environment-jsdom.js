'use strict';

// The jsdom environment, for the tests that need a DOM:
//
//   /**
//    * @jest-environment <rootDir>/tests/helpers/jest-environment-jsdom.js
//    */
//
// Plain jsdom in a normal run. During a mutation run (stryker.config.mjs) it
// also tells Stryker which test covers which code, which `@jest-environment
// jsdom` cannot: without it, every mutant would run every test.
const { mixinJestEnvironment } = require('@stryker-mutator/jest-runner');
const JsdomEnvironment = require('jest-environment-jsdom');

module.exports = mixinJestEnvironment(JsdomEnvironment);
