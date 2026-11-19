'use strict';

// The rights of the Activity page (epic #1642, ADR 0030). The per-role matrix
// of the two capabilities lives in roles.test.js, which requires one row per
// capability; this file holds what is specific to the Activity capabilities.

const {
  ROLES,
  CAPABILITIES,
  roleCan,
  capabilitiesOfRole,
} = require('../../../packages/shared/access/roles.js');

const { GROUP_ADMIN_TECH, GROUP_ADMIN, REGULAR_USER, WRITER, REVIEWER } = ROLES;

describe('the Activity capability matrix', () => {
  it('names the two capabilities', () => {
    expect(CAPABILITIES.ACTIVITY_READ).toBe('activity.read');
    expect(CAPABILITIES.ACTIVITY_READ_PLATFORM).toBe('activity.read-platform');
  });

  it('gives a regular user, a writer and a reviewer no Activity right', () => {
    [REGULAR_USER, WRITER, REVIEWER].forEach((role) => {
      const held = capabilitiesOfRole(role);
      expect(held).not.toContain('activity.read');
      expect(held).not.toContain('activity.read-platform');
    });
  });

  it('keeps the platform view out of a company admin and a tech admin', () => {
    expect(roleCan(GROUP_ADMIN, 'activity.read-platform')).toBe(false);
    expect(roleCan(GROUP_ADMIN_TECH, 'activity.read-platform')).toBe(false);
  });

  it('is not tied to group.manage nor platform.manage', () => {
    // A later read-only role must be able to hold Activity without admin
    // rights: the two sets are independent lists (ADR 0030, options).
    expect(CAPABILITIES.ACTIVITY_READ).not.toBe(CAPABILITIES.GROUP_MANAGE);
    expect(CAPABILITIES.ACTIVITY_READ_PLATFORM).not.toBe(
      CAPABILITIES.PLATFORM_MANAGE
    );
  });

  it('holds the bootstrap account to every capability, Activity included', () => {
    const permissions = require('../../../packages/server/account/permissions.js');
    const bootstrap = {
      id: require('../../../packages/server/node.config.js').admin.id,
    };
    expect(permissions.can(bootstrap, 'activity.read')).toBe(true);
    expect(permissions.can(bootstrap, 'activity.read-platform')).toBe(true);
  });

  it('sends the capabilities with the user, so the UI compares no role', () => {
    const permissions = require('../../../packages/server/account/permissions.js');
    const payload = permissions.withCapabilities({
      id: 'u',
      role: GROUP_ADMIN,
    });
    expect(payload.capabilities).toContain('activity.read');
    expect(payload.capabilities).not.toContain('activity.read-platform');
  });
});
