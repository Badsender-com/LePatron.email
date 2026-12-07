'use strict';

const { Schema } = require('mongoose');
const createError = require('http-errors');
const { ObjectId } = Schema.Types;
const { UserModel } = require('../../constant/model.names.js');
const { GuardRecordSchema } = require('./guard-record.schema.js');
const { UsageChangeSchema } = require('./usage-change.schema.js');
const { parseSections } = require('../services/expertise-parser.service.js');
const {
  SkillCategoryValues,
  SkillStatuses,
  SkillStatusValues,
  AudienceValues,
  SkillIdRegex,
  MaxSkillIdLength,
} = require('../constant/skill-constants.js');
const { newItemAudience } = require('../services/audience.js');
const { followFields } = require('./follow-fields.js');
const { versionSourcesField } = require('./version-source.schema.js');
const { audienceHistoryFields } = require('./audience-change.schema.js');

const SectionSchema = new Schema(
  {
    id: { type: String, required: true },
    title: { type: String, default: '' },
    position: { type: Number, required: true },
  },
  { _id: false }
);

const VersionStatusValues = ['DRAFT', 'ACTIVE', 'ARCHIVED'];

const ExpertiseVersionSchema = new Schema(
  {
    versionMajor: { type: Number, required: true, min: 1 },
    versionMinor: { type: Number, required: true, default: 0, min: 0 },
    status: {
      type: String,
      enum: VersionStatusValues,
      default: 'DRAFT',
    },
    body: { type: String, default: '' },
    examplesGood: { type: [String], default: [] },
    examplesBad: { type: [String], default: [] },
    ...versionSourcesField,
    sections: { type: [SectionSchema], default: [] },
    changelog: { type: String, default: '' },
    releaseNotes: { type: String, default: '' },
    createdAt: { type: Date, default: Date.now },
    createdBy: { type: ObjectId, ref: UserModel },
    // Who wrote it, by name, on a version a follow of production brought
    // (ADR 0031): the copy holds no account of production.
    authorName: { type: String },
    updatedAt: { type: Date, default: Date.now },
    updatedBy: { type: ObjectId, ref: UserModel },
    activatedAt: { type: Date, default: null },
    // When it arrived here as a version published elsewhere, by a follow
    // or an import (ADR 0031): received, not published here, so no catalog
    // change tells of it.
    receivedAt: { type: Date },
    // When a follow of production brought it (ADR 0019): unset on a version
    // written on this instance.
    followedAt: { type: Date },
    guardHistory: { type: [GuardRecordSchema], default: [] },
    // The retex this draft addresses (ADR 0021), closed when it is published.
    retexIds: { type: [String], default: [] },
  },
  { _id: false }
);

const ActiveVersionSchema = new Schema(
  {
    major: { type: Number, default: null },
    minor: { type: Number, default: 0 },
  },
  { _id: false }
);

const ExpertiseSchema = new Schema(
  {
    expertiseId: {
      type: String,
      required: true,
      unique: true,
      maxlength: MaxSkillIdLength,
      match: [SkillIdRegex, 'expertiseId must match ^[a-z0-9._-]+$'],
    },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    // What it is for, one sentence written for a person; required to open
    // it to every company (ADR 0031). Not the description, which tells an
    // assistant when to use it.
    pitch: { type: String, default: '' },
    category: {
      type: String,
      enum: SkillCategoryValues,
      required: true,
    },
    scope: { type: [String], default: [] },
    // Transversal expertise is loaded whatever the requested scope (e.g. a
    // brand voice), but stays filtered by categories / emailType / language —
    // "transversal" crosses PERIMETERS, never categories. An empty scope that
    // is NOT transversal matches no filtered query (cf. findApplicable):
    // forgetting to set a scope becomes visible instead of silently global.
    // The backend tolerates scope + isTransversal coexisting; the flag wins
    // over the scope (the UI disables/clears scope when it is checked).
    isTransversal: { type: Boolean, default: false },
    appliesToEmailTypes: { type: [String], default: [] },
    appliesToLanguages: { type: [String], default: [] },
    owner: { type: ObjectId, ref: UserModel },
    status: {
      type: String,
      enum: SkillStatusValues,
      default: SkillStatuses.DRAFT,
    },
    // No audience on a document written before audiences: it waits for the
    // migration, closed to the clients (services/audience.js).
    audience: {
      type: String,
      enum: AudienceValues,
      default: newItemAudience,
    },
    ...followFields(),
    ...audienceHistoryFields(),
    activeVersion: {
      type: ActiveVersionSchema,
      default: () => ({ major: null, minor: 0 }),
    },
    versions: { type: [ExpertiseVersionSchema], default: [] },
    // What changed a feature's use of it without a new version (ADR 0019).
    usageHistory: { type: [UsageChangeSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

ExpertiseSchema.index({ category: 1 });
ExpertiseSchema.index({ scope: 1 });
// findApplicable reads this on every filtered query (scope OR isTransversal).
ExpertiseSchema.index({ isTransversal: 1 });
ExpertiseSchema.index({ appliesToEmailTypes: 1 });
ExpertiseSchema.index({ status: 1 });

// How a section is written, said with a refusal so that whoever wrote the
// body, a person or an assistant, can fix it.
const SECTION_CONVENTION =
  'Each section is a level-2 heading "## [section-id] Title", its id in lowercase letters, digits and hyphens, once per expertise.';

/**
 * Auto-derive the `sections[]` index from the Markdown body on each save.
 * Hard errors (invalid slug, duplicates) abort the save, as a request error
 * whose message is meant to be shown (400).
 */
ExpertiseSchema.pre('validate', function preValidate(next) {
  for (const version of this.versions || []) {
    const label = `${version.versionMajor}.${version.versionMinor}`;
    const { sections, errors } = parseSections(version.body || '');
    if (errors.length > 0) {
      return next(
        createError(
          400,
          `Expertise version ${label}: ${errors.join(
            '; '
          )}. ${SECTION_CONVENTION}`
        )
      );
    }
    version.sections = sections;
  }
  next();
});

module.exports = ExpertiseSchema;
