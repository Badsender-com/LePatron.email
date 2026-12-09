'use strict';

const { Schema } = require('mongoose');

const { GroupModel } = require('../constant/model.names.js');

const { ObjectId } = Schema.Types;

// What a rollup counts. `templates` is the templates available to the company
// when it was computed (no period, ADR 0030), stored on the month of the run.
const ROLLUP_METRICS = Object.freeze({
  EMAILS: 'emails',
  TEMPLATES: 'templates',
  CUSTOM_BLOCKS: 'customBlocks',
  ACTIVE_USERS: 'activeUsers',
});

// One small document per company, metric and Paris month (ADR 0030): the
// Platform view reads these instead of scanning every company's emails. The
// company is not a reference to follow: a company that is later deleted keeps
// its history until the next backfill.
const RollupSchema = Schema(
  {
    _company: { type: ObjectId, ref: GroupModel, required: true },
    metric: {
      type: String,
      enum: Object.values(ROLLUP_METRICS),
      required: true,
    },
    // 'YYYY-MM', a Paris month.
    month: { type: String, match: /^\d{4}-(0[1-9]|1[0-2])$/, required: true },
    value: { type: Number, required: true, min: 0 },
    // When the figure was computed: one value per run, for the whole run.
    computedAt: { type: Date, required: true },
  },
  { timestamps: false }
);

// The identity of a rollup, which makes the upsert idempotent and serves the
// company, metric, month lookup of the script.
RollupSchema.index({ _company: 1, metric: 1, month: 1 }, { unique: true });
// The Platform view: one metric over a range of months, every company.
RollupSchema.index({ month: 1, metric: 1 });

module.exports = RollupSchema;
module.exports.ROLLUP_METRICS = ROLLUP_METRICS;
