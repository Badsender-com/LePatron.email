'use strict';

// The sections of the Activity page (epic #1642, ADR 0030): the helpers they
// read their text and figures from, and what each section's source declares.
//
// The project has no @vue/test-utils (see mailings-search-table.test.js and
// two-factor.test.js): what a section shows comes from a pure helper, tested
// here on values, and the .vue files are read for the structure that must not
// be lost (design-system components, no raw colour, translated strings,
// loading, empty and error states).

const fs = require('fs');
const path = require('path');

const UI = path.join(__dirname, '../../../packages/ui');
const read = (file) => fs.readFileSync(path.join(UI, file), 'utf8');
const templateOf = (source) =>
  /<template>([\s\S]*)<\/template>/.exec(source)[1];

const SECTIONS = {
  page: 'routes/activity/index.vue',
  kpis: 'routes/activity/__partials/activity-kpis.vue',
  chart: 'routes/activity/__partials/activity-monthly-chart.vue',
  summary: 'routes/activity/__partials/activity-summary-table.vue',
  cursorList: 'routes/activity/__partials/activity-cursor-list.vue',
  emails: 'routes/activity/__partials/activity-emails-list.vue',
  blocks: 'routes/activity/__partials/activity-custom-blocks-list.vue',
  exports: 'routes/activity/__partials/activity-esp-exports-list.vue',
  logs: 'routes/activity/__partials/activity-logs-list.vue',
  platform: 'routes/activity/__partials/activity-platform-view.vue',
  platformFilters: 'routes/activity/__partials/activity-platform-filters.vue',
  platformComparison:
    'routes/activity/__partials/activity-platform-comparison.vue',
  platformUsers: 'routes/activity/__partials/activity-platform-users.vue',
};

// Turned on by #1646 (page, KPIs and one chart), #1647 (all KPIs and charts)
describe('the figures a section shows', () => {
  let helpers;

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  it('names a month in the language of the viewer', () => {
    expect(helpers.formatMonth('2026-03', 'fr')).toBe('mars 2026');
    expect(helpers.formatMonth('2026-03', 'en')).toBe('March 2026');
  });

  it('writes a number in the language of the viewer', () => {
    expect(helpers.formatCount(12345, 'en')).toBe('12,345');
    expect(helpers.formatCount(12345, 'fr').replace(/\s/g, ' ')).toBe('12 345');
  });

  it('adds up a metric over the period for a KPI', () => {
    const months = [
      { month: '2026-01', emails: 1 },
      { month: '2026-02', emails: 0 },
      { month: '2026-03', emails: 2 },
    ];
    expect(helpers.totalOf(months, 'emails')).toBe(3);
  });

  it('takes the active users of the last month, not their sum, for the KPI (#1647)', () => {
    // The same user active in three months is not three active users.
    const months = [
      { month: '2026-02', activeUsers: 4 },
      { month: '2026-03', activeUsers: 3 },
    ];
    expect(helpers.latestOf(months, 'activeUsers')).toBe(3);
  });

  it('tells that the sign-in history starts on a day, in the viewer language (#1647)', () => {
    const startsOn = new Date('2026-02-28T23:30:00Z');
    expect(helpers.historyNote(startsOn, 'en')).toMatch(/March 1, 2026/);
    expect(helpers.historyNote(startsOn, 'fr')).toMatch(/1 mars 2026/);
  });

  it('writes no history note when no sign-in was recorded yet (#1647)', () => {
    expect(helpers.historyNote(null, 'en')).toBeNull();
  });

  it('says exactly what the sign-in journal covers and where the figure comes from before it, in both languages', () => {
    const startsOn = new Date('2026-02-28T23:30:00Z');
    expect(helpers.historyNote(startsOn, 'en')).toBe(
      'Sign-ins are available from March 1, 2026 (they are kept for 24 months); before that, active users are counted from the emails, blocks and comments created.'
    );
    expect(helpers.historyNote(startsOn, 'fr')).toBe(
      'Les connexions sont disponibles à partir du 1 mars 2026 (elles sont conservées 24 mois) ; avant, les utilisateurs actifs sont comptés d’après les emails, blocs et commentaires créés.'
    );
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      expect(activity.noHistory).toMatch(/emails|comment/i);
      expect(activity.activeUsersHelp).toBeTruthy();
      expect(activity.noHistory).not.toMatch(/historique|history starts/i);
    });
  });

  it('explains what an active user is, in a tooltip of the active users card, in both views', () => {
    expect(read(SECTIONS.page)).toMatch(/:active-users-help=/);
    expect(read(SECTIONS.platform)).toMatch(/:active-users-help=/);
    const kpis = read(SECTIONS.kpis);
    expect(kpis).toMatch(/\[this\.activeUsersHelp, note\]/);
    expect(kpis).toMatch(/tip: card\.key === 'activeUsers'/);
    expect(templateOf(kpis)).toMatch(
      /<activity-info-tip[\s\S]*?:text="card\.tip"/
    );
  });

  it('describes a chart in words, for those who cannot see it', () => {
    const text = helpers.chartAlternative({
      metricLabel: 'Emails created',
      months: [
        { month: '2026-01', value: 1 },
        { month: '2026-02', value: 0 },
        { month: '2026-03', value: 2 },
      ],
      locale: 'en',
    });
    expect(text).toContain('Emails created');
    expect(text).toContain('January 2026: 1');
    expect(text).toContain('March 2026: 2');
  });

  it('shows the state of a section: loading, empty, error or loaded', () => {
    expect(helpers.sectionState({ loading: true })).toBe('loading');
    expect(helpers.sectionState({ error: new Error('x') })).toBe('error');
    expect(helpers.sectionState({ items: [] })).toBe('empty');
    expect(helpers.sectionState({ items: [{ id: 1 }] })).toBe('loaded');
  });

  it('names an ESP the way the profile form does, and keeps a type it does not know (#1649)', () => {
    expect(helpers.espTypeLabel('SENDINBLUE')).toBe('Brevo (ex-SendinBlue)');
    expect(helpers.espTypeLabel('ACTITO')).toBe('Actito');
    expect(helpers.espTypeLabel('DSC')).toBe('DSC');
    expect(helpers.espTypeLabel('ADOBE')).toBe('Adobe Campaign');
    expect(helpers.espTypeLabel('FUTURE')).toBe('FUTURE');
    expect(helpers.espTypeLabel(null)).toBe('–');
  });

  it('is empty, not failed, when every month of the period is zero', () => {
    const months = [{ month: '2026-03', emails: 0 }];
    expect(helpers.isEmptySeries(months, ['emails'])).toBe(true);
  });
});

// The sections that exist so far; the others join with their ticket.
const TRACER_SECTIONS = [
  'page',
  'kpis',
  'chart',
  'summary',
  'cursorList',
  'emails',
  'blocks',
  'exports',
];
const TRACER_FILES = [
  ...TRACER_SECTIONS.map((name) => SECTIONS[name]),
  SECTIONS.platform,
  SECTIONS.platformFilters,
  SECTIONS.platformComparison,
  SECTIONS.platformUsers,
  'components/activity/activity-chart.vue',
  'components/activity/activity-status-text.vue',
];

// Turned on by #1646
describe('every section of the page', () => {
  it.each(TRACER_FILES)(
    '%s exists and carries no raw colour (white-label CSS variables)',
    (file) => {
      const source = read(file);
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b(?![^<]*<\/script>)/);
    }
  );

  it('page: has no left sidebar and uses the module navigation entry', () => {
    const source = read(SECTIONS.page);
    expect(source).toMatch(/layout:\s*'(centered|default)'|layout:/);
    expect(source).not.toMatch(/bs-sidebar/);
    // The entry lives in the settings navigation, shown by capability; the
    // page itself belongs to the settings section, so it stays highlighted.
    expect(
      read('components/sidebar/context/bs-sidebar-settings-list.vue')
    ).toMatch(/activityNavigationEntry/);
    expect(source).toMatch(/sidebarModule:\s*'settings'/);
    // No separate icon in the bottom bar any more.
    expect(read('components/sidebar/bs-sidebar-system-zone.vue')).not.toMatch(
      /activity/i
    );
    expect(read('components/sidebar/sidebar-config.js')).not.toMatch(
      /activity/i
    );
  });

  it('page: opens on the access rule of its capability, not a role', () => {
    const source = read(SECTIONS.page);
    expect(source).toMatch(
      /acl:\s*\[?\s*(ACL_ACTIVITY_READ|acls\.ACL_ACTIVITY_READ)/
    );
    expect(source).not.toMatch(/role\s*===/);
  });

  it('page: loads the chart code on this route only, never in the main bundle', () => {
    const wrapper = read('components/activity/activity-chart.vue');
    expect(wrapper).toMatch(
      /import\(\s*\/\*[^*]*\*\/\s*'chart\.js|import\(\s*'chart\.js/
    );
    expect(wrapper).not.toMatch(/^import .* from 'chart\.js/m);
    // Only bars, lines and doughnuts are registered.
    expect(wrapper).toMatch(/BarController/);
    expect(wrapper).toMatch(/LineController/);
    expect(wrapper).toMatch(/DoughnutController/);
    expect(wrapper).not.toMatch(/chart\.js\/auto/);
  });

  it('every visible string goes through the translations', () => {
    TRACER_FILES.forEach((file) => {
      const template = templateOf(read(file));
      // No literal text between tags (an interpolation or an element is fine).
      const literal = template
        .replace(/<[^>]*>/g, '\n')
        .split('\n')
        .map((line) => line.trim())
        .filter((line) => line && !/^\{\{.*\}\}$/.test(line));
      expect(literal).toEqual([]);
    });
  });

  it('has the same activity keys in French and English, none empty', () => {
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    expect(Object.keys(fr.activity).sort()).toEqual(
      Object.keys(en.activity).sort()
    );
    Object.values({ ...fr.activity, ...en.activity }).forEach((text) =>
      expect(text).toBeTruthy()
    );
  });

  it('has the same keys in both locale files, activity and settings navigation', () => {
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const flatten = (object, prefix = '') =>
      Object.entries(object).flatMap(([key, value]) =>
        value && typeof value === 'object'
          ? flatten(value, `${prefix}${key}.`)
          : [`${prefix}${key}`]
      );
    ['activity', 'settingsNav'].forEach((namespace) => {
      expect(flatten(fr[namespace]).sort()).toEqual(
        flatten(en[namespace]).sort()
      );
    });
  });
});

// Turned on by #1646 (loading, empty and error states), #1647 (chart alternative)
describe('the states and accessibility of a section', () => {
  it('chart: shows a skeleton while loading, an empty state, and an error state with a retry', () => {
    const template = templateOf(read(SECTIONS.chart));
    expect(template).toMatch(/v-skeleton-loader|skeleton/);
    expect(template).toMatch(/activity\.empty/);
    expect(template).toMatch(/activity\.error/);
    expect(template).toMatch(/@click="(\$emit\('retry'\)|retry)"/);
  });

  it.each(['chart', 'platformComparison'])(
    '%s: the title and the hint head the section, outside the card, which holds the chart alone',
    (name) => {
      const template = templateOf(read(SECTIONS[name]));
      const header = template.indexOf('<header');
      const card = template.indexOf('<v-card');
      expect(template.trim()).toMatch(/^<!--[\s\S]*?-->\s*<section/);
      expect(header).toBeGreaterThan(-1);
      expect(card).toBeGreaterThan(template.indexOf('</header>'));
      expect(template.slice(card)).not.toMatch(/<h2|__hint/);
    }
  );

  it('chart: carries a text alternative and does not rely on colour alone', () => {
    const wrapper = read('components/activity/activity-chart.vue');
    expect(wrapper).toMatch(/role="img"/);
    expect(wrapper).toMatch(/:aria-label="alternative"|aria-label/);
    // A pattern or a data table, besides the colour (WCAG 1.4.1).
    expect(wrapper).toMatch(/pattern|<table|v-simple-table|dataTable/i);
  });

  it('page: draws one chart, the emails created, and filters custom blocks by template (#1647)', () => {
    const template = templateOf(read(SECTIONS.page));
    expect(template.match(/<activity-monthly-chart/g)).toHaveLength(1);
    expect(template).toMatch(/v-model="templateId"/);
    expect(read(SECTIONS.page)).toMatch(/params\.templateId/);
    // The history note sits with the active users KPI, which has no chart.
    expect(template).toMatch(/:active-users-note="activeUsersNote"/);
    expect(read(SECTIONS.kpis)).toMatch(/activeUsersNote/);
  });

  it('page: reuses the select of the email listing filters, with its label above the field (#1647)', () => {
    const template = templateOf(read(SECTIONS.page));
    // The template filter, and the period picker, which holds selects of its own.
    expect(template.match(/<bs-select/g)).toHaveLength(1);
    expect(template).toMatch(/<activity-period-picker/);
    expect(read('components/activity/activity-period-picker.vue')).toMatch(
      /<bs-select/
    );
    expect(template).not.toMatch(/<v-select/);
    expect(read(SECTIONS.page)).toMatch(/components\/form\/bs-select/);
  });

  it('empty state: says nothing was "created", which would be wrong for the active users (#1647)', () => {
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      expect(activity.empty).not.toMatch(/cr[ée]{1,2}|creat/i);
    });
  });

  it('page: the template filter hint says what it filters and what it does not (#1647)', () => {
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(en.activity.templateFilterHint).toMatch(/emails.*custom blocks/i);
    expect(en.activity.templateFilterHint).toMatch(/not affected/);
    expect(fr.activity.templateFilterHint).toMatch(/emails.*blocs/i);
    expect(fr.activity.templateFilterHint).toMatch(/pas concern/);
  });

  it('kpis: the templates are the ones available now, not created over the period (#1647)', () => {
    const source = read(SECTIONS.kpis);
    expect(source).toMatch(/templatesAvailable/);
    expect(source).not.toMatch(/templatesCreated/);
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      expect(activity).toHaveProperty('templatesAvailable');
      expect(activity).not.toHaveProperty('templatesCreated');
    });
  });

  it('kpis: shows active users, templates, emails and custom blocks, the first one not summed (#1647)', () => {
    const source = read(SECTIONS.kpis);
    ['activeUsers', 'templates', 'emails', 'customBlocks'].forEach((key) =>
      expect(source).toContain(`key: '${key}'`)
    );
    expect(source).toMatch(/figure: latestOf/);
  });

  it('chart: draws the Company view in the accent colour', () => {
    expect(read('components/activity/activity-chart.vue')).toMatch(
      /var\(--[a-z-]*accent|getComputedStyle/
    );
  });

  it('chart: draws the Platform view in the colour of the metric it compares, not a palette of its own (#1652)', () => {
    const source = read(SECTIONS.platformComparison);
    expect(source).toMatch(/color: METRICS\[this\.metric\]\.color/);
    expect(source).not.toMatch(/palette/i);
    expect(
      require('../../../packages/ui/helpers/activity.js')
    ).not.toHaveProperty('PLATFORM_PALETTE');
  });
});

// Turned on by #1648 (summary table and emails drill-down)
describe('the summary table and the emails of a month', () => {
  let helpers;

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  it('lists the months of the summary newest first, for the table', () => {
    const months = [
      { month: '2026-01', emails: 1 },
      { month: '2026-02', emails: 0 },
      { month: '2026-03', emails: 2 },
    ];
    expect(helpers.summaryRows(months).map((row) => row.month)).toEqual([
      '2026-03',
      '2026-02',
      '2026-01',
    ]);
  });

  it('writes the date of an email in Paris time, in the language of the viewer', () => {
    // 23:30 UTC on 28 February is 00:30 on 1 March in Paris.
    const instant = '2026-02-28T23:30:00.000Z';
    expect(helpers.formatDateTime(instant, 'fr')).toBe('01/03/2026 00:30');
    expect(helpers.formatDateTime(instant, 'en')).toBe('03/01/2026, 00:30');
  });

  it('writes no date for an email without one', () => {
    expect(helpers.formatDateTime(undefined, 'en')).toBe('–');
  });

  it('writes the location from the workspace down, and a dash when there is none', () => {
    expect(
      helpers.locationLabel({
        workspace: 'Marketing',
        folder: 'Spring',
        subfolder: 'Launch',
      })
    ).toBe('Marketing › Spring › Launch');
    expect(helpers.locationLabel({ workspace: 'Marketing' })).toBe('Marketing');
    expect(helpers.locationLabel({})).toBe('–');
    expect(helpers.locationLabel(undefined)).toBe('–');
  });

  it('summary: is a table of the design system, with every column of the summary', () => {
    const template = templateOf(read(SECTIONS.summary));
    expect(template).toMatch(/<bs-data-table/);
    ['emails', 'customBlocks', 'activeUsers'].forEach((key) =>
      expect(read(SECTIONS.summary)).toContain(`'${key}'`)
    );
  });

  it('summary: opens the emails of a month by a button, reachable with the keyboard, as well as by the row', () => {
    const template = templateOf(read(SECTIONS.summary));
    expect(template).toMatch(/<v-btn[^>]*@click\.stop="toggleMonth\(/);
    expect(template).toMatch(/@click:row="toggleMonth\(/);
  });

  it('emails: asks the server for its next page by cursor, never loads everything', () => {
    expect(templateOf(read(SECTIONS.emails))).toMatch(/<activity-cursor-list/);
    const source = read(SECTIONS.cursorList);
    expect(source).toMatch(/cursor/);
    expect(source).toMatch(/nextCursor/);
    expect(source).not.toMatch(/items-per-page="-1"/);
  });

  it('emails: opens for a month picked in the summary table', () => {
    const summary = templateOf(read(SECTIONS.summary));
    expect(summary).toMatch(/@click[^>]*(open|select|toggle)[A-Za-z]*\(/);
    expect(read(SECTIONS.emails)).toMatch(/props:[\s\S]*month/);
    // The emails open inside the row of their month, not in a block of their own.
    expect(templateOf(read(SECTIONS.summary))).toMatch(
      /#expanded-item[\s\S]*<activity-emails-list/
    );
    expect(templateOf(read(SECTIONS.page))).not.toMatch(
      /<activity-emails-list/
    );
  });

  it('emails: follows the template filter, so that its rows are the ones the table counts', () => {
    expect(read(SECTIONS.emails)).toMatch(/templateId/);
    expect(templateOf(read(SECTIONS.page))).toMatch(
      /:template-id="templateId"/
    );
  });

  it('emails: shows name, author, template, location and date, and a skeleton, an empty state and an error with a retry', () => {
    const source = read(SECTIONS.emails);
    ['name', 'author', 'template', 'location', 'createdAt'].forEach((key) =>
      expect(source).toContain(`value: '${key}'`)
    );
    expect(source).toMatch(/activity\.noEmails/);
    const list = read(SECTIONS.cursorList);
    expect(list).toMatch(/activity\.error/);
    expect(templateOf(list)).toMatch(/@click="(retry|load)"/);
  });

  it('emails: reads the first page again when the month, the company or the template changes', () => {
    const source = read(SECTIONS.emails);
    ['month', 'companyId', 'templateId'].forEach((prop) =>
      expect(source).toMatch(new RegExp(`${prop}`))
    );
    expect(templateOf(source)).toMatch(/:params="params"/);
    // The list starts again from its first page when its parameters change.
    expect(read(SECTIONS.cursorList)).toMatch(/(params|url):\s*'(reset|load)/);
  });
});

// Turned on by #1649 (blocks, exports)
describe('the lists of custom blocks and ESP exports', () => {
  it.each(['blocks', 'exports'])(
    '%s: pages through the shared list by cursor, never loads everything',
    (name) => {
      expect(templateOf(read(SECTIONS[name]))).toMatch(/<activity-cursor-list/);
      expect(read(SECTIONS[name])).not.toMatch(/items-per-page="-1"/);
    }
  );

  it('blocks: filters by template, the one of the page', () => {
    expect(read(SECTIONS.blocks)).toMatch(/templateId/);
    expect(templateOf(read(SECTIONS.page))).toMatch(
      /<activity-custom-blocks-list[^>]*:template-id="templateId"/
    );
  });

  it('blocks: the column of the free text of a block is called Description, as in the editor, and the field stays `category`', () => {
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    expect(fr.activity.blockDescription).toBe('Description');
    expect(en.activity.blockDescription).toBe('Description');
    expect(fr.activity).not.toHaveProperty('blockCategory');
    expect(en.activity).not.toHaveProperty('blockCategory');
    expect(read(SECTIONS.blocks)).toMatch(
      /\$t\('activity\.blockDescription'\), value: 'category'/
    );
  });

  it('blocks: shows name, category, template, author and date', () => {
    const source = read(SECTIONS.blocks);
    ['name', 'category', 'template', 'author', 'createdAt'].forEach((key) =>
      expect(source).toContain(`value: '${key}'`)
    );
  });

  it('exports: shows the creation date, the export date, author, connector, email, template and campaign, in that order', () => {
    const source = read(SECTIONS.exports);
    const columns = [...source.matchAll(/value: '(\w+)'/g)].map(
      ([, key]) => key
    );
    expect(columns).toEqual([
      'createdAt',
      'exportedAt',
      'author',
      'connector',
      'email',
      'template',
      'campaign',
    ]);
  });

  it('exports: shows the creation of the email and the stored date of the export, a dash for an older one', () => {
    const source = read(SECTIONS.exports);
    expect(source).toMatch(/value: 'exportedAt'/);
    expect(templateOf(source)).toMatch(/#item\.exportedAt/);
    expect(templateOf(source)).toMatch(/exportDateOf\(item\) \|\| '–'/);
    expect(source).not.toMatch(/sentAt|createdMonth/);
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(en.activity.espCreatedAt).toMatch(/created/i);
    expect(fr.activity.espCreatedAt).toMatch(/créé/i);
    expect(en.activity.espExportedAt).toMatch(/exported/i);
    expect(fr.activity.espExportedAt).toMatch(/exporté/i);
    // The hint says why an older export has no date.
    expect(en.activity.exportsHint).toMatch(/older export shows a dash/i);
    expect(fr.activity.exportsHint).toMatch(/plus ancien affiche un tiret/i);
    // The month column is gone, and its text with it.
    expect(en.activity).not.toHaveProperty('espCreatedMonth');
    expect(fr.activity).not.toHaveProperty('espCreatedMonth');
  });

  it('exports: opens the email in the builder from its name', () => {
    const template = templateOf(read(SECTIONS.exports));
    expect(template).toMatch(
      /<activity-email-link[^>]*:id="item\.mailingId"[^>]*:name="item\.email"/
    );
  });

  it('exports: writes Unknown, in both languages, for a connector it cannot name', () => {
    const source = read(SECTIONS.exports);
    expect(source).toMatch(/activity\.espUnknown/);
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(en.activity.espUnknown).toBe('Unknown');
    expect(fr.activity.espUnknown).toBe('Inconnu');
  });

  it('exports: the connector is a neutral badge that always carries its name, with the profile under it', () => {
    const template = templateOf(read(SECTIONS.exports));
    const chip = /<v-chip[^>]*>/.exec(template)[0];
    // No colour of its own: the design system's neutral, and the name written.
    expect(chip).not.toMatch(/color=/);
    expect(template).toMatch(/typeOf\(item\.espType\)|espUnknown/);
    expect(template).toMatch(/item\.profile/);
  });

  it('exports: shows the campaign in a monospace face, shortened with the whole text in an accessible tooltip', () => {
    const source = read(SECTIONS.exports);
    expect(source).toMatch(/monospace/);
    expect(source).toMatch(/text-overflow:\s*ellipsis/);
    expect(templateOf(source)).toMatch(/<v-tooltip[^>]*open-on-focus/);
    expect(templateOf(source)).toMatch(/item\.campaign/);
  });

  it('exports: ignores the template filter, which narrows emails and blocks only by creation', () => {
    expect(templateOf(read(SECTIONS.page))).not.toMatch(
      /<activity-esp-exports-list[^>]*template/
    );
  });

  it('both lists have an empty state with neutral wording, in both languages', () => {
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    ['noBlocks', 'noExports'].forEach((key) => {
      expect(fr.activity[key]).toBeTruthy();
      expect(en.activity[key]).toBeTruthy();
    });
    expect(read(SECTIONS.blocks)).toMatch(/activity\.noBlocks/);
    expect(read(SECTIONS.exports)).toMatch(/activity\.noExports/);
  });
});

// Turned on by #1650 (logs)
describe('the list of logs', () => {
  it('asks the server for its next page by cursor, never loads everything', () => {
    const source = read(SECTIONS.logs);
    expect(source).toMatch(/activity-cursor-list/);
    expect(read(SECTIONS.cursorList)).toMatch(/nextCursor/);
    expect(source).not.toMatch(/items-per-page="-1"/);
  });

  it('shows a status and a truncated body, never a raw response', () => {
    const source = read(SECTIONS.logs);
    expect(source).toMatch(/status/);
    expect(source).not.toMatch(/\.response\b/);
    expect(source).not.toMatch(/\.query\b/);
  });

  it('shows the status as a chip of the design system, with its meaning in words', () => {
    const source = templateOf(read(SECTIONS.logs));
    expect(source).toMatch(/<v-chip/);
    expect(read(SECTIONS.logs)).toMatch(/activity\.logStatus/);
  });

  it('is on the page, after the ESP exports, for the company asked', () => {
    const page = read(SECTIONS.page);
    expect(page).toMatch(/ActivityLogsList/);
    expect(templateOf(page)).toMatch(
      /<activity-logs-list[^>]*:company-id="companyId \|\| ''"/
    );
    expect(templateOf(page)).not.toMatch(/<activity-logs-list[^>]*template/);
  });

  it('offers no filter on the logs without a user: they belong to no company', () => {
    const source = read(SECTIONS.logs);
    expect(source).not.toMatch(/withoutUser|ACTIVITY_READ_PLATFORM/);
  });

  it('has a neutral empty state and its strings in both languages', () => {
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    [
      'logsTitle',
      'logsHint',
      'logDate',
      'logStatus',
      'logBody',
      'noLogs',
      'logStatusOk',
      'logStatusClientError',
      'logStatusServerError',
    ].forEach((key) => {
      expect(fr.activity[key]).toBeTruthy();
      expect(en.activity[key]).toBeTruthy();
    });
    expect(read(SECTIONS.logs)).toMatch(/activity\.noLogs/);
    // An empty list is good news: no alarm in the words.
    expect(en.activity.noLogs).not.toMatch(/fail|problem/i);
    expect(en.activity.noLogs).toMatch(/call error/i);
    expect(fr.activity.noLogs).toMatch(/erreur d’appel/i);
  });

  it('says the body is truncated and hides secrets, so nobody expects the raw response', () => {
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(en.activity.logsHint).toMatch(/truncated, secrets hidden/i);
    expect(fr.activity.logsHint).toMatch(/tronquée, secrets masqués/i);
  });
});

describe('the status of a log', () => {
  let logStatusOf;

  beforeAll(() => {
    ({ logStatusOf } = require('../../../packages/ui/helpers/activity.js'));
  });

  it.each([
    [200, 'success', 'logStatusOk'],
    [204, 'success', 'logStatusOk'],
    [401, 'warning', 'logStatusClientError'],
    [404, 'warning', 'logStatusClientError'],
    [500, 'error', 'logStatusServerError'],
    [502, 'error', 'logStatusServerError'],
  ])('reads %i as %s', (status, color, key) => {
    expect(logStatusOf(status)).toEqual({ color, key });
  });

  it.each([undefined, null, 0, 'x', 302])(
    'reads %p as an unknown status, shown plain',
    (status) => {
      expect(logStatusOf(status).color).toBe('grey');
    }
  );
});

// The metrics read the same everywhere: the same icon and accent colour on
// the KPI, on the chart and on the title of the list of that metric.
describe('the icon and colour of a metric', () => {
  let helpers;

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  const KEYS = [
    'activeUsers',
    'templates',
    'emails',
    'customBlocks',
    'espExports',
    'apiLogs',
  ];

  it('gives every metric its own Material Design icon', () => {
    const icons = KEYS.map((key) => helpers.METRICS[key].icon);
    icons.forEach((icon) => expect(icon).toMatch(/^mdi-[a-z0-9-]+$/));
    expect(new Set(icons).size).toBe(KEYS.length);
  });

  // The colours the app is given, from the helper that writes them to the page
  // (an independent source for the expected values).
  const brand = () => {
    const found = {};
    require('../../../packages/server/helpers/brand-colors.js')
      .asCssCustomProperties()
      .forEach((line) => {
        const [, name, value] =
          /^(--v-[\w-]+): (#[0-9a-f]{6})$/i.exec(line) || [];
        if (name) found[name] = value;
      });
    return found;
  };
  const FOUR = ['emails', 'customBlocks', 'activeUsers', 'templates'];
  const BASE_TOKEN = /^var\(--v-(primary|secondary|accent)-base\)$/;

  const LIGHTENED_BRAND = /^var\(--metric-custom-blocks\)$/;

  it('takes the colour of every metric from a brand variable, never a shade, a hex or a functional colour', () => {
    Object.keys(helpers.METRICS).forEach((key) => {
      const { color } = helpers.METRICS[key];
      if (key === 'apiLogs') return expect(color).toBe('var(--gray-800)');
      expect(color).toMatch(
        key === 'customBlocks' ? LIGHTENED_BRAND : BASE_TOKEN
      );
      expect(color).not.toMatch(/darken|lighten|#|success|error|info|warning/);
    });
  });

  it('draws the custom blocks in a lightened brand colour, the other three in a base token', () => {
    expect(helpers.METRICS.customBlocks.color).toMatch(LIGHTENED_BRAND);
    ['emails', 'activeUsers', 'templates'].forEach((key) =>
      expect(helpers.METRICS[key].color).toMatch(BASE_TOKEN)
    );
  });

  // The share of the brand colour in the lightened token, read from the
  // stylesheet that defines it.
  const TOKENS = fs.readFileSync(
    path.join(
      __dirname,
      '../../../packages/ui/assets/global-styles/design-tokens.scss'
    ),
    'utf8'
  );
  const TOKEN_SHARE =
    Number(
      /--metric-custom-blocks: color-mix\(\s*in srgb,\s*var\(--v-primary-base\)\s*(\d+)%,\s*white\s*\)/.exec(
        TOKENS
      )[1]
    ) / 100;

  // What the page renders: the brand variable, mixed with white when asked.
  const rendered = (color) => {
    const lightened = color === 'var(--metric-custom-blocks)';
    const [, name] = /var\((--[\w-]+)\)/.exec(
      lightened ? 'var(--v-primary-base)' : color
    );
    const hex = brand()[name];
    const part = lightened ? TOKEN_SHARE : 1;
    return [1, 3, 5]
      .map((at) => parseInt(hex.slice(at, at + 2), 16))
      .map((c) => Math.round(c * part + 255 * (1 - part)));
  };

  it('gives the four metrics four colours that differ once rendered, none of them functional', () => {
    const colors = FOUR.map((key) => helpers.METRICS[key].color);
    expect(new Set(colors).size).toBe(4);
    const values = colors.map((color) => rendered(color).join(','));
    expect(new Set(values).size).toBe(4);
    // Apart by at least 60 in RGB distance, which the slate and the navy meet.
    colors.forEach((a, i) =>
      colors.slice(i + 1).forEach((b) => {
        const [x, y] = [rendered(a), rendered(b)];
        expect(Math.hypot(...x.map((c, k) => c - y[k]))).toBeGreaterThan(60);
      })
    );
  });

  it('keeps the primary for the blocks where the browser does not know color-mix()', () => {
    expect(TOKENS).toMatch(/--metric-custom-blocks: var\(--v-primary-base\);/);
    expect(TOKENS).toMatch(
      /@supports \(color: color-mix\(in srgb, red 50%, white\)\)/
    );
  });

  it('mixes the lightened brand colour of the blocks in the chart, from the brand variable', () => {
    const chart = read('components/activity/activity-chart.vue');
    expect(chart).toMatch(/color-mix\\\(\\s\*in srgb/);
    expect(chart).toMatch(/255 \* \(1 - share\)/);
  });

  it('keeps the emails on the accent of the app and the ESP exports on the emails', () => {
    expect(helpers.METRICS.emails.color).toBe('var(--v-accent-base)');
    expect(helpers.METRICS.espExports.color).toBe(helpers.METRICS.emails.color);
  });

  it('keeps the figure and the glyph in the ink of the page: the colour is never alone', () => {
    const icon = read('components/activity/activity-metric-icon.vue');
    expect(icon).toMatch(/color: var\(--gray-900\) !important/);
    expect(read(SECTIONS.kpis)).toMatch(/color: var\(--gray-900\)/);
    expect(read('components/activity/activity-chart.vue')).toMatch(/<table/);
  });

  it('hands the chart of a metric the colour of its KPI, wherever it is drawn', () => {
    expect(read(SECTIONS.page)).toMatch(/color: METRICS\.emails\.color/);
    expect(read(SECTIONS.kpis)).toMatch(
      /borderTopColor: METRICS\[card\.key\]\.color/
    );
    expect(read('components/activity/activity-metric-icon.vue')).toMatch(
      /'--metric-color': this\.spec\.color/
    );
    // The chart reads a theme variable from the page, so it follows the brand.
    expect(read('components/activity/activity-chart.vue')).toMatch(
      /var\\\(\(--\[\\w-\]\+\)\\\)/
    );
  });

  it('names no colour of a metric in a component', () => {
    [
      'page',
      'kpis',
      'chart',
      'platform',
      'summary',
      'blocks',
      'emails',
    ].forEach((name) => {
      expect(templateOf(read(SECTIONS[name]))).not.toMatch(
        /color="(accent|info|secondary)"/
      );
    });
    ['platform', 'platformFilters', 'platformComparison'].forEach((name) =>
      expect(read(SECTIONS[name])).not.toMatch(/#[0-9a-f]{6}/i)
    );
  });

  it('kpis, chart and lists take their icon and colour from the same place', () => {
    const kpis = read(SECTIONS.kpis);
    expect(kpis).toMatch(/METRICS/);
    expect(kpis).not.toMatch(
      /color: '(primary|secondary|accent|info|success|warning)'/
    );
    expect(read(SECTIONS.page)).toMatch(/METRICS/);
    expect(templateOf(read(SECTIONS.page))).toMatch(/metric="emails"/);
    expect(templateOf(read(SECTIONS.blocks))).toMatch(/metric="customBlocks"/);
    expect(templateOf(read(SECTIONS.emails))).toMatch(/metric="emails"/);
    expect(templateOf(read(SECTIONS.exports))).toMatch(/metric="espExports"/);
    expect(templateOf(read(SECTIONS.logs))).toMatch(/metric="apiLogs"/);
  });

  it('the icon is decorative: hidden from assistive technology, the label stays the name', () => {
    const icon = read('components/activity/activity-metric-icon.vue');
    expect(icon).toMatch(/aria-hidden="true"/);
    expect(icon).not.toMatch(/#[0-9a-fA-F]{3,8}\b|rgba?\(/);
  });
});

describe('picking a month, on the chart or in the table', () => {
  let helpers;

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  const months = [
    { month: '2026-01', emails: 3 },
    { month: '2026-02', emails: 0 },
    { month: '2026-03', emails: 2 },
  ];

  it('picks a month with emails', () => {
    expect(helpers.toggleMonth('', '2026-03', months)).toBe('2026-03');
    expect(helpers.toggleMonth('2026-01', '2026-03', months)).toBe('2026-03');
  });

  it('picking the month again puts it away', () => {
    expect(helpers.toggleMonth('2026-03', '2026-03', months)).toBe('');
  });

  it('a month with no email, or outside the period, opens nothing and keeps the pick', () => {
    expect(helpers.toggleMonth('2026-01', '2026-02', months)).toBe('2026-01');
    expect(helpers.toggleMonth('', '2025-12', months)).toBe('');
  });

  it('finds the bar of the picked month, none when no month is picked', () => {
    expect(helpers.selectedIndexOf(months, '2026-03')).toBe(2);
    expect(helpers.selectedIndexOf(months, '')).toBe(-1);
    expect(helpers.selectedIndexOf(months, '2025-12')).toBe(-1);
  });

  it('finds the month of a clicked bar', () => {
    expect(helpers.monthAt(months, 0)).toBe('2026-01');
    expect(helpers.monthAt(months, 7)).toBe('');
    expect(helpers.monthAt(months, -1)).toBe('');
  });

  it('chart: a click on a bar is passed up by the one wrapper, which marks the picked bar', () => {
    const wrapper = read('components/activity/activity-chart.vue');
    expect(wrapper).toMatch(/onClick/);
    expect(wrapper).toMatch(/\$emit\('select'/);
    expect(wrapper).toMatch(/selectedIndex/);
    expect(read(SECTIONS.chart)).toMatch(/selectedIndex/);
    expect(read(SECTIONS.chart)).toMatch(/@select="/);
    // Still one chart code path, loaded with the route only.
    expect(read(SECTIONS.chart)).not.toMatch(/chart\.js/);
  });

  it('page: the chart and the table share one picked month, and the list follows it', () => {
    const template = templateOf(read(SECTIONS.page));
    expect(template).toMatch(
      /<activity-monthly-chart[\s\S]*?:selected-month="selectedMonth"/
    );
    expect(template).toMatch(
      /<activity-summary-table[\s\S]*?:selected-month="selectedMonth"/
    );
    expect(templateOf(read(SECTIONS.summary))).toMatch(
      /<activity-emails-list[\s\S]*?:template-id="templateId"/
    );
    expect(template).toMatch(
      /<activity-summary-table[\s\S]*?:template-id="templateId"/
    );
    expect(read(SECTIONS.page)).toMatch(/toggleMonth/);
  });

  it('page: scrolls to the list smoothly, unless the viewer asks for less motion', () => {
    const page = read(SECTIONS.page);
    expect(page).toMatch(/prefers-reduced-motion/);
    expect(page).toMatch(/behavior:/);
  });

  it('summary: the month button says whether its list is open, and the row is highlighted', () => {
    const template = templateOf(read(SECTIONS.summary));
    expect(template).toMatch(/:aria-controls=/);
    expect(template).toMatch(/:aria-expanded=/);
    expect(read(SECTIONS.summary)).toMatch(/v-data-table__selected/);
  });
});

// The months are one listing: a month opens in place, its emails under it.
describe('the emails nested in the month rows', () => {
  const summary = () => read(SECTIONS.summary);

  it('opens one month at a time, in the row, with the table expansion of the design system', () => {
    expect(summary()).toMatch(/single-expand/);
    expect(summary()).toMatch(/:expanded=/);
    expect(templateOf(summary())).toMatch(/#expanded-item="/);
    expect(templateOf(summary())).toMatch(/<activity-emails-list/);
  });

  it('the toggle of a row is a button that names the region it opens', () => {
    const template = templateOf(summary());
    expect(template).toMatch(/:aria-expanded=/);
    expect(template).toMatch(/:aria-controls=/);
    expect(template).toMatch(/id="[^"]*"|:id="[^"]*"/);
    // The region is labelled with the month, by the list itself.
    expect(read(SECTIONS.emails)).toMatch(/emailsTitle/);
  });

  it('a month the template filter emptied can still be closed', () => {
    expect(summary()).toMatch(/item\.month === (this\.)?selectedMonth/);
  });

  it('has no separate emails block, no close button, no dead strings', () => {
    expect(templateOf(read(SECTIONS.page))).not.toMatch(/activity-emails-list/);
    expect(read(SECTIONS.page)).not.toMatch(
      /closeEmails|activity-emails-title/
    );
    expect(read(SECTIONS.emails)).not.toMatch(/emailsClose|\$emit\('close'\)/);
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      expect(activity).not.toHaveProperty('emailsClose');
      expect(activity).not.toHaveProperty('emailsHint');
    });
  });

  it('the hint of the table says what the nested lists hold', () => {
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    expect(en.activity.summaryHint).toMatch(/Paris/);
    expect(en.activity.summaryHint).toMatch(/newest first/i);
  });

  it('page: the chart picks the row, which is brought into view', () => {
    expect(read(SECTIONS.page)).toMatch(/activity-month-/);
    expect(read(SECTIONS.page)).toMatch(/prefers-reduced-motion/);
  });
});

describe('the emails of a month read as a continuation of the table', () => {
  const summary = () => read(SECTIONS.summary);

  it('has no second frame: no card, rail, outline or radius around the nested rows', () => {
    const source = summary();
    expect(source).not.toMatch(/border-left:\s*3px/);
    expect(source).toMatch(/td\.activity-summary__nested/);
    expect(source).toMatch(/padding:\s*0\s*!important/);
    const list = read(SECTIONS.cursorList);
    expect(list).toMatch(/activity-list--nested[\s\S]*border:\s*0/);
    expect(list).toMatch(/border-radius:\s*0/);
  });

  it('keeps the pager as a slim footer row of the open month', () => {
    expect(read(SECTIONS.cursorList)).toMatch(
      /activity-list--nested[\s\S]*&__pager/
    );
  });

  it('closes the detail of a month with a line stronger than the row dividers, and no shadow', () => {
    expect(summary()).toMatch(
      /td\.activity-summary__nested\s*\{[^}]*border-bottom:\s*1px solid var\(--gray-400\)/
    );
  });

  it('marks the open month quietly: a light row tint, a focus outline instead of a grey fill', () => {
    expect(summary()).toMatch(/v-data-table__selected/);
    expect(summary()).toMatch(
      /outline:\s*2px solid var\(--v-accent-base\);\s*outline-offset:\s*1px/
    );
  });
});

describe('the months table looks like the other tables of the app', () => {
  const summary = () => read(SECTIONS.summary);
  const list = () => read(SECTIONS.cursorList);

  it('takes the header, row height, hover and selected tint of the data table, and adds none of its own', () => {
    expect(summary()).not.toMatch(/accent-tint|surface-muted/);
    expect(summary()).not.toMatch(/tbody tr\.v-data-table__selected/);
    // The nested header is the data table header, not a lighter one.
    expect(list()).not.toMatch(/thead th/);
  });

  it('shows no shadow and no grey slab around the open month', () => {
    expect(summary()).toMatch(/box-shadow:\s*none\s*!important/);
    expect(summary()).toMatch(
      /tr\.v-data-table__expanded__content[\s\S]*background:\s*transparent\s*!important/
    );
  });

  it('right-aligns the figures, header and cells alike, in tabular digits', () => {
    expect(summary()).toMatch(/align:\s*'right'/);
    expect(summary()).toMatch(/tabular-nums/);
    expect(summary()).toMatch(/text-align:\s*right/);
  });

  it('shows the month toggle as a plain text button, with a quiet focus', () => {
    const template = templateOf(summary());
    const toggle = /<v-btn[^>]*class="activity-summary__month"[^>]*>/.exec(
      template
    )[0];
    expect(toggle).not.toMatch(/color=/);
    expect(summary()).toMatch(/:focus::before/);
  });
});

describe('the key figures come first', () => {
  const keys = () =>
    [...read(SECTIONS.kpis).matchAll(/key: '(\w+)'/g)].map((m) => m[1]);

  it('puts the emails and custom blocks ahead of the active users and templates, in the DOM too', () => {
    expect(keys()).toEqual([
      'emails',
      'customBlocks',
      'activeUsers',
      'templates',
    ]);
    // One loop over the cards: the DOM order is the order of the list, and
    // the grid places the two secondary cards one above the other.
    expect(
      templateOf(read(SECTIONS.kpis)).match(/v-for="card in cards"/g)
    ).toHaveLength(1);
  });

  it('keeps the key figures and the stack of secondary figures on one row of four equal columns, two by two on a tablet, one on a phone', () => {
    const source = read(SECTIONS.kpis);
    expect(source).toMatch(
      /grid-template-columns:\s*repeat\(4,\s*minmax\(0, 1fr\)\)/
    );
    expect(source).not.toMatch(/grid-row:|[^-]height:\s*\d/);
  });

  it('emphasises the first two and keeps the others as secondary figures', () => {
    const source = read(SECTIONS.kpis);
    expect(source).toMatch(/primary: true/);
    expect(source).toMatch(/activity-kpi--primary/);
    // The same size for the four: no size follows the flag.
    expect(source).not.toMatch(/:size="card\.primary/);
  });

  it('keeps the history note on the active users card, in its tooltip, with no line under the cards', () => {
    const source = read(SECTIONS.kpis);
    expect(source).toMatch(/activeUsersNote/);
    expect(templateOf(source)).not.toMatch(/activity-kpis__note|kpis-note/);
    // The tooltip's text is in the page too, tied to its icon.
    const tip = read('components/activity/activity-info-tip.vue');
    expect(tip).toMatch(/:aria-describedby="describedId"/);
    expect(tip).toMatch(/<v-tooltip bottom open-on-focus/);
  });
});

// Turned on by #1652 (the users list)
describe('the Platform view users list', () => {
  it('platform: hides the users list from everyone but a super admin (#1652)', () => {
    expect(read(SECTIONS.platform)).toMatch(/ACTIVITY_READ_PLATFORM/);
  });
});

// Turned on by #1652 (Platform view)
describe('the Platform view', () => {
  it('shows when the rollups were computed and offers a refresh', () => {
    const source = read(SECTIONS.platform);
    expect(source).toMatch(/computedAt/);
    expect(source).toMatch(/activityPlatformRollupsRefresh\(\)/);
    expect(
      require('../../../packages/ui/helpers/api-routes.js').activityPlatformRollupsRefresh()
    ).toBe('/activity/platform/rollups/refresh');
  });

  it('opens the Company view by a click on a row, or by the link of its name, with no button at the end of the row', () => {
    const source = read(SECTIONS.platform);
    const template = templateOf(source);
    expect(template).toMatch(/clickable[\s\S]*?@click:row="openCompany"/);
    // The name is a real link, reachable with Tab and opened with Enter, with
    // a tooltip on hover and on focus.
    expect(template).toMatch(
      /<v-tooltip bottom open-on-focus>[\s\S]*?<nuxt-link\s+:to="companyViewRoute\(item\)"/
    );
    expect(template).toMatch(/activity\.openCompanyDetail'/);
    expect(template).not.toMatch(/#item\.actions/);
    expect(source).not.toMatch(/value: 'actions'/);
    // The hint of the section says what a click does.
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(en.activity.companiesHint).toMatch(/^Click a company/);
    expect(fr.activity.companiesHint).toMatch(/^Cliquez sur une entreprise/);
  });

  it('hides the inactive companies until the status filter asks for them', () => {
    const source = read(SECTIONS.platform);
    expect(source).toMatch(
      /filters: platformFiltersFromQuery\(this\.\$route\.query\)/
    );
    expect(
      require('../../../packages/ui/helpers/activity-query.js').platformFiltersFromQuery(
        {}
      ).statuses
    ).toEqual(['active']);
    expect(
      require('../../../packages/ui/helpers/activity.js')
        .DEFAULT_PLATFORM_STATUSES
    ).toEqual(['active']);
  });
});

describe('the name of an email opens it in the builder', () => {
  const link = () => read('components/activity/activity-email-link.vue');

  it('is a real link to /editor/<id>, a full page load like the email listing', () => {
    expect(link()).toMatch(/<a v-if="href" :href="href"/);
    expect(link()).toMatch(/`\/editor\/\$\{encodeURIComponent\(this\.id\)\}`/);
    expect(link()).not.toMatch(/nuxt-link|router-link/);
  });

  it('is plain text when the email has no id, instead of a broken link', () => {
    expect(link()).toMatch(/<span v-else/);
    expect(link()).toMatch(/this\.id \? /);
  });

  it('does not fold the month it sits in when clicked', () => {
    expect(link()).toMatch(/<a [^>]*@click\.stop/);
  });

  it('stays bold, underlines on hover and shows the accent outline of the app on focus', () => {
    expect(link()).toMatch(/font-weight:\s*500/);
    expect(link()).toMatch(/text-decoration:\s*underline/);
    expect(link()).toMatch(
      /&:focus-visible\s*\{\s*outline:\s*2px solid var\(--v-accent-base\);\s*outline-offset:\s*1px/
    );
  });

  it('is used by the emails of a month (also nested in the months table) and by the ESP exports', () => {
    expect(read(SECTIONS.emails)).toMatch(
      /<activity-email-link :id="item\.id" :name="item\.name"/
    );
    expect(read(SECTIONS.exports)).toMatch(
      /<activity-email-link :id="item\.mailingId" :name="item\.email"/
    );
  });
});

describe('the comparison of the Platform view (#1652)', () => {
  let helpers;

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  const companies = [
    { name: 'Bravo', emails: 5, templates: 0 },
    { name: 'Alpha', emails: 5, templates: 2 },
    { name: 'Charlie', emails: 12, templates: 0 },
    { name: 'Delta', emails: 0, templates: 9 },
  ];

  it('ranks the companies on the metric, the highest first, ties by name', () => {
    expect(
      helpers.comparisonRows(companies, 'emails').map((row) => row.name)
    ).toEqual(['Charlie', 'Alpha', 'Bravo']);
  });

  it('leaves out a company with nothing on the metric: a bar of zero compares nothing', () => {
    expect(
      helpers.comparisonRows(companies, 'templates').map((row) => row.name)
    ).toEqual(['Delta', 'Alpha']);
  });

  it('keeps the ten first', () => {
    const many = Array.from({ length: 30 }, (_, i) => ({
      name: `C${i}`,
      emails: i + 1,
    }));
    expect(helpers.comparisonRows(many, 'emails')).toHaveLength(10);
  });

  it('hands the totals to the KPI cards as a one-row summary', () => {
    const totals = { emails: 7, customBlocks: 3, activeUsers: 4, templates: 9 };
    const months = helpers.totalsAsMonths(totals);
    expect(helpers.totalOf(months, 'emails')).toBe(7);
    expect(helpers.latestOf(months, 'activeUsers')).toBe(4);
    expect(helpers.totalsAsMonths(null)).toEqual([]);
  });

  it('has every string of the view in both languages', () => {
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      [
        'computedAt',
        'refresh',
        'comparisonTitle',
        'allStatuses',
        'usersTitle',
        'userDeactivated',
      ].forEach((key) => expect(activity).toHaveProperty(key));
    });
  });
});

describe('the filters of the Platform view (#1652)', () => {
  let helpers;

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  const {
    ALL_COMPANIES: ALL,
  } = require('../../../packages/ui/helpers/activity.js');

  it('offers the statuses a company can have, the active one first, and no "all"', () => {
    expect(helpers.PLATFORM_STATUS_OPTIONS).toEqual([
      'active',
      'demo',
      'inactive',
    ]);
  });

  it('adds statuses one by one, and falls back to the active ones when none is left', () => {
    expect(helpers.selectStatuses(['active', 'demo'])).toEqual([
      'active',
      'demo',
    ]);
    expect(helpers.selectStatuses([])).toEqual(['active']);
  });

  it('has an "All statuses" entry first: checking it selects every status, and it is never sent', () => {
    const { ALL_STATUSES } = helpers;
    const every = ['active', 'demo', 'inactive'];
    expect(helpers.selectStatuses(['active', ALL_STATUSES])).toEqual(every);
    // Checking the three statuses one by one is the same as the entry.
    expect(helpers.selectStatuses(every)).toEqual(every);
    expect(helpers.selectStatuses([ALL_STATUSES, 'inactive'])).toEqual([
      'inactive',
    ]);
    // Unchecking `All` (the select then holds nothing) is the default again.
    expect(helpers.selectStatuses([])).toEqual(['active']);
    expect(helpers.selectStatuses([ALL_STATUSES])).not.toContain(ALL_STATUSES);
  });

  it('shows "All statuses" alone as checked when every status is selected', () => {
    const { ALL_STATUSES } = helpers;
    expect(helpers.statusSelectionOf(['active', 'demo', 'inactive'])).toEqual([
      ALL_STATUSES,
    ]);
    expect(helpers.statusSelectionOf(['active', 'demo'])).toEqual([
      'active',
      'demo',
    ]);
    expect(helpers.statusSelectionOf(['active'])).toEqual(['active']);
  });

  it('puts "All statuses" first in the list of the status filter', () => {
    expect(read(SECTIONS.platformFilters)).toMatch(
      /statusItems\(\) \{\s*return \[\s*\{ value: ALL_STATUSES/
    );
  });

  it('starts on every company: checking a company leaves "All" and keeps the companies checked', () => {
    expect(helpers.selectCompanies([ALL, 'a'])).toEqual(['a']);
    expect(helpers.selectCompanies(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('goes back to every company by checking "All", or by unchecking the last company', () => {
    expect(helpers.selectCompanies(['a', 'b', ALL])).toEqual([ALL]);
    expect(helpers.selectCompanies([])).toEqual([ALL]);
    expect(helpers.selectCompanies(undefined)).toEqual([ALL]);
  });

  it('gives the same answer when the select reports a change twice', () => {
    const once = helpers.selectCompanies([ALL, 'a']);
    expect(helpers.selectCompanies([ALL, 'a'])).toEqual(once);
  });

  it('sends no company id for every company, the ids otherwise', () => {
    expect(helpers.companyIdsOf([ALL])).toEqual([]);
    expect(helpers.companyIdsOf(['a', 'b'])).toEqual(['a', 'b']);
  });

  it('puts "All companies" first in the list of the company filter', () => {
    expect(read(SECTIONS.platformFilters)).toMatch(
      /items = \[\s*\{ value: ALL_COMPANIES|return \[\s*\{ value: ALL_COMPANIES/
    );
  });

  it('says only the active companies are shown while that is true, and no longer once another status is ticked', () => {
    const source = read(SECTIONS.platformFilters);
    // The hint is the tooltip of an icon next to the status filter, and hangs
    // on the computed that compares the selection with the default (the
    // active status alone).
    expect(source).toMatch(
      /<activity-info-tip\s+v-if="onlyActiveShown"[\s\S]*?activity\.statusFilterHint/
    );
    expect(source).toMatch(/onlyActiveShown\(\) \{/);
  });
});

describe('what the Platform view says of its figures (#1652)', () => {
  const source = () => read(SECTIONS.platform);

  const freshness = () =>
    read('routes/activity/__partials/activity-freshness.vue');

  it('says since when the rollups are up to date in the header of the page, with a discreet refresh icon', () => {
    const page = templateOf(read(SECTIONS.page));
    expect(page).toMatch(
      /<template v-if="view === 'platform' && freshness" #badge>\s*<activity-freshness/
    );
    expect(page).toMatch(/@freshness="freshness = \$event"/);
    expect(page).toMatch(/@refresh="refreshPlatform"/);
    expect(read(SECTIONS.page)).toMatch(/this\.\$refs\.platform\.refresh\(\)/);
    expect(freshness()).toMatch(/activity\.computedAt/);
    expect(freshness()).toMatch(/activity\.computedHint/);
    // An icon button with its name in a tooltip and for a screen reader, and
    // the loading state of the refresh.
    expect(templateOf(freshness())).toMatch(
      /<v-btn\s+icon\s+small[\s\S]*?:aria-label="actionText"[\s\S]*?:loading="refreshing"/
    );
    // No block of its own in the view any more.
    expect(templateOf(source())).not.toMatch(
      /activity-platform__fresh|mdi-refresh|activity\.computed/
    );
    expect(source()).toMatch(/this\.\$emit\('freshness', freshness\)/);
  });

  it('says so when no figure was ever calculated, and offers to calculate them', () => {
    expect(freshness()).toMatch(/activity\.neverComputed\b/);
    expect(freshness()).toMatch(/activity\.compute\b/);
  });

  it('says from which month the figures are available, in the tooltip of their date, instead of showing older months as zeros', () => {
    expect(source()).toMatch(/historyComplete/);
    expect(source()).toMatch(/activity\.historyIncomplete/);
    expect(freshness()).toMatch(
      /\[this\.\$t\('activity\.computedHint'\), this\.historyText\]/
    );
    const en = require('../../../packages/ui/helpers/locales/en.js').default;
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(en.activity.historyIncomplete).toBe(
      'Figures available from {month}.'
    );
    expect(fr.activity.historyIncomplete).toBe(
      'Chiffres disponibles à partir de {month}.'
    );
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      [
        'computedHint',
        'historyIncomplete',
        'neverComputedHint',
        'compute',
      ].forEach((key) => expect(activity).toHaveProperty(key));
    });
  });
});

// Turned on by #1653 (CSV export of the lists)
describe('the CSV export of the lists (#1653)', () => {
  const LISTS = [
    ['emails', 'activity-emails-list.vue', 'activityCompanyEmailsCsv'],
    [
      'blocks',
      'activity-custom-blocks-list.vue',
      'activityCompanyCustomBlocksCsv',
    ],
    [
      'exports',
      'activity-esp-exports-list.vue',
      'activityCompanyEspExportsCsv',
    ],
    ['logs', 'activity-logs-list.vue', 'activityCompanyLogsCsv'],
  ];
  const partial = (file) => read(`routes/activity/__partials/${file}`);
  const exportLink = () => read('components/activity/activity-export-link.vue');

  describe('the address of a download', () => {
    let activityExportHref;

    beforeAll(() => {
      ({
        activityExportHref,
      } = require('../../../packages/ui/helpers/activity.js'));
    });

    it('carries the filters of the list', () => {
      expect(
        activityExportHref('/api/activity/company/emails.csv', {
          month: '2026-03',
          templateId: '507f1f77bcf86cd799439a21',
        })
      ).toBe(
        '/api/activity/company/emails.csv?month=2026-03&templateId=507f1f77bcf86cd799439a21'
      );
    });

    it('leaves out what is empty, and the paging: a download is the whole list', () => {
      expect(
        activityExportHref('/api/activity/company/custom-blocks.csv', {
          companyId: '',
          templateId: undefined,
          cursor: 'abc',
          limit: 25,
        })
      ).toBe('/api/activity/company/custom-blocks.csv');
    });

    it('encodes what it carries', () => {
      expect(activityExportHref('/x.csv', { status: 'active,demo' })).toBe(
        '/x.csv?status=active%2Cdemo'
      );
    });
  });

  describe('the routes', () => {
    it.each([
      ['activityCompanyEmailsCsv', '/activity/company/emails.csv'],
      ['activityCompanyCustomBlocksCsv', '/activity/company/custom-blocks.csv'],
      ['activityCompanyEspExportsCsv', '/activity/company/esp-exports.csv'],
      ['activityCompanyLogsCsv', '/activity/company/logs.csv'],
      ['activityPlatformSummaryCsv', '/activity/platform/summary.csv'],
      ['activityPlatformUsersCsv', '/activity/platform/users.csv'],
    ])('%s is the download of its list', (name, suffix) => {
      const routes = require('../../../packages/ui/helpers/api-routes.js');
      expect(routes[name]().endsWith(suffix)).toBe(true);
    });
  });

  describe('the link', () => {
    it('is a plain link that downloads, so the browser carries the session and the filters', () => {
      const html = templateOf(exportLink());
      expect(html).toMatch(/<a\b[^>]*:href="href"/);
      expect(html).toMatch(/\bdownload\b/);
    });

    it('is an icon button of the app with a border, no shadow, no colour of its own', () => {
      expect(exportLink()).toMatch(/from 'lucide-vue'/);
      expect(exportLink()).toMatch(/border:\s*1px solid var\(--gray-300\)/);
      expect(exportLink()).toMatch(/border-radius:\s*var\(--r-sm\)/);
      expect(exportLink()).not.toMatch(/box-shadow\s*:\s*(?!none\b)\S/);
      expect(exportLink()).not.toMatch(/#[0-9a-fA-F]{3,6}\b/);
    });

    it('fits the 40px header row of a table without growing it, and stays a target for a finger', () => {
      expect(exportLink()).toMatch(/width:\s*32px;\s*height:\s*32px/);
    });

    it('has a tooltip with the name of the action, on hover and on focus, and no visible text', () => {
      const html = templateOf(exportLink());
      expect(html).toMatch(/<v-tooltip[^>]*\bopen-on-focus\b/);
      expect(html).toMatch(
        /<span>\{\{ \$t\('activity\.exportCsv'\) \}\}<\/span>/
      );
      expect(html).not.toMatch(/<a\b[^>]*>[^<]*\{\{/);
    });

    it('shows the focus as the other row actions do', () => {
      expect(exportLink()).toMatch(
        /&:focus-visible\s*\{\s*outline:\s*2px solid var\(--v-accent-base\);\s*outline-offset:\s*1px/
      );
    });

    it('names the list it exports for a screen reader', () => {
      expect(templateOf(exportLink())).toMatch(/\$t\('activity\.exportCsvOf'/);
    });
  });

  describe('where it sits', () => {
    it('is in the header of every list, and in the nested one of a month', () => {
      const cursorList = read(
        'routes/activity/__partials/activity-cursor-list.vue'
      );
      expect(cursorList).toMatch(/exportRoute:\s*\{\s*type:\s*String/);
      expect(cursorList).toMatch(/<activity-export-link/);
    });

    it('the nested list has no band of its own for it: it is in the header row of the table, in a narrow last column', () => {
      const cursorList = read(
        'routes/activity/__partials/activity-cursor-list.vue'
      );
      expect(cursorList).not.toMatch(/nested-actions/);
      expect(cursorList).toMatch(/#header\.export>\s*<activity-export-link/);
      expect(cursorList).toMatch(/value:\s*'export'[\s\S]*?align:\s*'end'/);
      expect(cursorList).toMatch(
        /th\.activity-list__export-head\s*\{\s*padding-top:\s*0 !important;\s*padding-bottom:\s*0 !important/
      );
    });

    it('the export of a month carries the month and the template filter, and is named after the month', () => {
      const emails = partial('activity-emails-list.vue');
      // What the list is read with is what the download is read with.
      expect(emails).toMatch(/params\.month|\{ month: this\.month \}/);
      expect(emails).toMatch(/params\.templateId = this\.templateId/);
      expect(emails).toMatch(/:params="params"/);
      expect(emails).toMatch(
        /emailsTitle', \{ month: monthLabel \}|emailsTitle',\s*\{ month: this\.monthLabel \}|\$t\('activity\.emailsTitle', \{ month: monthLabel \}\)/
      );
    });

    it('every list puts it at the right end of the line of its title, whatever the length of the hint', () => {
      const cursorList = read(
        'routes/activity/__partials/activity-cursor-list.vue'
      );
      const header = cursorList.match(
        /<header v-if="!nested"[\s\S]*?<\/header>/
      )[0];
      // In the header, after the other actions (a filter, then the button)...
      expect(header).toMatch(
        /<slot name="actions" \/>\s*<activity-export-link/
      );
      // ...and nowhere outside it but the header cell of a nested table.
      const outside = cursorList.replace(header, '');
      expect(outside.match(/<activity-export-link/g)).toHaveLength(1);
      expect(outside).toMatch(/#header\.export>\s*<activity-export-link/);
      // The heading takes the room that is left and wraps its text, the
      // actions keep their size and their right edge: a long hint (the call
      // log's) cannot push the button onto a line of its own.
      expect(cursorList).toMatch(
        /&__heading\s*\{[^}]*flex:\s*1 1 320px;\s*min-width:\s*0/
      );
      expect(cursorList).toMatch(
        /&__actions\s*\{[^}]*flex:\s*none;[^}]*margin-left:\s*auto/
      );
    });

    it('the logs list is the shared list, with the export in its actions', () => {
      const logs = partial('activity-logs-list.vue');
      expect(logs).toMatch(
        /<activity-cursor-list[\s\S]*:export-route="exportRoute"/
      );
      expect(logs).not.toMatch(/<activity-export-link/);
    });

    it('the users list of the Platform view is the shared list too, so its export sits in the same place', () => {
      const users = partial('activity-platform-users.vue');
      expect(users).toMatch(
        /<activity-cursor-list[\s\S]*:export-route="exportRoute"/
      );
      // No company picked, no export.
      expect(users).toMatch(
        /this\.companyId \? activityPlatformUsersCsv\(\) : ''/
      );
    });

    it('the companies table of the Platform view has the export at the right of its title, not on a line of its own', () => {
      const view = partial('activity-platform-view.vue');
      expect(view).not.toMatch(/activity-platform__export/);
      expect(view).toMatch(
        /&__section-header\s*\{\s*display:\s*flex;[\s\S]*?> :last-child\s*\{\s*margin-left:\s*auto/
      );
      expect(view).toMatch(
        /&__heading\s*\{\s*flex:\s*1 1 320px;\s*min-width:\s*0/
      );
    });

    it.each(LISTS)(
      'the %s list says which route it exports',
      (_name, file, route) => {
        expect(partial(file)).toMatch(/:export-route="exportRoute"/);
        expect(partial(file)).toContain(route);
      }
    );

    it('the companies table and the users list of the Platform view export too', () => {
      const view = partial('activity-platform-view.vue');
      expect(view).toContain('activityPlatformSummaryCsv');
      expect(partial('activity-platform-users.vue')).toContain(
        'activityPlatformUsersCsv'
      );
      expect(view).toMatch(/<activity-export-link/);
    });

    it('the companies table exports the filters it shows', () => {
      const view = partial('activity-platform-view.vue');
      expect(view).toMatch(/exportParams/);
      expect(view).toMatch(/status:\s*this\.filters\.statuses\.join\(','\)/);
    });
  });

  it('is written in English and in French', () => {
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      expect(activity.exportCsv).toBeTruthy();
      expect(activity.exportCsvOf).toContain('{list}');
    });
    const fr = require('../../../packages/ui/helpers/locales/fr.js').default;
    expect(fr.activity.exportCsv).toBe('Exporter en CSV');
  });
});

describe('the period of the page', () => {
  let helpers;
  const NOW = new Date('2026-04-15T12:00:00Z');

  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });

  it('opens on the current month', () => {
    expect(helpers.defaultPeriod(NOW)).toEqual({
      preset: 'current',
      from: '2026-04',
      to: '2026-04',
    });
  });

  it('offers the shortcuts in order, the custom range last', () => {
    expect(helpers.PERIOD_SHORTCUTS).toEqual([
      'current',
      'previous',
      'quarter',
      'year',
      'previousYear',
      'all',
      'custom',
    ]);
  });

  it('names the shortcuts in the language of the viewer, the current year as the current month', () => {
    const labels = (locale) =>
      helpers.PERIOD_SHORTCUTS.map(
        (preset) =>
          require(`../../../packages/ui/helpers/locales/${locale}.js`).default
            .activity.preset[preset]
      );
    expect(labels('fr')).toEqual([
      'Mois en cours',
      'Mois précédent',
      'Ce trimestre',
      'Année en cours',
      'Année précédente',
      'Depuis le début',
      'Personnalisé',
    ]);
    expect(labels('en')).toEqual([
      'This month',
      'Previous month',
      'This quarter',
      'Current year',
      'Previous year',
      'Since the start',
      'Custom',
    ]);
  });

  it('turns a shortcut into its months', () => {
    // In November the quarter is October and November.
    expect(
      helpers.periodOfPreset('quarter', new Date('2026-11-10T12:00:00Z'))
    ).toEqual({ preset: 'quarter', from: '2026-10', to: '2026-11' });
    expect(helpers.periodOfPreset('previousYear', NOW)).toEqual({
      preset: 'previousYear',
      from: '2025-01',
      to: '2025-12',
    });
  });

  it('keeps the months of the period for the table and the KPIs', () => {
    const rows = [
      '2025-11',
      '2025-12',
      '2026-01',
      '2026-02',
      '2026-03',
      '2026-04',
    ].map((month) => ({ month, emails: 1 }));
    expect(
      helpers
        .rowsInPeriod(rows, { from: '2026-03', to: '2026-04' })
        .map((row) => row.month)
    ).toEqual(['2026-03', '2026-04']);
  });

  it('draws the days only for a period of exactly one month', () => {
    expect(helpers.isSingleMonth({ from: '2026-04', to: '2026-04' })).toBe(
      true
    );
    expect(helpers.isSingleMonth({ from: '2026-03', to: '2026-04' })).toBe(
      false
    );
    expect(helpers.isSingleMonth(helpers.periodOfPreset('previous', NOW))).toBe(
      true
    );
    expect(
      helpers.isSingleMonth(
        helpers.periodOfPreset('quarter', new Date('2026-11-10T12:00:00Z'))
      )
    ).toBe(false);
    // The first month of a quarter is one month: charted by day, like the current month.
    expect(helpers.isSingleMonth(helpers.periodOfPreset('quarter', NOW))).toBe(
      true
    );
  });

  it('describes a daily chart in words, in the language of the viewer', () => {
    const days = [
      { day: 1, value: 0 },
      { day: 2, value: 1200 },
    ];
    expect(
      helpers.dayAlternative({
        metricLabel: 'Emails created',
        month: '2026-04',
        days,
        locale: 'en',
      })
    ).toBe('Emails created, April 2026. 1: 0. 2: 1,200.');
    expect(
      helpers
        .dayAlternative({
          metricLabel: 'Emails créés',
          month: '2026-04',
          days,
          locale: 'fr',
        })
        .startsWith('Emails créés, avril 2026. 1: 0.')
    ).toBe(true);
  });

  it('turns `since the start` into the months from the first month with data to now', () => {
    expect(helpers.periodOfPreset('all', NOW, '2016-01')).toEqual({
      preset: 'all',
      from: '2016-01',
      to: '2026-04',
    });
    // No data yet, or none known: the current month alone, never an empty period.
    expect(helpers.periodOfPreset('all', NOW, null)).toEqual({
      preset: 'all',
      from: '2026-04',
      to: '2026-04',
    });
    expect(helpers.periodOfPreset('all', NOW)).toMatchObject({
      from: '2026-04',
    });
  });

  it('has no `may hide older data` check any more: the range is not capped to 24 months', () => {
    expect(helpers.mayHideOlderData).toBeUndefined();
    expect(helpers.withoutLeadingEmptyMonths).toBeUndefined();
    expect(helpers.MAX_MONTHS).toBe(240);
  });

  it('writes a period in the language of the viewer', () => {
    expect(helpers.periodRangeText('2026-04', '2026-04', 'en')).toBe(
      'April 2026'
    );
    expect(helpers.periodRangeText('2026-04', '2026-04', 'fr')).toBe(
      'avril 2026'
    );
    expect(helpers.periodRangeText('2025-01', '2026-04', 'en')).toBe(
      'Jan 2025 – Apr 2026'
    );
    expect(helpers.periodRangeText('2025-01', '2026-04', 'fr')).toBe(
      'janv. 2025 – avr. 2026'
    );
  });

  it('offers the years from the first year of data to the current one, the last 20 years when it is not known, and the months in letters', () => {
    expect(helpers.yearOptions(NOW, '2016-01')).toEqual([
      2016,
      2017,
      2018,
      2019,
      2020,
      2021,
      2022,
      2023,
      2024,
      2025,
      2026,
    ]);
    expect(helpers.yearOptions(NOW, '2026-02')).toEqual([2026]);
    const unknown = helpers.yearOptions(NOW);
    expect(unknown[unknown.length - 1]).toBe(2026);
    expect(unknown[0]).toBe(2006);
    // Never further back than a request may go.
    expect(helpers.yearOptions(NOW, '1990-01')[0]).toBe(2006);
    const fr = helpers.monthOptions('fr');
    expect(fr).toHaveLength(12);
    expect(fr[0]).toEqual({ value: 1, text: 'Janvier' });
    expect(helpers.monthOptions('en')[3]).toEqual({ value: 4, text: 'April' });
  });

  it('explains why a custom range is refused, with a message that exists in both languages', () => {
    const cases = [
      ['2026-03', '2026-01', 'periodInverted'],
      ['2026-04', '2026-06', 'periodFuture'],
      ['2006-04', '2026-04', 'periodTooLong'],
      ['2026-01', '2026-04', null],
    ];
    cases.forEach(([from, to, key]) => {
      expect(helpers.customRangeProblem(from, to, NOW)).toBe(key);
    });
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      ['periodInverted', 'periodFuture', 'periodTooLong'].forEach((key) =>
        expect(activity).toHaveProperty(key)
      );
      // The cap of 24 months is gone: no key, no sentence that still says it.
      expect(activity).not.toHaveProperty('periodAllCapped');
      expect(activity.periodTooLong).not.toMatch(/24/);
      expect(JSON.stringify(activity.preset)).not.toMatch(/24/);
      Object.keys(helpers.PRESETS).forEach((name) =>
        expect(activity.preset).toHaveProperty(helpers.PRESETS[name])
      );
    });
  });

  describe('the picker', () => {
    const picker = () => read('components/activity/activity-period-picker.vue');
    const template = () => templateOf(picker());

    it('is a select like the Template filter: the same component, labelled', () => {
      expect(picker()).toMatch(/components\/form\/bs-select/);
      expect(template()).toMatch(/<bs-select[^>]*activity-period__preset/);
      expect(template()).toMatch(/:label="\$t\('activity.period'\)"/);
      expect(template()).not.toMatch(/<button/);
      expect(picker()).not.toMatch(/aria-pressed/);
    });

    it('offers the shortcuts in order, through the helper', () => {
      expect(picker()).toMatch(/PERIOD_SHORTCUTS\.map/);
    });

    it('adds fields for `Custom` alone, month and year of each end', () => {
      expect(template()).toMatch(/v-if="isCustom"/);
      expect(template().match(/<bs-select/g)).toHaveLength(5);
      expect(template()).toMatch(/mdi-arrow-right/);
    });

    it('levels the year fields with a real blank label, not the text of an entity', () => {
      expect(template()).not.toMatch(/label="&nbsp;"/);
      expect(picker()).toMatch(/blankLabel: \(\) => '\\u00a0'/);
    });

    it('leaves its fields to the row of the page, and casts no shadow', () => {
      expect(picker()).toMatch(/display:\s*contents/);
      expect(picker()).not.toMatch(/box-shadow:(?!\s*none)/);
    });

    it('never hands the page a range the server would refuse', () => {
      expect(picker()).toMatch(/customRangeProblem/);
      expect(picker()).toMatch(/if \(!this\.problem\)/);
      expect(picker()).toMatch(/\$emit\('problem'/);
    });
  });

  describe('the filters row', () => {
    ['page', 'platformFilters'].forEach((name) => {
      it(`${name}: holds the fields on one line, with no panel and no line of information`, () => {
        const source = read(SECTIONS[name]);
        expect(templateOf(source)).toMatch(/activity-filters__row/);
        expect(source).toMatch(/&__row \{\s*display: flex;\s*flex-wrap: wrap;/);
        // No surface: no fill, no frame.
        const style = /\.activity-filters \{[\s\S]*?\n\}/.exec(source)[0];
        expect(style).not.toMatch(/background|border:/);
        // What a filter leaves out is a tooltip next to it; only a refused
        // range is said under the row.
        expect(templateOf(source)).toMatch(/<activity-info-tip/);
        expect(templateOf(source)).not.toMatch(/mdi-information-outline/);
        expect(templateOf(source)).toMatch(
          /<p v-if="periodProblem" class="activity-filters__note" role="alert">/
        );
        // No hint inside a field: it would make the row taller.
        expect(templateOf(source)).not.toMatch(/<bs-select[^>]*:hint=/);
      });
    });

    it('platform: keeps every header of the companies table on one line, on the edge of its figures', () => {
      const source = read(SECTIONS.platform);
      // The data table's `nowrap` is not undone.
      expect(source).not.toMatch(/white-space: normal/);
      // `end`, not `right`: the sort arrow goes before the text, which keeps
      // the right edge of the figures under it.
      expect(source).toMatch(/align: 'end'/);
      expect(source).toMatch(/::v-deep th\.text-end,\s*::v-deep td\.text-end/);
      // Short headers: the KPI cards carry the whole wording.
      ['fr', 'en'].forEach((locale) => {
        const {
          activity,
        } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
        [
          'columnEmails',
          'columnCustomBlocks',
          'columnActiveUsers',
          'columnTemplates',
        ].forEach((key) => expect(activity[key].length).toBeLessThan(20));
      });
    });

    it('says what the template filter leaves alone in a tooltip next to it', () => {
      expect(templateOf(read(SECTIONS.page))).toMatch(
        /<activity-info-tip[\s\S]*?:text="\$t\('activity\.templateFilterHint'\)"/
      );
    });

    it('page: the filters sit right above the KPI cards, with nothing between them', () => {
      [SECTIONS.page, SECTIONS.platform].forEach((file) => {
        const template = templateOf(read(file));
        const between = template.slice(
          template.indexOf('activity-filters') === -1
            ? template.indexOf('<activity-platform-filters')
            : template.indexOf(
                '</section>',
                template.indexOf('activity-filters')
              ),
          template.indexOf('<activity-kpis')
        );
        expect(between).not.toMatch(/<p|<div|<v-alert/);
      });
    });
  });

  describe('the daily chart', () => {
    it('is drawn from the days of the summary, for one month, and not by picking a month', () => {
      const chart = read(SECTIONS.chart);
      expect(chart).toMatch(/days: \{ type: Array, default: null \}/);
      expect(chart).toMatch(/if \(this\.daily\) return;/);
      expect(read(SECTIONS.page)).toMatch(/:days="dailyChart \? days : null"/);
    });

    it('has its own title, hint and caption in both languages, and no faded context months', () => {
      ['fr', 'en'].forEach((locale) => {
        const {
          activity,
        } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
        [
          'chartTitleDaily',
          'chartHintDaily',
          'tableCaptionDaily',
          'day',
        ].forEach((key) => expect(activity).toHaveProperty(key));
      });
      expect(read('components/activity/activity-chart.vue')).not.toMatch(
        /fadedIndexes/
      );
    });
  });

  describe('the page', () => {
    it('keeps the period above both views and describes it in the KPIs', () => {
      const page = read(SECTIONS.page);
      expect(page).toMatch(/:period="period"/);
      expect(page).toMatch(/:period-label="periodLabel"/);
      expect(page).toMatch(/:last-month="lastMonthText"/);
      expect(read(SECTIONS.kpis)).toMatch(/kpiActiveUsersIn/);
    });

    it('asks the server for a range of months, not for a number of months', () => {
      expect(read(SECTIONS.page)).toMatch(/const params = \{ from, to \}/);
      expect(read(SECTIONS.page)).not.toMatch(/chartWindow/);
      expect(read(SECTIONS.platform)).toMatch(/from: this\.period\.from/);
      expect(read(SECTIONS.platform)).not.toMatch(/months: this\.period/);
    });

    it('carries the period on the download of the companies table', () => {
      const source = read(SECTIONS.platform);
      const exportParams = /exportParams\(\) \{[\s\S]*?\n {4}\},/.exec(
        source
      )[0];
      expect(exportParams).toMatch(/from: this\.period\.from/);
      expect(exportParams).toMatch(/to: this\.period\.to/);
    });
  });
});

// The accessibility pass of #1654.
describe('the accessibility pass', () => {
  it('announces a change of figures politely in both views', () => {
    [SECTIONS.page, SECTIONS.platform].forEach((file) => {
      const template = templateOf(read(file));
      expect(template).toMatch(/role="status" aria-live="polite"/);
      expect(template).toMatch(/statusMessage/);
    });
  });

  it('points aria-controls at the region of the open month only', () => {
    const template = templateOf(read(SECTIONS.summary));
    expect(template).toMatch(
      /aria-controls="[^"]*item\.month === selectedMonth/
    );
  });

  it('can take the focus on the title of a list it moves the focus to', () => {
    expect(templateOf(read(SECTIONS.cursorList))).toMatch(
      /<h2[^>]*:tabindex="titleId \? -1 : null"/
    );
  });

  it('draws a status as text in the dark ink tokens, after a dot of its colour, never as a chip', () => {
    const status = read('components/activity/activity-status-text.vue');
    expect(status).toMatch(/var\(--success-ink\)/);
    expect(status).toMatch(/var\(--warning-ink\)/);
    expect(status).toMatch(/var\(--info-ink\)/);
    expect(status).toMatch(/__dot" aria-hidden="true"/);
    // Nothing that reacts to the pointer.
    expect(status).not.toMatch(/:hover|cursor/);
    [SECTIONS.platform, SECTIONS.platformUsers].forEach((file) => {
      expect(templateOf(read(file))).not.toMatch(/<v-chip/);
      expect(templateOf(read(file))).toMatch(/<activity-status-text/);
    });
  });

  it('draws a company status as the companies list does: the same colour family and wording', () => {
    const source = read(SECTIONS.platform);
    const list = read('routes/groups/index.vue');
    [source, list].forEach((code) => {
      expect(code).toMatch(/group-status\.js/);
    });
    expect(templateOf(source)).toMatch(
      /:tone="groupStatusColor\(item\.status\)"/
    );
    const status = require('../../../packages/ui/helpers/group-status.js');
    expect(
      ['active', 'demo', 'inactive'].map(status.groupStatusColor)
    ).toEqual(['success', 'info', 'grey']);
    expect(status.groupStatusLabelKey('demo')).toBe('forms.group.status.demo');
    expect(status.groupStatusLabelKey('other')).toBeNull();
  });

  it('skips the chart animation for a user who asks for reduced motion', () => {
    expect(read('components/activity/activity-chart.vue')).toMatch(
      /prefers-reduced-motion: reduce/
    );
  });
});

describe('since the start: the long history on the page', () => {
  let helpers;
  beforeAll(() => {
    helpers = require('../../../packages/ui/helpers/activity.js');
  });
  const rows = (count) =>
    Array.from({ length: count }, (_, i) => ({ month: `m${count - i}` }));

  it('shows the 12 latest months first and 12 more at each step, the open month always inside', () => {
    expect(helpers.MONTHS_PER_STEP).toBe(12);
    expect(helpers.visibleRows(rows(130), 12, '')).toHaveLength(12);
    expect(helpers.visibleRows(rows(130), 24, '')).toHaveLength(24);
    expect(helpers.visibleRows(rows(5), 12, '')).toHaveLength(5);
    // The open month is the 40th row: it is shown, with the ones before it.
    expect(helpers.visibleRows(rows(130), 12, 'm91')).toHaveLength(40);
    expect(helpers.visibleRows(rows(130), 12, 'unknown')).toHaveLength(12);
  });

  it('counts what a step adds and what stays hidden', () => {
    expect(helpers.nextStep(130, 12)).toEqual({ count: 12, hidden: 118 });
    expect(helpers.nextStep(130, 120)).toEqual({ count: 10, hidden: 10 });
    expect(helpers.nextStep(130, 130)).toEqual({ count: 0, hidden: 0 });
    expect(helpers.nextStep(5, 12)).toEqual({ count: 0, hidden: 0 });
  });

  it('keeps the table of the summary folded, with a button, a live announcement and the focus kept', () => {
    const source = read(SECTIONS.summary);
    const template = templateOf(source);
    expect(source).toMatch(/visibleRows/);
    expect(template).toMatch(/v-if="hasHidden"/);
    expect(template).toMatch(/activity-summary__more/);
    expect(template).toMatch(/\$t\('activity.showEarlier'/);
    expect(template).toMatch(/role="status" aria-live="polite"/);
    expect(template).toMatch(/shownText/);
    expect(source).toMatch(/activity\.earlierShown/);
    // The button is a real button of the design system, reachable by keyboard.
    expect(template).toMatch(/<v-btn[^>]*activity-summary__more/);
    expect(source).toMatch(/\$refs\.more|focus\(/);
    // A new period starts folded again.
    expect(source).toMatch(/watch:[\s\S]*periodKey/);
  });

  it('writes the texts of the table steps in both languages', () => {
    ['fr', 'en'].forEach((locale) => {
      const {
        activity,
      } = require(`../../../packages/ui/helpers/locales/${locale}.js`).default;
      expect(activity.showEarlier).toMatch(/\{count\}/);
      expect(activity.earlierShown).toMatch(/\{shown\}.*\{total\}/);
      expect(activity.periodFromRollups).toMatch(/\{month\}/);
    });
  });

  it('keeps a long chart readable: spaced labels, and a short text alternative', () => {
    expect(read('components/activity/activity-chart.vue')).toMatch(
      /autoSkip: true/
    );
    const long = Array.from({ length: 130 }, (_, i) => ({
      month: `${2016 + Math.floor(i / 12)}-${String((i % 12) + 1).padStart(
        2,
        '0'
      )}`,
      value: i === 100 ? 900 : 1,
    }));
    const text = helpers.chartAlternative({
      metricLabel: 'Emails created',
      months: long,
      locale: 'en',
    });
    expect(text.length).toBeLessThan(400);
    expect(text).toMatch(/Emails created/);
    expect(text).toMatch(/130 months/);
    expect(text).toMatch(/January 2016/);
    expect(text).toMatch(/October 2026/);
    expect(text).toMatch(/Highest: May 2024: 900/);
    // A short period still reads month by month.
    expect(
      helpers.chartAlternative({
        metricLabel: 'Emails created',
        months: long.slice(0, 3),
        locale: 'en',
      })
    ).toBe('Emails created. January 2016: 1. February 2016: 1. March 2016: 1.');
  });

  it('hands the first month to the picker and tells the Platform view where its figures start', () => {
    const page = read(SECTIONS.page);
    expect(page).toMatch(/:first-month="firstMonth"/);
    expect(page).toMatch(/summary\.firstMonth/);
    expect(page).not.toMatch(/periodAllCapped|mayHideOlderData/);
    // The view hands it to its filters, which hand it to the picker.
    expect(read(SECTIONS.platform)).toMatch(/:first-month="firstMonth"/);
    const platform = read(SECTIONS.platformFilters);
    expect(platform).toMatch(/:first-month="firstMonth"/);
    expect(platform).toMatch(/periodFromRollups/);
    expect(platform).not.toMatch(/periodAllCapped/);
    expect(read('components/activity/activity-period-picker.vue')).toMatch(
      /firstMonth/
    );
  });
});
