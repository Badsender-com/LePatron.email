'use strict';

// The rights matrix, written out: changing what a role may do changes this
// table, in the same review. Read a row as "these roles, and only these, have
// the capability".

const {
  ROLES,
  CAPABILITIES,
  ALL_CAPABILITIES,
  assertCapability,
  capabilitiesOfRole,
  roleCan,
  isRoleWithin,
} = require('../../../packages/shared/access/roles.js');

const {
  SUPER_ADMIN,
  GROUP_ADMIN_TECH,
  GROUP_ADMIN,
  REGULAR_USER,
  WRITER,
  REVIEWER,
} = ROLES;

const EVERY_ROLE = [
  SUPER_ADMIN,
  GROUP_ADMIN_TECH,
  GROUP_ADMIN,
  REGULAR_USER,
  WRITER,
  REVIEWER,
];
const AUTHORS = [SUPER_ADMIN, GROUP_ADMIN_TECH, GROUP_ADMIN, REGULAR_USER];

const MATRIX = {
  [CAPABILITIES.PLATFORM_MANAGE]: [SUPER_ADMIN],
  [CAPABILITIES.GROUP_MANAGE]: [SUPER_ADMIN, GROUP_ADMIN_TECH, GROUP_ADMIN],
  [CAPABILITIES.GROUP_MANAGE_TECH]: [SUPER_ADMIN, GROUP_ADMIN_TECH],
  [CAPABILITIES.MAILING_CREATE]: AUTHORS,
  [CAPABILITIES.MAILING_ORGANIZE]: [...AUTHORS, WRITER],
  [CAPABILITIES.MAILING_DELETE]: AUTHORS,
  [CAPABILITIES.MAILING_EDIT_CONTENT]: [...AUTHORS, WRITER],
  [CAPABILITIES.MAILING_EDIT_STRUCTURE]: AUTHORS,
  [CAPABILITIES.MAILING_EDIT_STYLE]: AUTHORS,
  [CAPABILITIES.MAILING_COMMENT]: EVERY_ROLE,
  [CAPABILITIES.MAILING_IGNORE_QUALITY]: AUTHORS,
  // ADR 0020: the reviewer and the admins, not who designs the email.
  [CAPABILITIES.MAILING_APPROVE]: [
    SUPER_ADMIN,
    GROUP_ADMIN_TECH,
    GROUP_ADMIN,
    REVIEWER,
  ],
  [CAPABILITIES.MAILING_SEND_TEST]: EVERY_ROLE,
  [CAPABILITIES.MAILING_EXPORT]: EVERY_ROLE,
  [CAPABILITIES.FOLDER_MANAGE]: [...AUTHORS, WRITER],
  [CAPABILITIES.FOLDER_DELETE]: AUTHORS,
  // ADR 0004, amendment of 2026-11-30: whoever writes an email, not the
  // reviewer, who reads the gallery only.
  [CAPABILITIES.GALLERY_MANAGE]: [...AUTHORS, WRITER],
  [CAPABILITIES.BLOCK_LIBRARY_ADD]: AUTHORS,
  // The Activity page (ADR 0030): the company view for the admins, the
  // platform view for the super admin alone.
  [CAPABILITIES.ACTIVITY_READ]: [SUPER_ADMIN, GROUP_ADMIN_TECH, GROUP_ADMIN],
  [CAPABILITIES.ACTIVITY_READ_PLATFORM]: [SUPER_ADMIN],
  [CAPABILITIES.BLOCK_LIBRARY_MANAGE]: [
    SUPER_ADMIN,
    GROUP_ADMIN_TECH,
    GROUP_ADMIN,
  ],
  [CAPABILITIES.BLOCK_COMPOSE]: AUTHORS,
};

describe('the rights matrix', () => {
  it('has a row for every capability, and no other', () => {
    expect(Object.keys(MATRIX).sort()).toEqual([...ALL_CAPABILITIES].sort());
  });

  it('covers every role of the product', () => {
    expect([...EVERY_ROLE].sort()).toEqual(Object.values(ROLES).sort());
  });

  describe.each(Object.entries(MATRIX))('%s', (capability, granted) => {
    it.each(EVERY_ROLE)('for %s', (role) => {
      expect(roleCan(role, capability)).toBe(granted.includes(role));
    });
  });
});

describe('a right that is not granted is refused', () => {
  it('gives an unknown role nothing', () => {
    expect(capabilitiesOfRole('owner')).toEqual([]);
    expect(capabilitiesOfRole(undefined)).toEqual([]);
    expect(roleCan('owner', CAPABILITIES.MAILING_COMMENT)).toBe(false);
  });

  it('reads nothing from the prototype', () => {
    expect(capabilitiesOfRole('constructor')).toEqual([]);
    expect(capabilitiesOfRole('__proto__')).toEqual([]);
  });

  it('throws on a misspelt capability instead of refusing everyone', () => {
    expect(() => roleCan(REGULAR_USER, 'mailing.edit-structre')).toThrow(
      'Unknown capability: mailing.edit-structre'
    );
    expect(() => assertCapability(undefined)).toThrow();
  });

  it('cannot be widened at runtime', () => {
    expect(Object.isFrozen(capabilitiesOfRole(REVIEWER))).toBe(true);
    expect(Object.isFrozen(ROLES)).toBe(true);
    expect(Object.isFrozen(CAPABILITIES)).toBe(true);
  });
});

describe('isRoleWithin: nobody hands out more than they hold', () => {
  const own = (role) => capabilitiesOfRole(role);

  it.each([
    [GROUP_ADMIN, GROUP_ADMIN, true],
    [GROUP_ADMIN, REGULAR_USER, true],
    [GROUP_ADMIN, WRITER, true],
    [GROUP_ADMIN, REVIEWER, true],
    [GROUP_ADMIN, GROUP_ADMIN_TECH, false],
    [GROUP_ADMIN, SUPER_ADMIN, false],
    [GROUP_ADMIN_TECH, GROUP_ADMIN_TECH, true],
    [GROUP_ADMIN_TECH, GROUP_ADMIN, true],
    [GROUP_ADMIN_TECH, SUPER_ADMIN, false],
    [SUPER_ADMIN, SUPER_ADMIN, true],
  ])('a %s and a %s: %s', (actor, role, expected) => {
    expect(isRoleWithin(role, own(actor))).toBe(expected);
  });

  // The lists are no longer nested from the reviewer up (ADR 0020): an admin
  // must still hold every right of the roles below, or could no longer give
  // them nor manage their accounts.
  it.each([GROUP_ADMIN, GROUP_ADMIN_TECH])(
    'a %s holds every right of the roles below',
    (admin) => {
      [REGULAR_USER, WRITER, REVIEWER].forEach((role) => {
        expect(isRoleWithin(role, own(admin))).toBe(true);
      });
    }
  );

  it('refuses an unknown role, though it holds nothing', () => {
    expect(isRoleWithin('owner', ALL_CAPABILITIES)).toBe(false);
  });
});
