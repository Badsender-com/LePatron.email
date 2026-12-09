import fs from 'fs';
import path from 'path';
import { declaredSidebarModule } from '../../../packages/ui/components/sidebar/sidebar-config.js';

const read = (file) =>
  fs.readFileSync(path.join(__dirname, '../../../packages/ui', file), 'utf8');

// What vue-router gives a page of Nuxt on a cold load: `$route.meta` is empty,
// the page's `meta` option sits on its component (Nuxt resolves the async
// component into the matched record before the layout renders).
const coldLoadRoute = (meta) => ({
  path: '/activity',
  meta: {},
  matched: [
    {
      meta: {},
      components: {
        default: Object.assign(function () {}, { options: { meta } }),
      },
    },
  ],
});

describe('the sidebar module a page declares', () => {
  it('is read from the matched component, as $route.meta is empty after a reload', () => {
    const route = coldLoadRoute({ acl: 'x', sidebarModule: 'settings' });
    expect(route.meta.sidebarModule).toBeUndefined();
    expect(declaredSidebarModule(route)).toBe('settings');
  });

  it('is read from the route record meta as well', () => {
    expect(
      declaredSidebarModule({
        matched: [
          { components: {}, meta: { sidebarModule: 'crm-intelligence' } },
        ],
      })
    ).toBe('crm-intelligence');
  });

  it('is null for a page that declares none, or a route that matched nothing', () => {
    expect(declaredSidebarModule(coldLoadRoute({ acl: 'x' }))).toBeNull();
    expect(declaredSidebarModule({ matched: [] })).toBeNull();
    expect(declaredSidebarModule(undefined)).toBeNull();
  });

  it('is what the sidebar uses, not $route.meta', () => {
    const sidebar = read('components/sidebar/bs-sidebar.vue');
    expect(sidebar).toMatch(/declaredSidebarModule\(this\.\$route\)/);
    expect(sidebar).not.toMatch(/\$route\.meta/);
  });

  it('is declared by the Activity page, which has no module in its path', () => {
    expect(read('routes/activity/index.vue')).toMatch(
      /meta:\s*\{[^}]*sidebarModule:\s*'settings'/
    );
  });
});
