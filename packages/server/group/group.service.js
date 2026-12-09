'use strict';

const asyncHandler = require('express-async-handler');
const { InternalServerError, NotFound, Unauthorized } = require('http-errors');
const ERROR_CODES = require('../constant/error-codes.js');
const {
  Groups,
  Users,
  Mailings,
  Workspaces,
  Profiles,
  Templates,
  EmailsGroups,
  AISkillInvocations,
  AIPlaygroundScenarios,
  McpFeedbacks,
  McpRetexes,
  McpUsageReports,
  McpCallLogs,
} = require('../common/models.common.js');
const { revokeConnections } = require('../mcp/mcp-connections.js');
const { forgetCompanyClients } = require('../mcp/mcp-clients.js');
const Roles = require('../account/roles');
const permissions = require('../account/permissions.js');

const mongoose = require('mongoose');
const workspaceService = require('../workspace/workspace.service.js');

module.exports = {
  findById: asyncHandler(findById),
  findFullById: asyncHandler(findFullById),
  createGroup: asyncHandler(createGroup),
  updateGroup: asyncHandler(updateGroup),
  deleteGroup: asyncHandler(deleteGroup),
  findUserByGroupId: asyncHandler(findUserByGroupId),
  checkIfUserIsAuthorizedToAccessGroup: asyncHandler(
    checkIfUserIsAuthorizedToAccessGroup
  ),
  seedGroups,
  findColorScheme: asyncHandler(findColorScheme),
};

async function checkIfUserIsAuthorizedToAccessGroup({ user, groupId }) {
  if (!!user && !permissions.canAccessGroup(user, groupId)) {
    throw new Unauthorized(ERROR_CODES.FORBIDDEN_PROFILE_ACCESS);
  }
}

async function seedGroups() {
  // retrieving groups that need to be updated
  const companiesWithWorkspacesIds = await Workspaces.distinct('_company');
  const companiesWithNoWorkspaces = await Groups.find({
    _id: {
      $nin: companiesWithWorkspacesIds.map((id) => mongoose.Types.ObjectId(id)),
    },
  });

  // for each of these groups, create default workspace and add group users to it
  for (const company of companiesWithNoWorkspaces) {
    const companyUsers = await Users.find({
      _company: mongoose.Types.ObjectId(company.id),
    });

    // A super admin keeps the role: only the guardrails of ADR 0002 take it.
    const updateUsers = await Users.updateMany(
      {
        _id: {
          $in: companyUsers.map((user) => mongoose.Types.ObjectId(user._id)),
        },
        role: { $ne: Roles.SUPER_ADMIN },
      },
      { role: Roles.REGULAR_USER }
    );

    if (updateUsers.ok !== 1) {
      throw new InternalServerError(ERROR_CODES.FAILED_USERS_UPDATE);
    }

    const defaultWorkspace = {
      name: 'Workspace',
      groupId: company.id,
      selectedUsers: companyUsers,
    };

    const createdWorkspace = await workspaceService.createWorkspace(
      defaultWorkspace
    );

    if (!createdWorkspace) {
      throw new InternalServerError(ERROR_CODES.FAILED_WORKSPACE_CREATION);
    }

    const companyMailings = await Mailings.find({
      _company: mongoose.Types.ObjectId(company.id),
    });

    const moveMailingsToWorkspace = await Mailings.updateMany(
      { _id: { $in: companyMailings.map((mailing) => mailing.id) } },
      { _workspace: createdWorkspace._id }
    );

    if (moveMailingsToWorkspace.ok !== 1) {
      throw new InternalServerError(ERROR_CODES.FAILED_MAILING_MOVE);
    }
  }

  return companiesWithNoWorkspaces;
}

// Lean existence check. Returns only `_id` so callers that just want to assert
// "this group exists, throw 404 otherwise" don't accidentally leak the full
// document (which now carries module flags, FTP config, color schemes, etc.).
// All current callers in the codebase use findById for this assert pattern.
async function findById(groupId) {
  const group = await Groups.findById(groupId).select('_id').lean();
  if (!group) {
    throw new NotFound(`no group with id ${groupId} found`);
  }
  return group;
}

// Use when you actually need the populated document. Be mindful of which
// fields you expose downstream — never `res.json(group)` the result directly.
async function findFullById(groupId) {
  const group = await Groups.findById(groupId);
  if (!group) {
    throw new NotFound(`no group with id ${groupId} found`);
  }
  return group;
}

async function findUserByGroupId(groupId) {
  const [group, users] = await Promise.all([
    Groups.findById(groupId).select('_id'),
    // Super admins live in the platform group but are managed from their own
    // screen (ADR 0002): a group's user list never shows them.
    Users.find({
      _company: groupId,
      role: { $ne: Roles.SUPER_ADMIN },
    })
      .populate({
        path: '_company',
        select: 'id name entryPoint issuer idpCert',
      })
      .sort({ email: 1 }),
  ]);
  if (!group) throw new NotFound();
  return users;
}

async function createGroup(group) {
  return Groups.create(group);
}

async function deleteGroup(groupId) {
  await findById(groupId);

  const groupWorkspaces = await workspaceService.findWorkspaces({ groupId });

  const deleteGroupWorkspacesPromises = groupWorkspaces.map((workspace) => {
    return workspaceService.deleteWorkspace(workspace.id);
  });

  return Promise.all([
    Users.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    deleteGroupWorkspacesPromises,
    Mailings.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    Profiles.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    Templates.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    EmailsGroups.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    AISkillInvocations.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    // Playground scenarios survive a Group delete; they just lose their
    // groupContext pointer.
    AIPlaygroundScenarios.updateMany(
      { groupContext: mongoose.Types.ObjectId(groupId) },
      { $set: { groupContext: null } }
    ),
    revokeConnections({ _company: mongoose.Types.ObjectId(groupId) }),
    // What its users wrote from their connected applications: the feedbacks,
    // and the retex, open ones included (ADR 0012, ADR 0021).
    McpFeedbacks.deleteMany({ _company: mongoose.Types.ObjectId(groupId) }),
    McpRetexes.deleteMany({ _company: mongoose.Types.ObjectId(groupId) }),
    // What its assistants reported of their own use, and its calls (ADR 0012,
    // ADR 0036): they expire with its log retention, which ends with it.
    McpUsageReports.deleteMany({
      _company: mongoose.Types.ObjectId(groupId),
    }),
    McpCallLogs.deleteMany({ _company: mongoose.Types.ObjectId(groupId) }),
    // A consultant's retex written for it belongs to the platform company:
    // it stays, without the name of the company it was written for.
    McpRetexes.updateMany(
      { _connectedCompany: mongoose.Types.ObjectId(groupId) },
      { $set: { _connectedCompany: null } }
    ),
    // And the MCP clients it registered, with their secrets (ADR 0012).
    forgetCompanyClients(mongoose.Types.ObjectId(groupId)),
    Groups.deleteOne({
      _id: mongoose.Types.ObjectId(groupId),
    }),
  ]);
}

// `operators`: writes made in the same update, beside the group's fields, such
// as the quality settings written check by check.
async function updateGroup(group, operators = {}) {
  const { id, ...otherProperties } = group;
  const $set = { ...otherProperties, ...operators.$set };
  const update = {
    ...operators,
    ...(Object.keys($set).length ? { $set } : {}),
  };
  if (!Object.keys(update).length) return;

  await Groups.updateOne({ _id: mongoose.Types.ObjectId(id) }, update);
}

async function findColorScheme({ groupId }) {
  const group = await Groups.findById(groupId).select('colorScheme').lean();
  if (!group) throw new NotFound();
  return group.colorScheme;
}
