'use strict';

const express = require('express');

const { GUARD_CAN } = require('../account/auth.guard.js');
const { CAPABILITIES: C } = require('../../shared/access/roles.js');
const controller = require('./activity.controller.js');

// The Activity page (ADR 0030). Every route declares its capability; the
// company a request reads is checked in the controller, apart from it.
const activityRouter = express.Router();

activityRouter.get(
  '/company/summary',
  GUARD_CAN(C.ACTIVITY_READ),
  controller.getCompanySummary
);

activityRouter.get(
  '/company/emails',
  GUARD_CAN(C.ACTIVITY_READ),
  controller.getCompanyEmails
);

activityRouter.get(
  '/company/custom-blocks',
  GUARD_CAN(C.ACTIVITY_READ),
  controller.getCompanyCustomBlocks
);

activityRouter.get(
  '/company/esp-exports',
  GUARD_CAN(C.ACTIVITY_READ),
  controller.getCompanyEspExports
);

activityRouter.get(
  '/company/logs',
  GUARD_CAN(C.ACTIVITY_READ),
  controller.getCompanyLogs
);

module.exports = { activityRouter };
