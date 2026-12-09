<script>
/**
 * Home page - redirects to the first enabled module
 *
 * Module priority:
 * 1. Email Builder (mailings)
 * 2. CRM Intelligence
 *
 * If no modules are enabled, shows the Email Builder placeholder
 */
import MailingsPage from '~/routes/mailings/index.vue';
import { USER, CAN, IS_BOOTSTRAP_ACCOUNT, MODULES_GROUP } from '~/store/user';
import { CAPABILITIES } from '../../shared/access/roles.js';
import { activityLandingRoute } from '~/helpers/activity.js';

export default {
  ...MailingsPage,
  middleware({ store, redirect, query }) {
    // A super admin and the bootstrap account land on the Activity page (the
    // Platform view, ADR 0030), unless the link opens a folder or a workspace
    // (`?fid=`, `?wid=`: an old link, the editor's back arrow), which keeps
    // going to the emails below. The bootstrap account has no module to work
    // in and goes to the settings, which hold that page, if it cannot read it.
    const opensFolder = Boolean(query && (query.fid || query.wid));
    const landing = activityLandingRoute(store.getters[`${USER}/${CAN}`]);
    if (landing && !opensFolder) return redirect(landing);
    if (store.getters[`${USER}/${IS_BOOTSTRAP_ACCOUNT}`]) {
      return redirect('/groups');
    }

    const group = store.getters[`${USER}/${MODULES_GROUP}`];

    // Check module activation status (default to true for backward compatibility)
    const isEmailBuilderEnabled = group?.enableEmailBuilder !== false;
    const isCrmIntelligenceEnabled = group?.enableCrmIntelligence === true;

    // Redirect to first enabled module:
    // Priority: Email Builder > CRM Intelligence
    // Preserve the query string (e.g. ?fid=/?wid= when landing on `/` from an
    // old link or the editor back arrow) so the workspace tree opens on the
    // right folder/workspace instead of an empty page.
    if (isEmailBuilderEnabled) {
      return redirect('/mailings', query);
    }

    if (isCrmIntelligenceEnabled) {
      return redirect('/crm-intelligence', query);
    }

    // No module enabled: a super admin opens the group's settings, anyone else
    // gets the Email Builder placeholder.
    const can = store.getters[`${USER}/${CAN}`];
    if (can(CAPABILITIES.PLATFORM_MANAGE) && group?.id) {
      return redirect(`/groups/${group.id}/settings/general`);
    }
  },
};
</script>
