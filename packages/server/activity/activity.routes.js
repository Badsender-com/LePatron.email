'use strict';

const express = require('express');

const { GUARD_CAN } = require('../account/auth.guard.js');
const { CAPABILITIES: C } = require('../../shared/access/roles.js');
const controller = require('./activity.controller.js');
const exportController = require('./activity.export.controller.js');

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

// The CSV exports of the lists (#1653): the same capability, scope and filters
// as the list each one exports, no other.

activityRouter.get(
  '/company/emails.csv',
  GUARD_CAN(C.ACTIVITY_READ),
  exportController.exportCompanyEmails
);

activityRouter.get(
  '/company/custom-blocks.csv',
  GUARD_CAN(C.ACTIVITY_READ),
  exportController.exportCompanyCustomBlocks
);

activityRouter.get(
  '/company/esp-exports.csv',
  GUARD_CAN(C.ACTIVITY_READ),
  exportController.exportCompanyEspExports
);

activityRouter.get(
  '/company/logs.csv',
  GUARD_CAN(C.ACTIVITY_READ),
  exportController.exportCompanyLogs
);

activityRouter.get(
  '/platform/summary.csv',
  GUARD_CAN(C.ACTIVITY_READ_PLATFORM),
  exportController.exportPlatformSummary
);

activityRouter.get(
  '/platform/users.csv',
  GUARD_CAN(C.ACTIVITY_READ_PLATFORM),
  exportController.exportPlatformUsers
);

// The Platform view: every company, from the rollups. A super admin's (the
// bootstrap account holds every capability); the users list is theirs alone.
activityRouter.get(
  '/platform/summary',
  GUARD_CAN(C.ACTIVITY_READ_PLATFORM),
  controller.getPlatformSummary
);

activityRouter.get(
  '/platform/users',
  GUARD_CAN(C.ACTIVITY_READ_PLATFORM),
  controller.getPlatformUsers
);

// The only write route of the module: it recomputes figures, it changes no
// company's data. A super admin's (the bootstrap account holds every
// capability).
activityRouter.post(
  '/platform/rollups/refresh',
  GUARD_CAN(C.ACTIVITY_READ_PLATFORM),
  controller.refreshRollups
);

module.exports = { activityRouter };
