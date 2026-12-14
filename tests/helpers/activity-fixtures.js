'use strict';

/**
 * Shared fixture of the Activity acceptance tests (epic #1642, ADR 0030).
 *
 * Two companies, a few emails, templates, custom blocks and sign-ins spread
 * over four months, with two dates chosen on purpose: an instant that is
 * still February in UTC but already March in Europe/Paris, and one that is
 * still March in UTC but already April. The expected figures below are
 * counted by hand from this data, never computed by the code under test.
 */

const COMPANY_A = '507f1f77bcf86cd799439a01';
const COMPANY_B = '507f1f77bcf86cd799439b01';

const USER_A1 = '507f1f77bcf86cd799439a11';
const USER_A2 = '507f1f77bcf86cd799439a12';
const USER_A3 = '507f1f77bcf86cd799439a13';
const USER_B1 = '507f1f77bcf86cd799439b11';

const TEMPLATE_A1 = '507f1f77bcf86cd799439a21';
const TEMPLATE_A2 = '507f1f77bcf86cd799439a22';
const TEMPLATE_B1 = '507f1f77bcf86cd799439b21';

const d = (iso) => new Date(iso);

const COMPANIES = [
  { _id: COMPANY_A, name: 'Company A', status: 'active' },
  { _id: COMPANY_B, name: 'Company B', status: 'inactive' },
];

const MAILINGS = [
  {
    _id: 'm1',
    _company: COMPANY_A,
    _user: USER_A1,
    _wireframe: TEMPLATE_A1,
    name: 'January news',
    createdAt: d('2026-01-15T10:00:00Z'),
  },
  // 23:30 UTC on 28 February is 00:30 on 1 March in Paris: March.
  {
    _id: 'm2',
    _company: COMPANY_A,
    _user: USER_A2,
    _wireframe: TEMPLATE_A1,
    name: 'Late February',
    createdAt: d('2026-02-28T23:30:00Z'),
  },
  {
    _id: 'm3',
    _company: COMPANY_A,
    _user: USER_A1,
    _wireframe: TEMPLATE_A2,
    name: 'Mid March',
    createdAt: d('2026-03-10T09:00:00Z'),
  },
  // 22:30 UTC on 31 March is 00:30 on 1 April in Paris (summer time): April.
  {
    _id: 'm4',
    _company: COMPANY_A,
    _user: USER_A1,
    _wireframe: TEMPLATE_A2,
    name: 'Early April',
    createdAt: d('2026-03-31T22:30:00Z'),
  },
  {
    _id: 'm5',
    _company: COMPANY_A,
    _user: USER_A2,
    _wireframe: TEMPLATE_A1,
    name: 'April news',
    createdAt: d('2026-04-02T08:00:00Z'),
  },
  {
    _id: 'm6',
    _company: COMPANY_B,
    _user: USER_B1,
    _wireframe: TEMPLATE_B1,
    name: 'Other company',
    createdAt: d('2026-03-12T11:00:00Z'),
  },
  // No company: ignored by every figure (ADR 0030).
  {
    _id: 'm7',
    _company: null,
    _user: null,
    _wireframe: null,
    name: 'Orphan',
    createdAt: d('2026-03-12T11:00:00Z'),
  },
];

const TEMPLATES = [
  {
    _id: TEMPLATE_A1,
    _company: COMPANY_A,
    name: 'Newsletter',
    createdAt: d('2026-01-05T10:00:00Z'),
  },
  {
    _id: TEMPLATE_A2,
    _company: COMPANY_A,
    name: 'Promo',
    createdAt: d('2026-03-20T10:00:00Z'),
  },
  {
    _id: TEMPLATE_B1,
    _company: COMPANY_B,
    name: 'Other template',
    createdAt: d('2026-03-01T10:00:00Z'),
  },
];

// `_group` is the company, as in the personalized blocks schema.
const CUSTOM_BLOCKS = [
  {
    _id: 'b1',
    _group: COMPANY_A,
    _user: USER_A3,
    _template: TEMPLATE_A1,
    name: 'Hero',
    createdAt: d('2026-03-02T10:00:00Z'),
  },
  {
    _id: 'b2',
    _group: COMPANY_A,
    _template: TEMPLATE_A2,
    name: 'Footer',
    createdAt: d('2026-03-03T10:00:00Z'),
  },
  {
    _id: 'b3',
    _group: COMPANY_A,
    _user: USER_A3,
    _template: TEMPLATE_A1,
    name: 'Banner',
    createdAt: d('2026-04-01T10:00:00Z'),
  },
  {
    _id: 'b4',
    _group: COMPANY_B,
    _user: USER_B1,
    _template: TEMPLATE_B1,
    name: 'Other block',
    createdAt: d('2026-03-04T10:00:00Z'),
  },
];

// Comments and review decisions: whoever writes one is active (ADR 0030).
const COMMENTS = [
  {
    _author: USER_A3,
    _company: COMPANY_A,
    createdAt: d('2026-02-10T09:00:00Z'),
  },
  // 22:30 UTC on 31 March is already April in Paris.
  {
    _author: USER_A2,
    _company: COMPANY_A,
    decision: 'approved',
    createdAt: d('2026-03-31T22:30:00Z'),
  },
  // Deleted: it disappears from the figures.
  {
    _author: USER_A3,
    _company: COMPANY_A,
    isDeleted: true,
    createdAt: d('2026-01-20T09:00:00Z'),
  },
  {
    _author: USER_B1,
    _company: COMPANY_B,
    createdAt: d('2026-03-03T09:00:00Z'),
  },
];

const SIGN_IN_EVENTS = [
  { _user: USER_A1, _company: COMPANY_A, createdAt: d('2026-03-01T08:00:00Z') },
  { _user: USER_A1, _company: COMPANY_A, createdAt: d('2026-03-05T08:00:00Z') },
  { _user: USER_A1, _company: COMPANY_A, createdAt: d('2026-03-09T08:00:00Z') },
  { _user: USER_A2, _company: COMPANY_A, createdAt: d('2026-03-06T08:00:00Z') },
  // 23:30 UTC on 28 February: March in Paris.
  { _user: USER_A3, _company: COMPANY_A, createdAt: d('2026-02-28T23:30:00Z') },
  { _user: USER_A1, _company: COMPANY_A, createdAt: d('2026-04-02T08:00:00Z') },
  { _user: USER_B1, _company: COMPANY_B, createdAt: d('2026-03-12T08:00:00Z') },
];

// What the figures of company A are, counted by hand, in Europe/Paris months.
const EXPECTED_A = {
  emails: { '2026-01': 1, '2026-02': 0, '2026-03': 2, '2026-04': 2 },
  templates: { '2026-01': 1, '2026-02': 0, '2026-03': 1, '2026-04': 0 },
  // Templates available now: Newsletter and Promo, whatever their date.
  templatesAvailable: 2,
  customBlocks: { '2026-01': 0, '2026-02': 0, '2026-03': 2, '2026-04': 1 },
  // Distinct users with a sign-in, an email, a custom block or a comment in
  // the month (the union, one each): January A1 (email); February A3 (comment);
  // March A1, A2 and A3 (sign-ins; A1 and A2 also made emails, A3 a block);
  // April A1 (sign-in, email), A2 (email, and the comment of 22:30 UTC on 31
  // March) and A3 (block).
  activeUsers: { '2026-01': 1, '2026-02': 1, '2026-03': 3, '2026-04': 3 },
};

// The emails of company A made from each template, by Paris month.
const EXPECTED_A_BY_TEMPLATE = {
  [TEMPLATE_A1]: { '2026-01': 1, '2026-02': 0, '2026-03': 1, '2026-04': 1 },
  [TEMPLATE_A2]: { '2026-01': 0, '2026-02': 0, '2026-03': 1, '2026-04': 1 },
};

const EXPECTED_B = {
  emails: { '2026-03': 1 },
  templates: { '2026-03': 1 },
  templatesAvailable: 1,
  customBlocks: { '2026-03': 1 },
  activeUsers: { '2026-03': 1 },
};

const ROLES = {
  SUPER_ADMIN: 'super_admin',
  GROUP_ADMIN_TECH: 'company_admin_tech',
  GROUP_ADMIN: 'company_admin',
  REGULAR_USER: 'regular_user',
  WRITER: 'writer',
  REVIEWER: 'reviewer',
};

// What passport puts on `req.user`, one per role, all in company A; the
// bootstrap account has no role and no company.
const requestUserOf = (role) => ({
  id: `${role}-id`,
  _id: `${role}-id`,
  role,
  _company: COMPANY_A,
});
// Its id is the configured one: the account is told by that id (ADR 0002).
const BOOTSTRAP_ACCOUNT = {
  id: require('../../packages/server/node.config.js').admin.id,
  name: 'admin',
};

module.exports = {
  COMPANY_A,
  COMPANY_B,
  USER_A1,
  USER_A2,
  USER_A3,
  USER_B1,
  TEMPLATE_A1,
  TEMPLATE_A2,
  TEMPLATE_B1,
  COMPANIES,
  MAILINGS,
  TEMPLATES,
  CUSTOM_BLOCKS,
  COMMENTS,
  SIGN_IN_EVENTS,
  EXPECTED_A,
  EXPECTED_A_BY_TEMPLATE,
  EXPECTED_B,
  ROLES,
  requestUserOf,
  BOOTSTRAP_ACCOUNT,
};
