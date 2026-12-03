import * as pageAcl from '~/helpers/pages-acls.js';
import { isReturnPath } from '../../shared/access/return-path.js';
import { activityLandingRoute } from '~/helpers/activity.js';
import { USER, IS_CONNECTED, CAN, IS_BOOTSTRAP_ACCOUNT } from '~/store/user';

function flattenMeta(acc, meta) {
  return { ...acc, ...meta };
}

export default async function authMiddleware(nuxtContext) {
  const { store, redirect, route } = nuxtContext;
  const isConnected = store.getters[`${USER}/${IS_CONNECTED}`];
  const can = store.getters[`${USER}/${CAN}`];
  const meta = route.meta.reduce(flattenMeta, {});

  // A signed-in user has nothing to do on the sign-in pages: whoever reads the
  // Platform view goes to the Activity page, the bootstrap account otherwise to
  // the settings, anyone else home.
  if (pageAcl.isNoSessionPage(meta.acl) && isConnected) {
    const landing = activityLandingRoute(can);
    if (landing) return redirect(landing);
    if (store.getters[`${USER}/${IS_BOOTSTRAP_ACCOUNT}`]) {
      return redirect('/groups');
    }
    return redirect('/');
  }

  if (pageAcl.isPageGranted(meta.acl, { isConnected, can })) return;

  // The consent page of a connected application is where the login sends
  // the user back (ADR 0012).
  if (!isConnected && isReturnPath(route.path)) {
    return redirect('/account/login', { next: route.path });
  }
  return redirect('/account/login');
}
