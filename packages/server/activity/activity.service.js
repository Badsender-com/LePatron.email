'use strict';

/**
 * The Activity module's service (ADR 0030): what a company did, read live.
 * It checks nothing about who asks: the route did (capability and scope).
 */

const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const months = require('./activity.months.js');
const queries = require('./activity.queries.js');
const { Templates } = require('../common/models.common.js');

// The rows of a monthly count as { 'YYYY-MM': count }.
function countsByMonth(rows) {
  return Object.fromEntries(
    rows.map(({ _id: { year, month }, count }) => [
      `${year}-${String(month).padStart(2, '0')}`,
      count,
    ])
  );
}

async function runCount({ model, pipeline }) {
  return countsByMonth(await model.aggregate(pipeline));
}

/**
 * The figures of one company, one row per month of the period, the months
 * with nothing included.
 *
 * @param {Object} params
 * @param {string} params.companyId a company id, as a string
 * @param {string} [params.templateId] narrows the emails and the custom
 *   blocks to one template of the company (404 if it is not one of its own)
 * @param {number} [params.months] 1 to 24 whole months, the current one last
 * @param {Date} [params.now]
 * @returns {Promise<{timezone: string, activeUsersHistoryStartsOn: ?Date, templatesAvailable: number, templateOptions: Array<{id: string, name: string}>, months: Array<{month: string, emails: number, customBlocks: number, activeUsers: number}>}>}
 */
async function getCompanySummary({
  companyId,
  templateId,
  months: period = months.DEFAULT_MONTHS,
  now = new Date(),
}) {
  // A string only: an object would be read by MongoDB as an operator.
  if (typeof companyId !== 'string' || !mongoose.isValidObjectId(companyId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (
    templateId !== undefined &&
    (typeof templateId !== 'string' || !mongoose.isValidObjectId(templateId))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (!Number.isInteger(period) || period < 1 || period > months.MAX_MONTHS) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_PERIOD);
  }

  const list = months.lastMonths(period, now);
  const from = months.startOfMonth(list[0]);
  const to = months.startOfMonth(months.addMonths(list[list.length - 1]));

  // The template must be one of the company: another company's template, or
  // one that does not exist, is refused the same way, so that nothing is
  // learnt about it.
  if (templateId !== undefined) {
    const owned = await Templates.exists({
      _id: templateId,
      _company: companyId,
    });
    if (!owned) throw new createError.NotFound(ERROR_CODES.TEMPLATE_NOT_FOUND);
  }

  const first = queries.firstSignInEvent(companyId);
  const options = queries.templateOptions(companyId);
  const available = queries.templatesAvailable(companyId);
  const [
    emails,
    templatesCount,
    customBlocks,
    activeUsers,
    firstEvent,
    templateDocs,
  ] = await Promise.all([
    runCount(queries.emailsSeries(companyId, from, to, templateId)),
    available.model.countDocuments(available.filter),
    runCount(queries.customBlocksSeries(companyId, from, to, templateId)),
    runCount(queries.activeUsersSeries(companyId, from, to)),
    first.model
      .findOne(first.filter)
      .sort(first.sort)
      .select('createdAt')
      .lean(),
    options.model.find(options.filter).sort(options.sort).select('name').lean(),
  ]);

  return {
    timezone: months.ACTIVITY_TIMEZONE,
    // The day the sign-in history starts; null when none was recorded yet.
    activeUsersHistoryStartsOn: firstEvent ? firstEvent.createdAt : null,
    // The templates available to the company now, whatever the period.
    templatesAvailable: templatesCount,
    templateOptions: templateDocs.map(({ _id, name }) => ({
      id: String(_id),
      name,
    })),
    months: list.map((month) => ({
      month,
      emails: emails[month] || 0,
      customBlocks: customBlocks[month] || 0,
      activeUsers: activeUsers[month] || 0,
    })),
  };
}

module.exports = { getCompanySummary };
