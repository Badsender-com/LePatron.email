'use strict';

// Zone 1: Modules (product surfaces that can be subscribed to)
//
// `pathPrefixes` lists every URL prefix that should map to this module's
// "active" state in the sidebar. Adding a module = add a new row here;
// nothing in BsSidebar.vue needs to be touched.
export const SIDEBAR_MODULES = [
  {
    id: 'email-builder',
    icon: 'Mail',
    labelKey: 'sidebar.modules.emailBuilder',
    route: '/mailings',
    enabledFlag: 'enableEmailBuilder',
    pathPrefixes: ['/mailings'],
  },
  {
    id: 'crm-intelligence',
    icon: 'LineChart',
    labelKey: 'sidebar.modules.crmIntelligence',
    route: '/crm-intelligence',
    enabledFlag: 'enableCrmIntelligence',
    pathPrefixes: ['/crm-intelligence'],
  },
  // Future modules (commented out until implemented):
  // {
  //   id: 'deliverability',
  //   icon: 'Shield',
  //   labelKey: 'sidebar.modules.deliverability',
  //   route: '/deliverability',
  //   enabledFlag: 'enableDeliverability',
  // },
  // {
  //   id: 'design-system',
  //   icon: 'Palette',
  //   labelKey: 'sidebar.modules.designSystem',
  //   route: '/design-system',
  //   enabledFlag: null,
  // },
  // {
  //   id: 'ai-studio',
  //   icon: 'Sparkles',
  //   labelKey: 'sidebar.modules.aiStudio',
  //   route: '/ai-studio',
  //   enabledFlag: 'enableAIStudio',
  // },
];

// The pages of the user's own account: no module is active, and the context
// zone shows nothing.
export const ACCOUNT_PATH_PREFIXES = ['/connected-applications'];

// Zone 3: System (always available, pinned to bottom)
export const SYSTEM_ITEMS = [
  {
    id: 'settings',
    icon: 'Settings',
    labelKey: 'sidebar.system.settings',
    route: '/groups',
  },
  {
    id: 'connectedApplications',
    icon: 'Plug',
    labelKey: 'sidebar.system.connectedApplications',
    route: '/connected-applications',
  },
  {
    id: 'help',
    icon: 'HelpCircle',
    labelKey: 'sidebar.system.help',
    action: 'openHelp',
  },
  {
    id: 'logout',
    icon: 'LogOut',
    labelKey: 'sidebar.system.logout',
    action: 'logout',
  },
];

/**
 * The sidebar module a page declares with `meta: { sidebarModule }`, or null.
 * `$route.meta` is NOT filled from a page's `meta` option (Nuxt does that on
 * the route of the context only, for the middleware), so it is read from the
 * components the route matched, as Nuxt does. Route records meta comes next.
 * @param {{ matched?: Array<{ components?: object, meta?: object }> }} route
 * @returns {string|null}
 */
export function declaredSidebarModule(route) {
  const matched = (route && route.matched) || [];
  for (const record of matched) {
    const components = Object.values(record.components || {});
    const metas = components
      .map(
        (component) => component && component.options && component.options.meta
      )
      .concat(record.meta);
    const declared = metas
      .map((meta) => meta && meta.sidebarModule)
      .find(Boolean);
    if (declared) return declared;
  }
  return null;
}
