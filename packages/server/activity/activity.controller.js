'use strict';

const asyncHandler = require('express-async-handler');
const createError = require('http-errors');
const mongoose = require('mongoose');

const ERROR_CODES = require('../constant/error-codes.js');
const permissions = require('../account/permissions.js');
const { selectedGroupIdOf } = require('../account/request-scope.js');
const { CAPABILITIES } = require('../../shared/access/roles.js');
const { MAX_MONTHS, DEFAULT_MONTHS } = require('./activity.months.js');
const service = require('./activity.service.js');

module.exports = {
  getCompanySummary: asyncHandler(getCompanySummary),
};

/**
 * The company a Company view request reads. Scope is checked apart from the
 * capability (ADR 0004): a company admin and a tech admin read their own
 * company, whatever the query names; whoever holds `activity.read-platform`
 * (a super admin, the bootstrap account) names one, and by default reads the
 * company it selected (ADR 0002), the Platform view being a later ticket.
 *
 * @param {Object} req
 * @returns {string} a company id
 */
function companyIdOf(req) {
  const { user, query } = req;
  const { companyId } = query;
  // A company is named by its id: an object (`companyId[$ne]=`) or a value
  // that is not an id is refused before anything reads it.
  if (
    companyId !== undefined &&
    (typeof companyId !== 'string' || !mongoose.isValidObjectId(companyId))
  ) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  if (permissions.can(user, CAPABILITIES.ACTIVITY_READ_PLATFORM)) {
    const id = companyId || selectedGroupIdOf(user);
    if (!id) throw new createError.BadRequest(ERROR_CODES.GROUP_NOT_FOUND);
    if (!permissions.canAccessGroup(user, id)) {
      throw new createError.Forbidden(ERROR_CODES.FORBIDDEN_RESOURCE_OR_ACTION);
    }
    return String(id);
  }
  const ownId = permissions.groupIdOf(user);
  if (!ownId) throw new createError.BadRequest(ERROR_CODES.GROUP_NOT_FOUND);
  return String(ownId);
}

function periodOf({ months }) {
  if (months === undefined) return undefined;
  const period = typeof months === 'string' && /^\d{1,3}$/.test(months);
  const value = period ? Number(months) : NaN;
  if (!Number.isInteger(value) || value < 1 || value > MAX_MONTHS) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_ACTIVITY_PERIOD);
  }
  return value;
}

// A template is named by its id, a string: an object is refused.
function templateIdOf({ templateId }) {
  if (templateId === undefined || templateId === '') return undefined;
  if (typeof templateId !== 'string' || !mongoose.isValidObjectId(templateId)) {
    throw new createError.BadRequest(ERROR_CODES.INVALID_OBJECT_ID);
  }
  return templateId;
}

/**
 * @api {get} /activity/company/summary monthly figures of a company
 * @apiPermission activity.read
 * @apiName GetActivityCompanySummary
 * @apiGroup Activity
 *
 * @apiParam {String} [companyId] a super admin names the company; anyone else
 *   reads their own, whatever is sent
 * @apiParam {String} [templateId] narrows the emails and the custom blocks to a template of the company
 * @apiParam {Number{1-24}} [months=12] the period, the current month last
 * @apiSuccess {String} timezone the timezone of the months (Europe/Paris)
 * @apiSuccess {Object[]} months one row per month, oldest first
 * @apiSuccess {String} months.month `YYYY-MM`
 * @apiSuccess {Number} months.emails emails created in the month
 * @apiSuccess {Number} templatesAvailable templates available to the company now
 * @apiSuccess {Number} months.customBlocks custom blocks created in the month
 * @apiSuccess {Number} months.activeUsers users with a sign-in in the month
 * @apiSuccess {Date} activeUsersHistoryStartsOn first sign-in event, or null
 * @apiSuccess {Object[]} templateOptions the templates of the company
 */
async function getCompanySummary(req, res) {
  const companyId = companyIdOf(req);
  const months = periodOf(req.query) || DEFAULT_MONTHS;
  const templateId = templateIdOf(req.query);
  const summary = await service.getCompanySummary({
    companyId,
    templateId,
    months,
  });
  res.json(summary);
}
