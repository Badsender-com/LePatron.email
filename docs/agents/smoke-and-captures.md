# Smoke and captures

Every PR opened by an agent says what it saw in the running app, not only what the tests say. The agent runs a smoke on the PR branch and puts the proof in the PR description: a before/after when something changed on screen, a screenshot of what is new, or a video when the change is a movement.

The Claude Code skill [`smoke-and-captures`](../../.claude/skills/smoke-and-captures/SKILL.md) runs this page: its scripts start the base and PR branches side by side, sign in, walk and check the paths of a plan, capture both sides, and clean up. An agent without it follows the steps below by hand.

## When it applies

- **Something visible changes** (`packages/ui`, `packages/editor`, an email template, the block builder, a platform email): smoke, and before/after captures.
- **Something new appears** (a page, a modal, a button): smoke, and captures of the new state only.
- **An interaction changes** (drag and drop, a flow across several steps, an animation, a loading state): smoke, and a short video.
- **Nothing visible** (server only, a script, tests, docs): smoke the request or the command the change affects when it can run locally, and write `Captures : aucune (rien de visible)` with what was checked.

A smoke that could not run (a missing ESP account, an external service) says so and why. It is never written as done.

## Smoke

1. **Run the app on the PR branch.** `yarn dev` (port 3000, maildev on 1080) in the PR's worktree. Copy `.env` with `cp` from the main checkout; never print it, not even to list its keys: read the code that consumes a variable instead.
2. **Walk the path the change touches**, from where a user starts it, with the roles the PR names in « Droits touchés ». The super admin is `admin` at `/account/login`; other roles use the local accounts of a test company.
3. **Watch the console and the network**: no new error, no failing request on the path.
4. **Write it down** in « Test manuel »: the steps, the roles, what was seen.

The browser runs headless, with `--use-mock-keychain --password-store=basic`, and never with the user's own browser profile.

## Captures

- **Before** comes from the base branch, in a separate worktree (`git worktree add`), never by switching the branch of a checkout someone else uses. **After** comes from the PR branch.
- **Same conditions**: same viewport (1440×900 by default), same data, same state, same zoom on the region that changed. A full page only when the layout moved.
- **What moved, not everything**: one pair per change a reviewer should look at, labelled. A PR that touches five screens shows five pairs, not one.
- **Video**: WebM or MP4, under 30 seconds, only the interaction. A video replaces neither the screenshots of the final states nor the written steps.
- **Files** go in the scratchpad or in `captures/` (ignored by git), never in a commit.

### Public repository

Captures are published with the PR. Only local test data appears in them: no client name, real address, logo or content from a production or staging database, no token, key or URL with a secret in it. Crop or blur what cannot be avoided, or capture again with other data.

## Into the PR

The « Captures » section of the PR template holds them. `gh` uploads the files and rewrites their local references:

```bash
gh pr view <n> --json body --jq .body > body.md
# Edit the « Captures » section of body.md, e.g.:
# | Avant | Après |
# | ----- | ----- |
# | ![avant](./captures/list-before.png) | ![après](./captures/list-after.png) |
gh pr edit <n> --body-file body.md --attach ./captures/list-before.png --attach ./captures/list-after.png
```

A video does not render inside a table: attach it on its own line (`gh pr edit <n> --attach ./captures/drag.webm`). Then open the PR and check that every capture renders and that no `./captures/` path is left.

## Cleaning up

Before the report: stop the servers and the browser, check that no port is still listening (`lsof -nP -iTCP -sTCP:LISTEN`), remove the base-branch worktree and the capture files once they are on the PR.
