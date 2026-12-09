'use strict';

const { Schema } = require('mongoose');
const createError = require('http-errors');
const { ObjectId, Mixed } = Schema.Types;
const { UserModel } = require('../../constant/model.names.js');
const ERROR_CODES = require('../../constant/error-codes.js');
const { GuardRecordSchema } = require('./guard-record.schema.js');
const { UsageChangeSchema } = require('./usage-change.schema.js');
const { hasSchema } = require('../schemas');
const {
  SkillCategoryValues,
  SkillStatuses,
  SkillStatusValues,
  AudienceValues,
  SkillNatures,
  SkillNatureValues,
  SkillIdRegex,
  MaxSkillIdLength,
  isReservedSkillId,
} = require('../constant/skill-constants.js');
const { newItemAudience } = require('../services/audience.js');
const { followFields } = require('./follow-fields.js');
const { versionSourcesField } = require('./version-source.schema.js');
const { pitchField } = require('./pitch-field.js');
const { audienceHistoryFields } = require('./audience-change.schema.js');

const INPUT_PLACEHOLDER_REGEX = /\{\{\s*input\b[^}]*\}\}/;

const TestCaseSchema = new Schema(
  {
    name: { type: String, required: true },
    input: { type: Mixed, required: true },
    expectedOutput: { type: Mixed },
    notes: { type: String },
  },
  { _id: false }
);

const ModelHintsSchema = new Schema(
  {
    temperature: { type: Number },
    maxTokens: { type: Number },
    topP: { type: Number },
    // For a reasoning model: how long it thinks. Unset, the feature decides.
    reasoningEffort: {
      type: String,
      enum: ['minimal', 'low', 'medium', 'high'],
    },
  },
  { _id: false }
);

const VersionStatusValues = ['DRAFT', 'ACTIVE', 'ARCHIVED'];

const SkillVersionSchema = new Schema(
  {
    versionMajor: { type: Number, required: true, min: 1 },
    versionMinor: { type: Number, required: true, default: 0, min: 0 },
    status: {
      type: String,
      enum: VersionStatusValues,
      default: 'DRAFT',
    },
    // What the skill is while this version is active (ADR 0013): a feature
    // skill, or a task skill. Changing it is publishing a version of the
    // other nature; the version it replaces keeps its own.
    nature: {
      type: String,
      enum: SkillNatureValues,
      default: SkillNatures.FEATURE,
    },
    systemPrompt: { type: String, default: '' },
    skillBody: { type: String, default: '' },
    inputTemplate: { type: String, default: '' },
    // Schemas live at the version level (editable while DRAFT, frozen once
    // ACTIVE/ARCHIVED — same rule as prompts). Empty on a fresh draft; the
    // activation gate requires them to be set before publishing.
    inputSchemaId: { type: String, default: '' },
    // A task skill's procedure, and the expertises it consumes, in the order
    // it reads them (ADR 0013). Empty on a feature skill.
    procedure: { type: String, default: '' },
    consumedExpertiseIds: { type: [String], default: [] },
    outputSchemaId: { type: String, default: '' },
    modelHints: { type: ModelHintsSchema, default: () => ({}) },
    changelog: { type: String, default: '' },
    releaseNotes: { type: String, default: '' },
    ...versionSourcesField,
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
    testCases: { type: [TestCaseSchema], default: [] },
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

const LePatronSkillSchema = new Schema(
  {
    skillId: {
      type: String,
      required: [true, 'skillId is required'],
      unique: true,
      maxlength: MaxSkillIdLength,
      match: [SkillIdRegex, 'skillId must match ^[a-z0-9._-]+$'],
      // The usage skill's name, whichever way a skill comes in: created,
      // imported, followed or copied (ADR 0038).
      validate: {
        validator: (skillId) => !isReservedSkillId(skillId),
        message: ERROR_CODES.SKILL_ID_RESERVED,
      },
    },
    title: { type: String, required: true },
    description: { type: String, default: '' },
    ...pitchField,
    category: {
      type: String,
      enum: SkillCategoryValues,
      required: true,
    },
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
    // A feature skill reaches assistants only when marked so (ADR 0013); a
    // task skill always does, within its audience. Read only while the active
    // version is a feature skill's.
    servedToAssistants: { type: Boolean, default: false },
    ...followFields(),
    ...audienceHistoryFields(),
    activeVersion: {
      type: ActiveVersionSchema,
      default: () => ({ major: null, minor: 0 }),
    },
    versions: { type: [SkillVersionSchema], default: [] },
    // What changed a feature's use of it without a new version (ADR 0019).
    usageHistory: { type: [UsageChangeSchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

LePatronSkillSchema.index({ category: 1 });
LePatronSkillSchema.index({ status: 1 });

/**
 * Validation hook:
 * - On the active version alone: if schemas are set, ensure inputSchemaId /
 *   outputSchemaId exist in the zod registry. A draft may name a schema the
 *   code does not hold yet: production writes a feature skill before the
 *   code that calls it ships (ADR 0019), and its publication is refused
 *   until it does (skill.service.js). An archived version serves nothing:
 *   one that names a schema since removed from the code is kept as it is,
 *   and the item still follows production and imports.
 * - Ensure `{{input.*}}` placeholders never appear outside `inputTemplate`
 *   (prompt-injection guard — see PLAN §4.4).
 * Either refuses the save as a request error whose message is meant to be
 * shown (400), for whoever wrote the version, a person or an assistant.
 */
LePatronSkillSchema.pre('validate', function preValidate(next) {
  for (const version of this.versions || []) {
    const label = `${version.versionMajor}.${version.versionMinor}`;
    const active = version.status === SkillStatuses.ACTIVE;
    if (active && version.inputSchemaId && !hasSchema(version.inputSchemaId)) {
      return next(
        createError(
          400,
          `Version ${label}: unknown inputSchemaId "${version.inputSchemaId}" (not in zod registry)`
        )
      );
    }
    if (
      active &&
      version.outputSchemaId &&
      !hasSchema(version.outputSchemaId)
    ) {
      return next(
        createError(
          400,
          `Version ${label}: unknown outputSchemaId "${version.outputSchemaId}" (not in zod registry)`
        )
      );
    }
    if (INPUT_PLACEHOLDER_REGEX.test(version.systemPrompt || '')) {
      return next(
        createError(
          400,
          `Version ${label}: {{input.*}} placeholders are not allowed in systemPrompt, only in inputTemplate`
        )
      );
    }
    if (INPUT_PLACEHOLDER_REGEX.test(version.skillBody || '')) {
      return next(
        createError(
          400,
          `Version ${label}: {{input.*}} placeholders are not allowed in skillBody, only in inputTemplate`
        )
      );
    }
  }
  next();
});

module.exports = LePatronSkillSchema;
module.exports.INPUT_PLACEHOLDER_REGEX = INPUT_PLACEHOLDER_REGEX;
module.exports.ModelHintsSchema = ModelHintsSchema;
