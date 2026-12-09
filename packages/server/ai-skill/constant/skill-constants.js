'use strict';

const {
  STATUSES,
  STATUS_VALUES,
  SKILL_NATURES,
  SKILL_NATURE_VALUES,
  AUDIENCES,
  AUDIENCE_VALUES,
  MAX_CONSUMED_EXPERTISES,
} = require('../../../shared/ai-skill/constants.js');

const SkillCategories = Object.freeze({
  REDACTION: 'redaction',
  QC: 'qc',
  DESIGN: 'design',
  HTML_INTEGRATION: 'html_integration',
  DELIVERABILITY: 'deliverability',
  TRANSLATION: 'translation',
  OTHER: 'other',
});

const SkillCategoryValues = Object.values(SkillCategories);

// The statuses, the nature of a skill and the audience of a skill or an
// expertise (ADR 0013), with the back office
// (packages/shared/ai-skill/constants.js).
const SkillStatuses = STATUSES;
const SkillStatusValues = [...STATUS_VALUES];
const SkillNatures = SKILL_NATURES;
const SkillNatureValues = [...SKILL_NATURE_VALUES];
const Audiences = AUDIENCES;
const AudienceValues = [...AUDIENCE_VALUES];

const InvocationStatuses = Object.freeze({
  SUCCESS: 'SUCCESS',
  VALIDATION_ERROR: 'VALIDATION_ERROR',
  PROVIDER_ERROR: 'PROVIDER_ERROR',
  TIMEOUT: 'TIMEOUT',
  CANCELLED: 'CANCELLED',
  CONFIG_ERROR: 'CONFIG_ERROR',
});

const InvocationStatusValues = Object.values(InvocationStatuses);

const SkillIdRegex = /^[a-z0-9._-]+$/;
const SectionIdRegex = /^[a-z0-9-]+$/;
const MaxSkillIdLength = 100;
const MaxConsumedExpertises = MAX_CONSUMED_EXPERTISES;
const DefaultLogRetentionDays = 30;
// NB: the retention bounds (7/365 days) live as literals on
// Group.logRetentionDays (group.schema.js) — single source of truth there.

// The usage skill's name (ADR 0034, ADR 0038): no skill of the catalog, and
// reserved, so that none ever hides it.
const UsageSkillId = 'using-lepatron';
// Every skillId that gives the usage skill's name once installed, where a dot
// or an underscore reads as a hyphen (mcp-installed-skills.js).
const ReservedSkillIdRegex = /^using[-._]lepatron$/;
const isReservedSkillId = (skillId) =>
  ReservedSkillIdRegex.test(String(skillId));

module.exports = {
  UsageSkillId,
  ReservedSkillIdRegex,
  isReservedSkillId,
  SkillCategoryValues,
  Audiences,
  AudienceValues,
  SkillNatures,
  SkillNatureValues,
  SkillStatuses,
  SkillStatusValues,
  InvocationStatuses,
  InvocationStatusValues,
  SkillIdRegex,
  SectionIdRegex,
  MaxSkillIdLength,
  MaxConsumedExpertises,
  DefaultLogRetentionDays,
};
