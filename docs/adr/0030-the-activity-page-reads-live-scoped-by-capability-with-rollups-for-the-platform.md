# The Activity page reads live, scoped by capability, with rollups for the platform view

- Status: proposed
- Date: 2026-11-19
- Epic: #1642

Operators and companies want to follow usage by company and by month: active users, templates, emails and custom blocks created. Until now this came from a standalone static dashboard fed by a database export: stale, behind a shared password, and weighing tens of megabytes. The app gets an **Activity page** that reads its own database live, through new server routes (`packages/server/activity/`), never from an export. It is a new surface, rewritten in the app's stack (Nuxt 2, Vuetify 2, design-system components, no left sidebar); the standalone code is only a behavioural reference.

**Name.** The feature is called Activity (UI: Activité). "Dashboard" stays reserved for the Metabase dashboards embedded per company (the `dashboard` module), which have nothing in common with it.

**Views and rights.** Two capabilities, declared in `packages/shared/access/roles.js`: `activity.read` (the activity of one's own company: company admin, tech admin, super admin) and `activity.read-platform` (every company and the comparison: super admin). Scope is checked apart, as for every capability (ADR 0004): a company admin cannot name another company. A company admin and a tech admin get the same page, locked to their company (the Company view). A super admin opens the Platform view by default, with a multi-company filter and a comparison; this page deliberately does not use the selected company of ADR 0002 (a super admin narrows to one company with the page's own filter). The bootstrap account may open the Platform view only: it holds every capability and has no company to be selected. The Company view shows the KPIs and monthly charts, the summary table with the emails created in a month, the custom blocks and the ESP exports lists, and the API/ESP logs, to both admin roles; the users list is for the super admin only. The raw body of a log is never sent: a status and a truncated body are. A log without a user (written by the bootstrap account) is for the super admin. The forced refresh of the rollups is a write route of its own, a super admin's, and declares its capability.

**Active user.** An active user in a month is a user with at least one sign-in in that month, counted from a new journal of **sign-in events** (`_user`, `_company`, `createdAt`: ids only), written next to `updateSessionTracking` in the same `try/catch`, so that a failed write never breaks a login. `lastActivity` cannot serve: it is overwritten at every sign-in and at every validated request, so it only says when a user was last seen, and each user falls in a single month. The journal is its own collection, not `Log` (ESP calls) nor `SecurityEvents` (ADR 0008). It expires after 24 months (TTL), and it starts on the release day: the page says so, and the active-users chart shows "history starts on <date>". The bootstrap account is not tracked, as today.

**What a figure counts.** Emails, templates and custom blocks are counted as they exist, by creation month: one deleted by its owner leaves the figures. Mailings without a company are ignored, a read-only script gives their ratio before release; no migration. Months are Europe/Paris, one named constant shared by the live queries and the rollups. No query uses `$dateTrunc` (not available in the oldest MongoDB the project documents): `$year` and `$month` with the `timezone` option. Companies with the status `inactive` are hidden by default in the Platform view, a status filter shows them; a deactivated user has no sign-in after the deactivation, so is never counted active afterwards, and his earlier sign-ins stay in their month.

**Performance.** A hybrid strategy: the Company view is live, aggregating one company over at most 24 months on indexed fields (`$match` on the company first, then the date); the Platform view reads **rollups**, one small document per company, metric and month, since a cross-company scan of all the mailings is the risky query; every detailed list is paginated by the server (25 rows by default, keyset cursor), filtered by the database, and resolves authors and templates with one query per page. Every new query ships with its index, declared in the schema and checked with `explain`: no `COLLSCAN`. The budget is a target measured on seeded data (p95 below 800 ms for a Company view over 12 months, below 1.5 s for the Platform view, below 500 ms per page of a list, no response above about 200 KB), and is revisited if it proves too tight. The rollups are recomputed by an idempotent script (the last two months, upserts), run each night by the hosting platform's cron, since the app has no scheduler; a super admin can force a refresh, and the page shows when the rollups were computed. A backfill script builds the rollups of the past, for the emails and custom blocks only: not the active users (no journal before the release), nor the templates, a total of now that the nightly run stores on the month it ran. The chart code (chart.js 4, behind one component of ours registering only bars, lines and doughnuts) is loaded on this route only.

**MCP exposure: later.** An assistant could read these statistics, but in an epic of its own, once the two capabilities are in production and the page is stable; it will reuse the service, with the access asked again at every call (ADR 0012 and 0017). Nothing is written. It is not in this feature's scope.

Out of scope of the first version: the CSV export, a previous-period comparison, alerts and scheduled reports, per-user analytics, funnels, a date for the ESP exports (the stored export reference holds none), shared links. The standalone dashboard is retired once the page reaches parity; its retirement is planned in the last ticket and happens outside this repository.

## Considered Options

- **Reusing `lastActivity` for active users**: rejected, it is a last-seen date, so a user counts in a single month.
- **A sign-in event per request, not per sign-in**: rejected, the journal would grow with every request for a figure a sign-in gives.
- **Everything live**: rejected for the Platform view, a scan of every company's mailings per page load.
- **Everything pre-computed**: rejected, stale for a company that looks at its own month, and a counter in every module that creates or deletes something.
- **Append-only counters, so that "created" survives a deletion**: rejected for now, for the same cost; the label says what is counted.
- **Lazy rollups computed on the first read that finds them stale**: rejected, a read could start a heavy computation.
- **Reusing `group.manage` and `platform.manage`**: rejected, it ties statistics to administration and a later read-only role could not hold them without admin rights.
- **UTC months**: rejected, the emails of the first morning of a month would fall in the previous one for the people reading the page.
- **Embedding the standalone app, or porting its code**: rejected, no access control of the app, and a duplicated design.

## Consequences

- New indexes on `Template` (`_company`, `createdAt`), `PersonalizedBlocks` (`_group`, `createdAt`, `_template`), `Log` (`_user`, `createdAt`), and a partial index on `Mailing` (`_company`, `createdAt`, `_id`, `name`) holding only the emails with an ESP export (`espIds.0` exists), for the ESP exports list: a deployment step, built in the background on production, to describe in the pull request that ships each of them.
- New collections: the sign-in events and the rollups. The hosting platform needs one nightly job for the rollup script.
- Changing the roles matrix touches `tests/shared/access/roles.test.js` and the rights review; it will conflict with the other open changes of `roles.js`, so that ticket is rebased on them.
- The two capabilities give a super admin another way of looking at companies than the selected company; ADR 0002's selected company is unchanged for every other screen.
- A company with no sign-in before the release shows an empty active-users history until it has one.
