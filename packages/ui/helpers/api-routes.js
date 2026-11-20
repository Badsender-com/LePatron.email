const API_PREFIX = process.env.API_PREFIX;

// a dictionary of API routes
// • prefix is configured by axios (/api)
// • it's just a way to centralize all our routes
//   since we don't use a store for everything

/// ///
// GROUPS
/// ///

export function groups() {
  return '/groups';
}
export function groupsItem(routeParams = {}) {
  return `/groups/${routeParams.groupId}`;
}
export function groupPlatform(routeParams = {}) {
  return `/groups/${routeParams.groupId}/platform`;
}
export function groupsItemUsers(routeParams = {}) {
  return `/groups/${routeParams.groupId}/users`;
}
export function groupsItemTemplates(routeParams = {}) {
  return `/groups/${routeParams.groupId}/templates`;
}
export function groupsItemMailings(routeParams = {}) {
  return `/groups/${routeParams.groupId}/mailings`;
}
export function groupsWorkspaces(routeParams = {}) {
  return `/groups/${routeParams.groupId}/workspaces`;
}

export function groupsProfiles(routeParams = {}) {
  return `/groups/${routeParams.groupId}/profiles`;
}

export function groupTestFtpConnection(routeParams = {}) {
  return `/groups/${routeParams.groupId}/test-ftp-connection`;
}

/// ///
// TEMPLATES
/// ///

export function templates() {
  return '/templates';
}
/**
 * @param {Object} routeParams
 * @param {string} routeParams.templateId
 */
export function templatesItem(routeParams = {}) {
  return `/templates/${routeParams.templateId}`;
}
export function templatesItemTrackingConfig(routeParams = {}) {
  return `/templates/${routeParams.templateId}/tracking-config`;
}
export function templatesItemPreview(routeParams = {}) {
  return `/templates/${routeParams.templateId}/preview`;
}
export function templatesItemImages(routeParams = {}) {
  return `/templates/${routeParams.templateId}/images`;
}
// this is not used by axios (download/show)
export function templatesItemMarkup(routeParams = {}) {
  return `${API_PREFIX}/templates/${routeParams.templateId}/markup`;
}
// this is not used by axios (SSE with EventSource)
export function templatesItemEvents(routeParams = {}) {
  return `${API_PREFIX}/templates/${routeParams.templateId}/events`;
}
export function templatesItemBlocksWithFields(routeParams = {}) {
  return `/templates/${routeParams.templateId}/blocks-with-fields`;
}

/// ///
// ACCOUNT
/// ///

export function getPublicProfile({ username }) {
  return `/account/${username}`;
}

export function login() {
  return '/account/login';
}

// The address is a segment of the path: encoded, the server decodes it.
export function accountResetPassword(routeParams = {}) {
  return `/account/${encodeURIComponent(routeParams.email)}/password`;
}
export function accountSetPassword(routeParams = {}) {
  return `/account/${encodeURIComponent(
    routeParams.email
  )}/password/${encodeURIComponent(routeParams.token)}`;
}

/// ///
// USERS
/// ///

export function activityCompanySummary() {
  return '/activity/company/summary';
}

export function activityCompanyEmails() {
  return '/activity/company/emails';
}

export function activityCompanyCustomBlocks() {
  return '/activity/company/custom-blocks';
}

export function activityCompanyEspExports() {
  return '/activity/company/esp-exports';
}

export function activityCompanyLogs() {
  return '/activity/company/logs';
}

export function activityPlatformSummary() {
  return '/activity/platform/summary';
}

export function activityPlatformUsers() {
  return '/activity/platform/users';
}

// The CSV downloads of the lists (#1653): plain links, so the browser carries
// the session itself; the prefix is the one axios adds to the routes above.
export function activityCompanyEmailsCsv() {
  return `${API_PREFIX}/activity/company/emails.csv`;
}

export function activityCompanyCustomBlocksCsv() {
  return `${API_PREFIX}/activity/company/custom-blocks.csv`;
}

export function activityCompanyEspExportsCsv() {
  return `${API_PREFIX}/activity/company/esp-exports.csv`;
}

export function activityCompanyLogsCsv() {
  return `${API_PREFIX}/activity/company/logs.csv`;
}

export function activityPlatformSummaryCsv() {
  return `${API_PREFIX}/activity/platform/summary.csv`;
}

export function activityPlatformUsersCsv() {
  return `${API_PREFIX}/activity/platform/users.csv`;
}

export function activityPlatformRollupsRefresh() {
  return '/activity/platform/rollups/refresh';
}

export function users() {
  return '/users';
}
export function usersItem(routeParams = {}) {
  return `/users/${routeParams.userId}`;
}
export function usersItemActivate(routeParams = {}) {
  return `/users/${routeParams.userId}/activate`;
}
export function usersItemPassword(routeParams = {}) {
  return `/users/${routeParams.userId}/password`;
}
export function usersItemTwoFactor(routeParams = {}) {
  return `/users/${routeParams.userId}/two-factor`;
}
export function usersItemMailings(routeParams = {}) {
  return `/users/${routeParams.userId}/mailings`;
}
export const selectedGroup = () => '/users/me/selected-group';

export const getUserPersistedLocalStorageKey = (key) =>
  `/users/me/storage/${encodeURIComponent(key)}`;

export const setUserPersistedLocalStorageKey = (key) =>
  `/users/me/storage/${encodeURIComponent(key)}`;

/// ///
// MAILINGS
/// ///

export function mailings() {
  return '/mailings';
}
export function mailingsTags() {
  return '/mailings/tags';
}
export function mailingsSearch() {
  return '/mailings/search';
}
export function mailingsItem(routeParams = {}) {
  return `/mailings/${routeParams.mailingId}`;
}
export function mailingsItemDuplicate(routeParams = {}) {
  return `/mailings/${routeParams.mailingId}/duplicate`;
}
export function mailingsItemTransferToUser(routeParams = {}) {
  return `/mailings/${routeParams.mailingId}/transfer-to-user`;
}

export function copyMail() {
  return '/mailings/copy';
}

export function moveMail(routeParams = {}) {
  return `/mailings/${routeParams.mailingId}/move`;
}

export function moveManyMails() {
  return '/mailings/move-many';
}

export function preview(mailingId) {
  return `/mailings/${mailingId}/preview`;
}

export function downloadMultipleMails() {
  return '/mailings/download-multiple-zip';
}
/// ///
// IMAGES
/// ///

// this is not used by axios (show an image…)
export function imagesItem(routeParams = {}) {
  return `${API_PREFIX}/images/${routeParams.imageName}`;
}
export function imagesPlaceholder(routeParams = {}) {
  return `${API_PREFIX}/images/placeholder/${routeParams.width}x${routeParams.height}.png`;
}
export function imageFromPreviews(mailingId) {
  return `/mailings/${mailingId}/preview`;
}

/// ///
// WORKSPACEs
/// ///

export function workspacesByGroup() {
  return '/workspaces';
}

export function workspaceByNameInGroup(workspaceName) {
  return `/workspaces/name/${workspaceName}`;
}

export function deleteWorkspace(workspaceId) {
  return `/workspaces/${workspaceId}`;
}

export function getWorkspace(workspaceId) {
  return `/workspaces/${workspaceId}`;
}

export function getWorkspaceAccess(folderID) {
  return `/workspaces/${folderID}/has-access`;
}

/// ///
// FOLDERS
/// ///

export function folders() {
  return '/folders/';
}

export function moveFolder(folderID) {
  return `/folders/${folderID}/move`;
}

export function deleteFolder(folderId) {
  return `/folders/${folderId}`;
}

export function getFolder(folderID) {
  return `/folders/${folderID}`;
}

export function getFolderChildren(folderID) {
  return `/folders/${folderID}/children`;
}

export function getFolderAccess(folderID) {
  return `/folders/${folderID}/has-access`;
}

/// ///
// PROFILES
/// ///

export function getProfiles() {
  return '/profiles';
}

export function getProfileId(getProfileId) {
  return `/profiles/${getProfileId}`;
}

export function getProfileForAdmin(getProfileId) {
  return `/profiles/${getProfileId}/admin`;
}

export function getTableTargetList() {
  return '/profiles/actito-target-tables-list';
}

export function getEntitiesList() {
  return '/profiles/actito-entities-list';
}

/// ///
// Email groups
/// ///

export function getGroupEmailsGroups(groupId) {
  return `/groups/${groupId}/email-groups`;
}

export function getEmailsGroups() {
  return '/emails-groups';
}

export function getEmailsGroup(emailsGroupId) {
  return `/emails-groups/${emailsGroupId}`;
}

/// ///
// Personalized Variables
/// ///

export function getPersonalizedVariables(groupId) {
  return `/groups/${groupId}/personalized-variables`;
}

export function deletePersonalizedVariable(groupId, variableId) {
  return `/groups/${groupId}/personalized-variables/${variableId}`;
}

export function postPersonalizedVariables(groupId) {
  return `/groups/${groupId}/personalized-variables`;
}

/// ///
// COMMENTS
/// ///

export function getMailingComments(mailingId) {
  return `/mailings/${mailingId}/comments`;
}

export function postMailingComment(mailingId) {
  return `/mailings/${mailingId}/comments`;
}

export function getMailingCommentsCounts(mailingId) {
  return `/mailings/${mailingId}/comments/counts`;
}

export function getMailingCommentsUnresolvedCount(mailingId) {
  return `/mailings/${mailingId}/comments/unresolved-count`;
}

export function getCommentItem(commentId) {
  return `/comments/${commentId}`;
}

export function patchCommentResolve(commentId) {
  return `/comments/${commentId}/resolve`;
}

export function patchCommentUnresolve(commentId) {
  return `/comments/${commentId}/unresolve`;
}

/// ///
// INTEGRATIONS
/// ///

export function integrations(groupId, type = null) {
  const base = `/integrations/groups/${groupId}`;
  return type ? `${base}?type=${type}` : base;
}

export function integrationsItem(integrationId) {
  return `/integrations/${integrationId}`;
}

export function integrationsValidate(integrationId) {
  return `/integrations/${integrationId}/validate`;
}

export function integrationsProviders() {
  return '/integrations/providers';
}

export function integrationModels(integrationId) {
  return `/integrations/${integrationId}/models`;
}

export function integrationDashboardCount(integrationId) {
  return `/integrations/${integrationId}/dashboard-count`;
}

/// ///
// FEED MAPPINGS
/// ///

export function feedMappings(groupId) {
  return `/feed-mappings/groups/${groupId}`;
}

export function feedMappingsCreate() {
  return '/feed-mappings';
}

export function feedMappingsItem(feedMappingId) {
  return `/feed-mappings/${feedMappingId}`;
}

/// ///
// TAXONOMY
/// ///

// Per-company read: the settings screen always knows which company it edits, and
// a super admin browses a company other than their own.
export function taxonomyItems(
  groupId,
  { type = 'emailType', activeOnly } = {}
) {
  const params = new URLSearchParams({ type });
  if (activeOnly) {
    params.set('activeOnly', 'true');
  }
  return `/taxonomy-items/groups/${groupId}?${params.toString()}`;
}

export function taxonomyItemsCreate() {
  return '/taxonomy-items';
}

export function taxonomyItemsItem(itemId) {
  return `/taxonomy-items/${itemId}`;
}

// The company is named in the query here and in the body of the POST below,
// matching the two guards those routes carry. `lang` is the language the defaults
// are named in, and must be the one the POST sends.
export function taxonomyDefaultEmailTypes(groupId, { lang } = {}) {
  const params = new URLSearchParams({ groupId });
  if (lang) {
    params.set('lang', lang);
  }
  return `/taxonomy-items/default-email-types?${params.toString()}`;
}

export function taxonomyDefaultEmailTypesRestore() {
  return '/taxonomy-items/default-email-types';
}

/// ///
// AI FEATURES
/// ///

export function aiFeatures(groupId) {
  return `/ai-features/groups/${groupId}`;
}

export function aiFeaturesItem(groupId, featureType) {
  return `/ai-features/groups/${groupId}/features/${featureType}`;
}

export function aiFeaturesTypes() {
  return '/ai-features/types';
}

/// ///
// TRANSLATION
/// ///

export function translationLanguages() {
  return '/translation/languages';
}

export function translationText() {
  return '/translation/text';
}

export function mailingDuplicateTranslate(mailingId) {
  return `/mailings/${mailingId}/duplicate-translate`;
}

export function translationJobStatus(jobId) {
  return `/translation/jobs/${jobId}/status`;
}

export function translationJobCancel(jobId) {
  return `/translation/jobs/${jobId}/cancel`;
}

/// ///
// CRM INTELLIGENCE
/// ///

export function getCrmIntelligenceStatus() {
  return '/crm-intelligence/status';
}

export function getCrmIntelligenceDashboards() {
  return '/crm-intelligence/dashboards';
}

export function getCrmIntelligenceEmbedUrl(dashboardId) {
  return `/crm-intelligence/embed/${dashboardId}`;
}

/// ///
// DASHBOARDS
/// ///

export function getDashboards(groupId) {
  return `/dashboards/groups/${groupId}`;
}

export function getDashboard(dashboardId) {
  return `/dashboards/${dashboardId}`;
}

export function createDashboard(groupId) {
  return `/dashboards/groups/${groupId}`;
}

export function updateDashboard(dashboardId) {
  return `/dashboards/${dashboardId}`;
}

export function deleteDashboard(dashboardId) {
  return `/dashboards/${dashboardId}`;
}

export function reorderDashboards(groupId) {
  return `/dashboards/groups/${groupId}/reorder`;
}

/// ///
// TWO-FACTOR AUTHENTICATION (ADR 0008)
/// ///

export const accountTwoFactor = () => '/account/login/two-factor';
export const accountTwoFactorSetup = () => '/account/login/two-factor/setup';
export const accountTwoFactorSetupConfirm = () =>
  '/account/login/two-factor/setup/confirm';
export const accountTwoFactorEmailCode = () =>
  '/account/login/two-factor/email-code';

/// ///
// CONNECTED APPLICATIONS (ADR 0012)
/// ///

// Not under /api: under the consent page's path, where the authorization
// server's cookie is sent. Absolute, so axios does not prefix them.
const consentRoute = (uid, action) =>
  `${window.location.origin}/oauth/consent/${uid}/${action}`;
export const oauthInteraction = (uid) => consentRoute(uid, 'details');
export const oauthInteractionConsent = (uid) => consentRoute(uid, 'consent');
export const oauthInteractionDeny = (uid) => consentRoute(uid, 'deny');

/// ///
// MCP CLIENTS
/// ///

// The clients a company registers by hand (ADR 0012).
export const mcpClients = ({ groupId }) => `/groups/${groupId}/mcp-clients`;
export const mcpClientsItem = ({ groupId, clientId }) =>
  `/groups/${groupId}/mcp-clients/${encodeURIComponent(clientId)}`;

/// ///
// CONNECTED APPLICATIONS
/// ///

// The AI assistants a user connected, and a group's (ADR 0012).
export const connectedApplications = () => '/connected-applications';
export const connectedApplicationsItem = ({ id }) =>
  `/connected-applications/${id}`;
export const groupConnectedApplications = ({ groupId }) =>
  `/groups/${groupId}/connected-applications`;
