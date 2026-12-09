#!/usr/bin/env node
// Signs in to a running LePatron, walks the paths a plan describes, checks
// what it expects, and takes the screenshots (and videos). The same plan runs
// against the base branch and the PR branch, so before and after are taken in
// the same conditions. A failed check stops the run with exit code 1.
//
//   node capture.mjs --plan plan.json --base-url http://localhost:3101 \
//     --out-dir captures --suffix after [--repo <checkout>] [--smoke-only]
//
// The password is never printed: the super admin's comes from the checkout's
// configuration (.env, then the development default), another account's
// from the environment variable the plan names.

import { createRequire } from 'node:module';
import { existsSync, readdirSync } from 'node:fs';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

const args = parseArgs(process.argv.slice(2));
const repo = path.resolve(args.repo || process.cwd());
const requireFromRepo = createRequire(path.join(repo, 'package.json'));
const puppeteer = requireFromRepo('puppeteer-core');

const plan = JSON.parse(await readFile(args.plan, 'utf8'));
const baseUrl = (args['base-url'] || 'http://localhost:3000').replace(
  /\/$/,
  ''
);
const outDir = path.resolve(args['out-dir'] || 'captures');
const suffix = args.suffix || 'after';
const [width, height] = plan.viewport || [1440, 900];

await mkdir(outDir, { recursive: true });

const browser = await puppeteer.launch({
  headless: 'new',
  executablePath: findBrowser(),
  // A fresh profile, and no access to the macOS keychain.
  args: ['--use-mock-keychain', '--password-store=basic'],
  defaultViewport: { width, height },
});

const smokeOnly = args['smoke-only'] === 'true';
const problems = [];
const written = [];
// One browser context per account: each shot runs with its own user (the
// plan's by default), and accounts never share a session.
const pages = new Map();
let failure = null;
try {
  for (const shot of plan.shots) {
    const user = shot.user || plan.user || 'admin';
    const page = await pageFor(user);
    const file = (ext) => path.join(outDir, `${shot.name}-${suffix}.${ext}`);
    try {
      await goto(page, shot.path || '/');
      if (shot.waitFor)
        await page.waitForSelector(shot.waitFor, { visible: true });

      const recorder =
        shot.video && !smokeOnly
          ? await page.screencast({ path: file('webm') })
          : null;
      for (const step of shot.steps || []) await runStep(page, step);
      if (recorder) {
        await new Promise((resolve) => setTimeout(resolve, 500));
        await recorder.stop();
        written.push(file('webm'));
      }

      await settle(page);
      if (!smokeOnly) {
        const target = shot.selector ? await page.$(shot.selector) : page;
        if (!target) throw new Error(`nothing matches ${shot.selector}`);
        await target.screenshot({
          path: file('png'),
          fullPage: !shot.selector && !!shot.full,
        });
        written.push(file('png'));
      }
      console.log(`ok   ${shot.name} (${label(user)})`);
    } catch (error) {
      // The state the step failed in, for the report.
      await page.screenshot({ path: file('failed.png') }).catch(() => {});
      failure = `${shot.name} (${label(user)}): ${error.message}`;
      console.log(`FAIL ${failure}`);
      console.log(
        `     state: ${path.relative(process.cwd(), file('failed.png'))}`
      );
      break;
    }
  }
} finally {
  await browser.close();
}

const report = path.join(outDir, `console-${suffix}.txt`);
await writeFile(report, problems.join('\n') + '\n');
for (const file of written) console.log(path.relative(process.cwd(), file));
console.log(
  problems.length
    ? `${
        problems.length
      } console error(s) or failed request(s): ${path.relative(
        process.cwd(),
        report
      )}`
    : 'No console error, no failed request.'
);
if (failure) process.exit(1);

async function pageFor(user) {
  const key = label(user);
  if (pages.has(key)) return pages.get(key);
  const context = await browser.createIncognitoBrowserContext();
  const page = await context.newPage();
  watch(page, problems);
  await signIn(page, user);
  pages.set(key, page);
  return page;
}

function label(user) {
  return typeof user === 'string' ? user : user.username;
}

// A page that sends back to the login page means the session is gone: the
// captures would show the login page, so the run stops.
async function goto(page, target) {
  await page.goto(baseUrl + target, { waitUntil: 'networkidle2' });
  if (new URL(page.url()).pathname.startsWith('/account/login')) {
    throw new Error(`${target} sent back to the login page: not signed in`);
  }
}

async function signIn(page, user) {
  const { username, password } = credentials(user);
  await page.goto(`${baseUrl}/account/login`, { waitUntil: 'networkidle2' });
  const answer = await page.evaluate(
    async (body) => {
      const response = await fetch('/api/account/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
      const json = await response.json().catch(() => null);
      return {
        status: response.status,
        signedIn: Boolean(json && (json.id || json._id)),
        twoFactor: Boolean(json && (json.twoFactor || json.recoveryCodes)),
      };
    },
    { username, password }
  );
  if (answer.twoFactor) {
    throw new Error(
      `${username} must pass two-factor authentication: use an account without it.`
    );
  }
  if (answer.status !== 200 || !answer.signedIn) {
    throw new Error(`Sign-in of ${username} refused (HTTP ${answer.status}).`);
  }
}

function credentials(user) {
  if (user === 'admin') {
    requireFromRepo('dotenv').config({ path: path.join(repo, '.env') });
    const { DEFAULTS } = requireFromRepo(
      './packages/server/config/dev-defaults.js'
    );
    const config = requireFromRepo('rc')(
      'lepatron',
      {
        admin: { username: 'admin', password: DEFAULTS['admin.password'] },
      },
      {}
    );
    return config.admin;
  }
  const password = process.env[user.passwordEnv];
  if (!password)
    throw new Error(
      `Set ${user.passwordEnv} to the password of ${user.username}.`
    );
  return { username: user.username, password };
}

async function runStep(page, step) {
  if (step.click) {
    await page.waitForSelector(step.click, { visible: true });
    await page.click(step.click);
  } else if (step.type) {
    const [selector, text] = step.type;
    await page.waitForSelector(selector, { visible: true });
    await page.type(selector, text, { delay: 30 });
  } else if (step.press) {
    await page.keyboard.press(step.press);
  } else if (step.hover) {
    await page.hover(step.hover);
  } else if (step.waitFor) {
    await page.waitForSelector(step.waitFor, { visible: true });
  } else if (step.goto) {
    await goto(page, step.goto);
  } else if (step.expect) {
    // [selector] or [selector, text]: visible, and holding the text.
    const [selector, text] = [].concat(step.expect);
    const element = await page
      .waitForSelector(selector, { visible: true, timeout: 10000 })
      .catch(() => null);
    if (!element) throw new Error(`expected ${selector} to be visible`);
    if (text !== undefined) {
      const content = await element.evaluate((node) => node.innerText);
      if (!content.includes(text)) {
        throw new Error(`expected ${selector} to contain « ${text} »`);
      }
    }
  } else if (step.expectNot) {
    await settle(page);
    const visible = await page
      .$eval(step.expectNot, (node) => !!node.offsetParent)
      .catch(() => false);
    if (visible)
      throw new Error(`expected ${step.expectNot} not to be visible`);
  } else if (step.wait) {
    await new Promise((resolve) => setTimeout(resolve, step.wait));
  } else {
    throw new Error(`Unknown step: ${JSON.stringify(step)}`);
  }
}

// Animations and late requests finish before the screenshot.
async function settle(page) {
  await page
    .waitForNetworkIdle({ idleTime: 300, timeout: 10000 })
    .catch(() => {});
  await new Promise((resolve) => setTimeout(resolve, 300));
}

function watch(page, list) {
  page.on('console', (message) => {
    if (message.type() === 'error') list.push(`console: ${message.text()}`);
  });
  page.on('pageerror', (error) => list.push(`page: ${error.message}`));
  page.on('response', (response) => {
    if (response.status() >= 400) {
      list.push(
        `HTTP ${response.status()} ${response.request().method()} ${
          new URL(response.url()).pathname
        }`
      );
    }
  });
}

// The repository has puppeteer-core only, without a browser: CHROME_PATH,
// else the newest Chromium Playwright installed.
function findBrowser() {
  if (process.env.CHROME_PATH) return process.env.CHROME_PATH;
  const caches = [
    path.join(os.homedir(), 'Library/Caches/ms-playwright'),
    path.join(os.homedir(), '.cache/ms-playwright'),
  ];
  const binaries = [
    'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing',
    'chrome-mac/Chromium.app/Contents/MacOS/Chromium',
    'chrome-linux/chrome',
  ];
  for (const cache of caches) {
    if (!existsSync(cache)) continue;
    const versions = readdirSync(cache)
      .filter((dir) => /^chromium-\d+$/.test(dir))
      .sort((a, b) => Number(b.split('-')[1]) - Number(a.split('-')[1]));
    for (const version of versions) {
      const found = binaries
        .map((binary) => path.join(cache, version, binary))
        .find((binary) => existsSync(binary));
      if (found) return found;
    }
  }
  console.error(
    'No browser found: set CHROME_PATH, or install one with `npx playwright install chromium`.'
  );
  process.exit(1);
}

function parseArgs(argv) {
  const result = {};
  for (let i = 0; i < argv.length; i += 1) {
    const key = argv[i].replace(/^--/, '');
    if (key === 'smoke-only') {
      result[key] = 'true';
    } else {
      result[key] = argv[i + 1];
      i += 1;
    }
  }
  if (!result.plan) {
    console.error(
      'Usage: capture.mjs --plan plan.json [--base-url URL] [--out-dir DIR] [--suffix before|after] [--repo DIR] [--smoke-only]'
    );
    process.exit(2);
  }
  return result;
}
