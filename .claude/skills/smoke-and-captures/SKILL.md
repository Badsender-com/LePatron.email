---
name: smoke-and-captures
description: Run the app on a branch, walk and check the paths a change touches (smoke), and put before/after screenshots, or a video, of what changed into the PR description. Use before opening or updating a PR, to check a change works in the running app, and when the user says "smoke", "lancer l'app", "capture", "screenshot", "avant/après", "before/after" or "vidéo".
---

# Smoke and captures

The rule (when it applies, what to show, what may appear on a public repository) is [docs/agents/smoke-and-captures.md](../../../docs/agents/smoke-and-captures.md). Read it first. This skill runs it.

## 1. Write the plan

One plan describes the smoke and the captures: the paths to walk, what each must show, and what to capture. The same plan runs on the base branch and on the PR branch, so both sides are taken in the same conditions. Keep it in the scratchpad, not in the repository. The selectors below only illustrate: read the components the change touches for the real ones.

```json
{
  "user": "admin",
  "viewport": [1440, 900],
  "shots": [
    {
      "name": "new-folder",
      "path": "/",
      "waitFor": ".v-main",
      "video": true,
      "steps": [
        { "click": "[data-test=new-folder]" },
        { "type": ["input[name=name]", "Été"] },
        { "press": "Enter" },
        { "expect": [".bs-workspace-tree", "Été"] }
      ]
    },
    {
      "name": "new-folder-writer",
      "user": {
        "username": "writer@test.local",
        "passwordEnv": "SMOKE_WRITER_PASSWORD"
      },
      "path": "/",
      "waitFor": ".v-main",
      "steps": [{ "expectNot": "[data-test=new-folder]" }]
    }
  ]
}
```

- `user`, for the plan or for one shot: `"admin"` (the super admin, password read from the checkout's configuration), or `{ "username": "…", "passwordEnv": "VAR" }` for another role, the password in that variable. Each account gets its own session. An account with two-factor authentication cannot be used.
- A shot: `path`, `waitFor` (visible before anything), `steps`, then a screenshot of `selector` (the region that changed) or of the viewport (`"full": true` for the whole page). `"video": true` records the steps as WebM.
- Steps: `click`, `type` (`[selector, text]`), `press`, `hover`, `waitFor`, `goto`, `wait` (ms), and the checks: `expect` (`selector`, or `[selector, text]`: visible and holding the text) and `expectNot` (`selector` not visible).
- **The checks make the smoke.** Each shot ends with the `expect` that proves the change works, and a shot per role the PR names in « Droits touchés ». A failed check stops the run (exit 1), names the shot and the step, and saves the page as `<name>-<side>.failed.png`. A page that sends back to the login page stops it too.
- One shot per change a reviewer should look at, named after it.

## 2. Run it

From the PR's checkout or worktree:

```bash
.claude/skills/smoke-and-captures/scripts/before-after.sh --plan <plan.json>
```

It starts the PR branch on port 3101 and the base branch (`origin/develop`, `--base <ref>` otherwise) on 3102 in a temporary worktree, waits for both, runs the plan on each, then stops both servers and removes the worktree. Files land in `captures/` (ignored by git): `<name>-before.png`, `<name>-after.png`, `<name>-after.webm`, and `console-<side>.txt` with the console errors and failed requests of each side.

- **New screen**: `--after-only`.
- **Nothing visible to capture** (server change, a fix with no visual): `--smoke-only` walks and checks the plan on the PR branch, without screenshots.
- **App already running on the PR branch**: `--after-url http://localhost:3000`.
- **Ports taken**: `AFTER_PORT=… BEFORE_PORT=…`.
- **Editor changed**: `BUILD_EDITOR=1`, or the PR side keeps the editor last built in its checkout.
- **One side only, on an app already running**: `node .claude/skills/smoke-and-captures/scripts/capture.mjs --plan <plan.json> --base-url <url> --suffix after`.

The first run takes a few minutes: an editor build for the base worktree, then a Nuxt build for each side. Both sides read the same local database. The browser is `CHROME_PATH`, or else the newest Chromium Playwright installed (`npx playwright install chromium`): the repository has `puppeteer-core` only, without a browser.

**When the path is not known in advance** (where a bug shows, how a screen behaves on odd data), explore first with a browser you drive step by step (the Playwright tools), on the app the script runs or on `yarn dev`. Then write what you found as a plan, so the checks and the captures can be run again.

Never print `.env`, the password or a session cookie. Check that the script left nothing listening (`lsof -nP -iTCP -sTCP:LISTEN`).

## 3. Look at them

Open every capture before publishing (Read shows images). Check that it shows the change, that before and after match apart from it, and that no client name, real address or secret appears. A new line in `console-after.txt` that `console-before.txt` does not have is a finding of the smoke: fix it or say it in the PR.

## 4. Into the PR

Fill the « Captures » section of the body with local references, then let `gh` upload them:

```bash
gh pr view <n> --json body --jq .body > <scratchpad>/body.md
# « Captures » section, e.g.:
# | Avant | Après |
# | ----- | ----- |
# | ![Liste des emails, avant](./captures/mailings-list-before.png) | ![Liste des emails, après](./captures/mailings-list-after.png) |
gh pr edit <n> --body-file <scratchpad>/body.md \
  --attach ./captures/mailings-list-before.png --attach ./captures/mailings-list-after.png
```

Run `gh` from the checkout root so the `./captures/` paths match. A video goes on its own line, outside the table. Then fetch the body again: no `./captures/` path may be left, and every capture must render.

Write the smoke itself in « Test manuel »: the steps, the roles, what was seen, and the console result.

## 5. Clean up

Once the captures are on the PR, delete `captures/`. A run that failed may leave a `.claude/worktrees/smoke-before-*` worktree: `git worktree remove --force` it.
