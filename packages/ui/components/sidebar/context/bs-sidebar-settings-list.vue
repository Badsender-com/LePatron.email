<template>
  <div v-if="!collapsed" class="bs-sidebar-settings-list">
    <!-- Section header -->
    <div class="settings-list-header">
      <span class="settings-list-header__label">{{
        $t('sidebar.settingsHeader')
      }}</span>
    </div>

    <!-- Settings nav items -->
    <nav class="settings-nav">
      <template v-for="category in visibleCategories">
        <div
          :key="`${category.category}-header`"
          class="settings-category-label"
        >
          {{ category.label }}
        </div>
        <nuxt-link
          v-for="item in category.items"
          :key="item.id"
          :to="item.route"
          class="settings-item"
          :class="{ 'settings-item--active': isActive(item) }"
        >
          <component
            :is="item.iconComponent"
            v-if="item.iconComponent"
            :size="18"
            class="settings-item__icon settings-item__icon--lucide"
          />
          <v-icon v-else small class="settings-item__icon">
            {{ item.icon }}
          </v-icon>
          <span class="settings-item__label">{{ item.label }}</span>
          <v-tooltip v-if="item.superAdminOnly" right>
            <template #activator="{ on, attrs }">
              <span class="settings-item__super-admin" v-bind="attrs" v-on="on">
                <lucide-shield :size="14" />
              </span>
            </template>
            <span>{{ $t('settingsNav.superAdminOnly') }}</span>
          </v-tooltip>
        </nuxt-link>
      </template>
    </nav>
  </div>
</template>

<script>
import { mapGetters } from 'vuex';
import { GROUP, CAN, SELECTED_GROUP, USER } from '~/store/user';
import { CAPABILITIES } from '../../../../shared/access/roles.js';
import { Shield, Sparkles, FlaskConical, UserCog } from 'lucide-vue';
import { isFlagEnabled } from '~/helpers/module-activation';
import { activityNavigationEntry } from '~/helpers/activity.js';

export default {
  name: 'BsSidebarSettingsList',
  components: {
    LucideShield: Shield,
    LucideSparkles: Sparkles,
    LucideFlaskConical: FlaskConical,
    LucideUserCog: UserCog,
  },
  props: {
    collapsed: {
      type: Boolean,
      default: false,
    },
  },
  computed: {
    ...mapGetters(USER, {
      can: CAN,
      group: GROUP,
      selectedGroup: SELECTED_GROUP,
    }),

    groupId() {
      return (
        this.$route.params.groupId ||
        this.selectedGroup?.id ||
        this.group?._id ||
        this.group?.id ||
        null
      );
    },

    canManagePlatform() {
      return this.can(CAPABILITIES.PLATFORM_MANAGE);
    },

    settingsBasePath() {
      return this.groupId ? `/groups/${this.groupId}/settings` : null;
    },

    visibleCategories() {
      const canAccessGroupAdmin = this.can(CAPABILITIES.GROUP_MANAGE);
      const canAccessGroupAdminTech = this.can(CAPABILITIES.GROUP_MANAGE_TECH);
      const hasGroupContext = !!this.settingsBasePath;

      const categories = [];

      // Usage figures: shown by capability, not by role (ADR 0030). The
      // Platform view is the first entry of the super admin category.
      const activityEntry = activityNavigationEntry(this.can);
      const activityItem = activityEntry && {
        id: activityEntry.id,
        label: this.$t('settingsNav.activity'),
        icon: 'mdi-chart-bar',
        route: activityEntry.route,
      };

      // Super Admin category
      if (this.canManagePlatform) {
        categories.push({
          category: 'superAdmin',
          label: this.$t('settingsNav.categories.superAdmin'),
          items: [
            ...(activityEntry && activityEntry.category === 'superAdmin'
              ? [{ ...activityItem, superAdminOnly: true }]
              : []),
            {
              id: 'companies-list',
              label: this.$t('settingsNav.companiesList'),
              icon: 'mdi-domain',
              route: '/groups',
              // Exact match: don't highlight when navigating into a specific group
              exact: true,
              superAdminOnly: true,
            },
            {
              id: 'super-admins',
              label: this.$t('superAdmins.pageTitle'),
              iconComponent: 'LucideUserCog',
              route: '/super-admins',
              superAdminOnly: true,
              activePatterns: ['/super-admins'],
            },
            {
              id: 'ai-playground',
              label: this.$t('aiPlayground.pageTitle'),
              iconComponent: 'LucideFlaskConical',
              route: '/ai-playground',
              superAdminOnly: true,
            },
            {
              id: 'ai-skills',
              label: this.$t('aiSkills.pageTitle'),
              iconComponent: 'LucideSparkles',
              icon: 'mdi-creation',
              route: '/ai-skills',
              superAdminOnly: true,
              activePatterns: ['/ai-skills', '/ai-expertise'],
            },
          ],
        });
      }

      // Group-scoped categories (general / email builder / crm intelligence)
      // require a resolvable groupId; without it any link would point to
      // /groups/undefined/... and trigger a backend ObjectId cast error.
      if (!hasGroupContext) {
        return categories;
      }

      // General category
      const generalItems = [
        {
          id: 'general',
          label: this.$t('groups.tabs.general'),
          icon: 'mdi-cog-outline',
          route: `${this.settingsBasePath}/general`,
        },
      ];

      if (canAccessGroupAdmin) {
        generalItems.push({
          id: 'workspaces',
          label: this.$tc('global.teams', 2),
          icon: 'mdi-account-group-outline',
          route: `${this.settingsBasePath}/workspaces`,
          activePatterns: [
            `${this.settingsBasePath}/workspaces`,
            `/groups/${this.groupId}/workspace`,
            `/groups/${this.groupId}/new-workspace`,
          ],
        });
      }

      if (canAccessGroupAdminTech) {
        generalItems.push(
          {
            id: 'integrations',
            label: this.$t('integrations.title'),
            icon: 'mdi-connection',
            route: `${this.settingsBasePath}/integrations`,
          },
          {
            id: 'ai-features',
            label: this.$t('aiFeatures.title'),
            icon: 'mdi-robot-outline',
            route: `${this.settingsBasePath}/ai-features`,
            // The MCP clients are reached from its MCP access section.
            activePatterns: [
              `${this.settingsBasePath}/ai-features`,
              `${this.settingsBasePath}/mcp-clients`,
            ],
          }
        );
      }

      if (canAccessGroupAdmin) {
        // General, not Email Builder: the taxonomy is a cross-cutting concern —
        // CRM Governance will read it too — and it must stay reachable whether or
        // not the email metadata are switched on, so an admin can prepare a
        // company's typologies before enabling them.
        generalItems.push({
          id: 'taxonomy',
          label: this.$t('taxonomy.sidebarLabel'),
          icon: 'mdi-tag-multiple-outline',
          route: `${this.settingsBasePath}/taxonomy`,
        });
      }

      generalItems.push({
        id: 'users',
        label: this.$tc('global.user', 2),
        icon: 'mdi-account-outline',
        route: `${this.settingsBasePath}/users`,
        activePatterns: [
          `${this.settingsBasePath}/users`,
          `/groups/${this.groupId}/new-user`,
        ],
      });

      // The Company view's entry, for the admins of a company.
      if (activityEntry && activityEntry.category === 'general') {
        generalItems.push(activityItem);
      }

      categories.push({
        category: 'general',
        label: this.$t('settingsNav.categories.general'),
        items: generalItems,
      });

      // Email Builder category
      const emailBuilderItems = [];

      // First entry of the category: it holds the module's own configuration,
      // including the switch that turns the email metadata on, so it is where
      // someone looks first rather than the last line of the list.
      if (canAccessGroupAdmin) {
        emailBuilderItems.push({
          id: 'email-builder',
          label: this.$t('emailBuilderSettings.sidebarLabel'),
          icon: 'mdi-tune-variant',
          route: `${this.settingsBasePath}/email-builder`,
        });
      }

      if (this.canManagePlatform) {
        emailBuilderItems.push(
          {
            id: 'export-options',
            label: this.$t('exportOptions.title'),
            icon: 'mdi-package-down',
            route: `${this.settingsBasePath}/export-options`,
            superAdminOnly: true,
          },
          {
            id: 'templates',
            label: this.$tc('global.template', 2),
            icon: 'mdi-file-document-outline',
            route: `${this.settingsBasePath}/templates`,
            superAdminOnly: true,
            activePatterns: [
              `${this.settingsBasePath}/templates`,
              `/groups/${this.groupId}/new-template`,
              '/templates',
            ],
          },
          {
            id: 'mailings',
            label: this.$tc('global.mailing', 2),
            icon: 'mdi-email-outline',
            route: `${this.settingsBasePath}/mailings`,
            superAdminOnly: true,
          },
          {
            id: 'profiles',
            label: this.$tc('global.profile', 2),
            icon: 'mdi-send-outline',
            route: `${this.settingsBasePath}/profiles`,
            superAdminOnly: true,
            activePatterns: [
              `${this.settingsBasePath}/profiles`,
              `/groups/${this.groupId}/profiles`,
              `/groups/${this.groupId}/new-profile`,
            ],
          }
        );
      }

      if (canAccessGroupAdmin) {
        emailBuilderItems.push(
          {
            id: 'colors',
            label: this.$t('settingsNav.colors'),
            icon: 'mdi-palette-outline',
            route: `${this.settingsBasePath}/colors`,
          },
          {
            id: 'emails-groups',
            label: this.$tc('global.emailsGroups', 2),
            icon: 'mdi-email-multiple-outline',
            route: `${this.settingsBasePath}/emails-groups`,
            activePatterns: [
              `${this.settingsBasePath}/emails-groups`,
              `/groups/${this.groupId}/emails-groups`,
              `/groups/${this.groupId}/new-emails-group`,
            ],
          }
        );
      }

      if (canAccessGroupAdmin) {
        emailBuilderItems.push(
          {
            id: 'variables',
            label: this.$t('global.variables'),
            icon: 'mdi-code-braces',
            route: `${this.settingsBasePath}/variables`,
          },
          // A company admin sets the quality control of their own company
          // (ADR 0009).
          {
            id: 'quality',
            label: this.$t('qualitySettings.sidebarLabel'),
            icon: 'mdi-shield-check-outline',
            route: `${this.settingsBasePath}/quality`,
          }
        );
      }

      if (canAccessGroupAdminTech) {
        emailBuilderItems.push(
          {
            id: 'tracking',
            label: this.$t('trackingConfig.sidebarLabel'),
            icon: 'mdi-link-variant',
            route: `${this.settingsBasePath}/tracking`,
          },
          {
            id: 'feed-mappings',
            label: this.$t('feedMappings.title'),
            icon: 'mdi-rss',
            route: `${this.settingsBasePath}/feed-mappings`,
          }
        );
      }

      // Email Builder category - visible if:
      // - Super admin: always visible
      // - Group admin: only if module enabled
      const showEmailBuilder = isFlagEnabled(
        'enableEmailBuilder',
        { canManagePlatform: this.canManagePlatform },
        this.group
      );

      if (emailBuilderItems.length > 0 && showEmailBuilder) {
        categories.push({
          category: 'emailBuilder',
          label: this.$t('settingsNav.categories.emailBuilder'),
          items: emailBuilderItems,
        });
      }

      // CRM Intelligence category - visible only for super admin
      if (this.canManagePlatform) {
        categories.push({
          category: 'crmIntelligence',
          label: this.$t('settingsNav.categories.crmIntelligence'),
          items: [
            {
              id: 'crm-intelligence',
              label: this.$t('crmIntelligence.dashboards'),
              icon: 'mdi-chart-line',
              route: `${this.settingsBasePath}/crm-intelligence`,
              superAdminOnly: true,
            },
          ],
        });
      }

      return categories;
    },
  },
  methods: {
    isActive(item) {
      const path = this.$route.path;

      if (item.exact) {
        return path === item.route;
      }

      const patterns = item.activePatterns || [item.route];
      return patterns.some((p) => path === p || path.startsWith(p + '/'));
    },
  },
};
</script>

<style scoped>
.bs-sidebar-settings-list {
  height: 100%;
  display: flex;
  flex-direction: column;
  overflow: hidden;
}

.settings-list-header {
  padding: 12px 16px 8px;
  border-bottom: 1px solid #e0e0e0;
}

.settings-list-header__label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.5px;
  color: rgba(0, 0, 0, 0.6);
  text-transform: uppercase;
}

.settings-nav {
  overflow-y: auto;
  padding: 8px;
}

.settings-category-label {
  font-size: 10px;
  font-weight: 600;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #757575;
  padding: 12px 12px 6px;
}

.settings-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 12px;
  border-radius: 4px;
  text-decoration: none;
  color: rgba(0, 0, 0, 0.87);
  transition: background-color 0.15s ease;
  margin: 1px 0;
}

.settings-item:hover {
  background-color: rgba(0, 0, 0, 0.04);
}

.settings-item--active {
  background-color: rgba(0, 172, 220, 0.1);
  color: var(--v-accent-base);
  font-weight: 500;
}

.settings-item__icon {
  flex-shrink: 0;
  color: inherit !important;
}

.settings-item__icon--lucide {
  width: 18px;
  height: 18px;
}

.settings-item__label {
  font-size: 13px;
  flex: 1;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

/* Right-aligned shield indicator on super-admin-only entries — matches the
   legacy BsGroupSettingsNav indicator. */
.settings-item__super-admin {
  display: inline-flex;
  align-items: center;
  flex-shrink: 0;
  color: var(--v-accent-base);
}

.settings-item--active .settings-item__super-admin {
  color: var(--v-accent-base);
}
</style>
