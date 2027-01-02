# Documentation Index

Complete guide to LePatron.email documentation for developers and AI agents.

## 📋 Quick Reference

| File                                                                                                      | Purpose                                                                     | Primary Audience         |
| --------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------- | ------------------------ |
| [AGENTS.md](../AGENTS.md)                                                                                 | Technical guidelines, conventions, code review criteria                     | AI agents, developers    |
| [AI-POLICIES.md](./AI_POLICIES.md)                                                                        | PR structure, quality standards, anti-patterns                              | AI agents                |
| [UX-GUIDELINES.md](./agents/ux-guidelines.md)                                                             | Design system, component reuse, Vuetify patterns                            | AI agents, UI developers |
| [CLAUDE.md](./CLAUDE.md)                                                                                  | Claude Code commands and quick reference                                    | Claude Code users        |
| [agents/rights-review.md](./agents/rights-review.md)                                                      | Reviewing a diff's impact on every role                                     | AI agents, reviewers     |
| [agents/smoke-and-captures.md](./agents/smoke-and-captures.md)                                            | Smoke on the PR branch, before/after captures in the PR                     | AI agents, reviewers     |
| [CONTRIBUTING.md](./CONTRIBUTING.md)                                                                      | How to contribute to the project                                            | Contributors             |
| [TEMPLATE_DEVELOPER_GUIDE.md](./TEMPLATE_DEVELOPER_GUIDE.md)                                              | Mosaico template development                                                | Template developers      |
| [README.md](./README.md)                                                                                  | Project overview and setup                                                  | Everyone                 |
| [adr/](./adr/)                                                                                            | Architecture Decision Records                                               | AI agents, developers    |
| [adr/0030](./adr/0030-the-activity-page-reads-live-scoped-by-capability-with-rollups-for-the-platform.md) | Activity page: live company view, rollups for the platform view, deployment | Developers, operators    |
| [emails/](./emails/README.md)                                                                             | Emails the platform sends: inventory, audit, refonte                        | Developers               |
| [design-system/06-emails.md](./design-system/06-emails.md)                                                | Design system rules for the notification emails                             | UI developers, designers |
| [node-upgrades.md](./node-upgrades.md)                                                                    | Node version: where it is set, past upgrades                                | Developers               |
| [package-manager.md](./package-manager.md)                                                                | Yarn 4: settings, install scripts, CI and Clever Cloud                      | Developers               |
| [user/editor-ai-actions/](./user/editor-ai-actions/README.md)                                             | Rephrasing a text with AI in the editor (FR, EN)                            | Users, support           |
| [recettes/rephrase-text.md](./recettes/rephrase-text.md)                                                  | Rephrasing a text: test cases on real answers, and the editor               | QA, release managers     |
| [user/mcp/](./user/mcp/README.md)                                                                         | Connecting an AI assistant to LePatron (FR, EN)                             | Users, support           |
| [recettes/mcp-clients.md](./recettes/mcp-clients.md)                                                      | MCP client matrix replayed on staging before a release                      | QA, release managers     |
| [user/skills-export/](./user/skills-export/README.md)                                                     | Moving skills and expertises between instances (FR, EN)                     | Super admins, support    |
| [recettes/skills-export.md](./recettes/skills-export.md)                                                  | Skills export and import, from one instance to another                      | QA, release managers     |
| [user/skills-follow/](./user/skills-follow/README.md)                                                     | A copy following production's skills and expertises (FR, EN)                | Super admins, support    |
| [recettes/skills-follow.md](./recettes/skills-follow.md)                                                  | A copy following production, end to end                                     | QA, release managers     |
| [user/skills-publication/](./user/skills-publication/README.md)                                           | Publishing what a feature uses, with a check (FR, EN)                       | Super admins, support    |
| [recettes/skills-publication.md](./recettes/skills-publication.md)                                        | Publication guard and bulk publication                                      | QA, release managers     |
| [recettes/retex-loop.md](./recettes/retex-loop.md)                                                        | Retex loop: reporting, convergence, publication, dismissal                  | QA, release managers     |
| [../.claude/skills/](../.claude/skills/)                                                                  | Agent skills, including the new feature workflow                            | AI agents                |

## 📚 Documentation Structure

### Root Level Documentation

#### For AI Agents

1. **[AGENTS.md](../AGENTS.md)** - Primary reference

   - Tech stack (Node.js, Vue.js, MongoDB)
   - Project structure
   - Naming conventions
   - Code patterns (routes, controllers, services)
   - Error handling with ERROR_CODES
   - Mongoose conventions
   - Logging rules
   - New feature workflow (grill → ADR → epic → tickets → ADR + tests PR)
   - Parallel work: checking GitHub for overlapping PRs and issues before starting
   - Code review guidelines (CRITICAL → LOW severity)

2. **[AI-POLICIES.md](./AI_POLICIES.md)** - Quality & process

   - PR structure (one feature per PR)
   - Testing organization
   - File size limits (300 lines max)
   - DRY principle and code duplication
   - Unused code detection
   - Pre-review checklists

3. **[UX-GUIDELINES.md](./agents/ux-guidelines.md)** - Design system

   - Vuetify component patterns
   - Icon usage (Material Design Icons)
   - Layout patterns (panels, badges, filters)
   - Color palette and typography
   - Accessibility requirements
   - Common UX anti-patterns from reviews

4. **[CLAUDE.md](./CLAUDE.md)** - Quick commands

   - `/review`, `/architecture-review`, `/security-review`
   - Available subagents (code-reviewer, architect, security-auditor, ux-reviewer)
   - Agent skills (`git-sync`, `grill-with-docs`, `to-prd`, `to-issues`, `tdd`, `grilling`, `domain-modeling`)
   - Linting commands (`yarn code:lint`, `yarn code:fix`)

5. **[adr/](./adr/)** - Architecture Decision Records
   - One file per decision that is hard to reverse, surprising, and a real trade-off
   - Written while grilling a new feature, shipped in its first PR

#### For Developers

1. **[README.md](./README.md)** - Getting started

   - Installation
   - Environment setup
   - Running the application
   - Deployment

2. **[CONTRIBUTING.md](./CONTRIBUTING.md)** - Contribution guide

   - Git workflow
   - Pull request process
   - Code style
   - Testing

3. **[TEMPLATE_DEVELOPER_GUIDE.md](./TEMPLATE_DEVELOPER_GUIDE.md)** - Mosaico templates

   - Template structure
   - Block creation
   - Styling
   - Testing templates

4. **[Block builder components](../packages/shared/block-builder/components/README.md)** - Email HTML of the block builder's elements
   - Vue + Tailwind components compiled at build time
   - Which files to edit, `yarn block-builder:compile`, what to commit
   - What the compiler refuses, and why

### Package-Level Documentation

#### /packages/documentation/

- **development.md** - Development setup and workflows
- **heroku-configuration.md** - Deployment configuration
- **mosaico.md** - Mosaico editor documentation
- **api/** - API documentation (generated)
- **tests/** - Testing documentation and checklists

#### /packages/documentation/tests/

- **README.md** - Testing strategy
- **{feature}-testing-checklist.md** - Manual QA checklists
- **integration/** - Integration test docs

### Design & Conception Plans

#### /docs/plans/

Pre-implementation design docs for larger features — audit findings, target model, phased increments. Written before code, updated as decisions are made.

- **[rbac-refonte.md](./plans/rbac-refonte.md)** - Add new roles (company_admin_tech, reviewer, writer). The non-logged-in commenting viewer (#1104), team management (#1100), audit log (#1102) and granular permissions (#1103) are split into separate issues; persisted super_admin is handled and shipped by Héloïse (ADR 0002, #1153) and takes precedence
- Other entries: editor-modals-modernization.md, quality-control-analysis.md, content-feed-rss.md, etc.

#### /docs/gallery-redesign/

Framing of the image gallery redesign (epic #843), in French. ADRs 0005 and 0006 and the code take precedence over it.

- **[README.md](./gallery-redesign/README.md)** - Product context, V1 scope, deferred decisions, where the code lives
- **[USER_STORIES.md](./gallery-redesign/USER_STORIES.md)** - The original stories, US-00 to US-12, annotated where the build differs
- **[MOSAICO_COMPAT.md](./gallery-redesign/MOSAICO_COMPAT.md)** - What Mosaico reads from the gallery routes, to keep compatible

#### Activity page (epic #1642)

The page of usage figures by company and by month (`/activity`). [ADR 0030](./adr/0030-the-activity-page-reads-live-scoped-by-capability-with-rollups-for-the-platform.md) and the Activity entries of [GLOSSARY.md](../GLOSSARY.md) describe it as built.

- **Code**: `packages/server/activity/` (routes, service, queries, rollups, CSV), `packages/shared/activity/period.js` (the period, shared by server and page), `packages/ui/routes/activity/` and `packages/ui/components/activity/`
- **Operations**: `scripts/activity-rollups.js` (nightly job, scheduled by `clevercloud/cron.json` and `cron.json`, see [DEPLOYMENT.md](./DEPLOYMENT.md)), `scripts/activity-rollups-backfill.js` (one-time backfill), `scripts/check-mailings-without-company.js` (read-only check before release), `scripts/seed-activity-demo.js` (demo data, local databases only)

### Hidden Configuration

#### /.claude/

- **agents/** - Subagents (code-reviewer, architect, security-auditor, ux-reviewer)
- **commands/** - `/review`, `/architecture-review`, `/security-review`, `/ux-review`
- **skills/** - Agent skills; [CREDITS.md](../.claude/skills/CREDITS.md) lists the ones adapted from mattpocock/skills

## 🎯 When to Use Each Document

### Starting a New Feature

1. Follow the "New Feature Workflow" in [AGENTS.md](../AGENTS.md): no code before the grilling
2. `/grill-with-docs` → ADR in [adr/](./adr/) and `GLOSSARY.md` updates
3. `/to-prd` → the `⛰ Epic` issue; `/to-issues` → its sub-issues
4. First PR: the ADR and the skipped acceptance tests (`/tdd`); then one PR per ticket
5. If UI work: read [UX_GUIDELINES.md](./UX_GUIDELINES.md)

### Before Code Review

1. Run `yarn code:lint` and `yarn code:fix`
2. Run `yarn test`
3. Check [AI-POLICIES.md](./AI_POLICIES.md) pre-review checklist
4. Use `/review` command in Claude Code

### Adding UI Components

1. Read [UX-GUIDELINES.md](./agents/ux-guidelines.md)
2. Search for existing components first
3. Use Vuetify components
4. Follow design system patterns
5. Use `/ux-review` (if available) or `ux-reviewer` subagent

### Code Review (as reviewer)

1. Reference [AGENTS.md](../AGENTS.md) Code Review Guidelines
2. Use severity levels: CRITICAL → HIGH → MEDIUM → LOW
3. Check [AI-POLICIES.md](./AI_POLICIES.md) for common anti-patterns
4. For UI changes: use [UX-GUIDELINES.md](./agents/ux-guidelines.md)

### Writing Tests

1. Unit tests: in `/tests/`, mirroring the source (see [tests/README.md](../tests/README.md))
2. Test-first: the `tdd` skill (seams, good tests, mocking at boundaries)
3. Testing docs: `/packages/documentation/tests/`

## 🔄 Documentation Workflow

### Updating Documentation

- Documentation changes should be in **separate PRs**
- Don't bundle docs with feature implementations
- Keep agent instruction files (AGENTS.md, etc.) in sync

### Adding New Guidelines

When encountering new patterns or issues:

1. Document the pattern in appropriate file:
   - Code patterns → [AGENTS.md](../AGENTS.md)
   - Process/quality → [AI-POLICIES.md](./AI_POLICIES.md)
   - UI/UX patterns → [UX-GUIDELINES.md](./agents/ux-guidelines.md)
2. Add examples (good ✅ and bad ❌)
3. Create separate PR for documentation update

### Document Hierarchy

```
CLAUDE.md (Quick reference)
    ↓
AGENTS.md (Technical guidelines)
    ↓
AI-POLICIES.md (Quality standards)
    ↓
UX-GUIDELINES.md (Design system)
    ↓
Package-specific docs
```

## 🛠️ Development Commands Quick Reference

```bash
# Setup
yarn                      # Install dependencies

# Development
yarn dev                  # Run all packages in dev mode
yarn editor:build         # Build editor only
yarn build:ui             # Build UI only

# Quality
yarn code:lint            # Check for linting errors
yarn code:fix             # Auto-fix errors and format code
yarn test                 # Run all tests

# Build
yarn build                # Production build (all packages)

# Claude Code Commands
/review                   # General code review
/architecture-review      # Architecture analysis
/security-review          # Security audit
```

## 📦 Subagent Usage

```bash
# In Claude Code
Task tool with subagent_type:

- code-reviewer          # Critical code review
- architect              # Architecture and design patterns
- security-auditor       # Security vulnerabilities
- ux-reviewer            # UX/UI design system compliance
```

## 🔍 Finding Information

### "How do I structure my backend code?"

→ [AGENTS.md](../AGENTS.md) - Package-Specific Guidelines → packages/server

### "What's the PR structure?"

→ [AI-POLICIES.md](./AI_POLICIES.md) - PR Structure and Separation of Concerns

### "How do I use Vuetify components?"

→ [UX-GUIDELINES.md](./agents/ux-guidelines.md) - Vuetify Components

### "What are the code review severity levels?"

→ [AGENTS.md](../AGENTS.md) - Code Review Guidelines

### "Where do I put tests?"

→ [packages/documentation/tests/README.md](./packages/documentation/tests/README.md)

### "How do I name my branch?"

→ [AGENTS.md](../AGENTS.md) - Branch Naming Convention

### "What's the commit message format?"

→ [AGENTS.md](../AGENTS.md) - Commit Messages (Karma format)

## 📝 Document Maintenance

These documents are living documents that evolve with the project:

- Update when new patterns emerge
- Add examples from real code reviews
- Remove outdated information
- Keep cross-references accurate

**Last Updated**: 2026-10-02
**Maintainers**: LePatron.email development team
