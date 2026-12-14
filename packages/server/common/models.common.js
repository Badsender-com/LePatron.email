'use strict';

const mongoose = require('mongoose');

mongoose.Promise = global.Promise; // Use native promises

const modelNames = require('../constant/model.names.js');

const UserSchema = require('../user/user.schema.js');
const TemplateSchema = require('../template/template.schema.js');
const MailingSchema = require('../mailing/mailing.schema.js');
const ProfileSchema = require('../profile/profile.schema.js');
const GroupSchema = require('../group/group.schema.js');
const CacheImageSchema = require('../image/image-cache.schema.js');
const GallerySchema = require('../image/gallery.schema.js');
const EmailsGroupSchema = require('../emails-group/emails-group.schema');
const PersonalizedVariableSchema = require('../personalized-variables/personalized-variables.schema.js');
const FolderSchema = require('../folder/folder.schema');
const LogSchema = require('../log/log.schema');
const WorkspaceSchema = require('../workspace/workspace.schema');
const PersonalizedBlockSchema = require('../personalized-blocks/personalized-block-schema.js');
const TagSchema = require('../tag/tag.schema.js');
const { CommentSchema } = require('../comment/comment.schema.js');
const IntegrationSchema = require('../integration/integration.schema.js');
const DashboardSchema = require('../dashboard/dashboard.schema.js');
const AIFeatureConfigSchema = require('../ai-feature/ai-feature.schema.js');
const TranslationJobSchema = require('../translation/translation-job.schema.js');
const FeedMappingSchema = require('../feed-mapping/feed-mapping.schema.js');
const LePatronSkillSchema = require('../ai-skill/models/le-patron-skill.schema.js');
const ExpertiseSchema = require('../ai-skill/models/expertise.schema.js');
const AISkillInvocationSchema = require('../ai-skill/models/ai-skill-invocation.schema.js');
const SkillsReadTokenSchema = require('../ai-skill/models/skills-read-token.schema.js');
const SkillsFollowSchema = require('../ai-skill/models/skills-follow.schema.js');
const PublicationGuardRunSchema = require('../ai-skill/models/publication-guard-run.schema.js');
const AIPlaygroundScenarioSchema = require('../ai-playground/models/ai-playground-scenario.schema.js');
const AIPlaygroundRunSchema = require('../ai-playground/models/ai-playground-run.schema.js');
const TaxonomyItemSchema = require('../taxonomy/taxonomy.schema.js');
const SecurityEventSchema = require('../security-event/security-event.schema.js');
const McpFeedbackSchema = require('../mcp/mcp-feedback.schema.js');
const McpUsageReportSchema = require('../mcp/mcp-usage-report.schema.js');
const McpUsageReportCountSchema = require('../mcp/mcp-usage-report-count.schema.js');
const McpCallLogSchema = require('../mcp/mcp-call-log.schema.js');
const McpClientSchema = require('../mcp/mcp-client.schema.js');
const McpConnectionSchema = require('../mcp/mcp-connection.schema.js');
const McpRetexSchema = require('../mcp/mcp-retex.schema.js');
const SignInEventSchema = require('../activity/sign-in-event.schema.js');
const RollupSchema = require('../activity/rollup.schema.js');
const ShareLinkSchema = require('../share-link/share-link.schema.js');
const { QualityBudgetSchema } = require('../mailing/quality-budget.schema.js');
const AIUsageCounterSchema = require('../ai-usage/ai-usage-counter.schema.js');

/// ///
// EXPORTS
/// ///

const Users = mongoose.model(modelNames.UserModel, UserSchema);
const Templates = mongoose.model(modelNames.TemplateModel, TemplateSchema);
const Mailings = mongoose.model(modelNames.MailingModel, MailingSchema);
const Groups = mongoose.model(modelNames.GroupModel, GroupSchema);
const Folders = mongoose.model(modelNames.FolderModel, FolderSchema);
const Logs = mongoose.model(modelNames.LogModel, LogSchema);
const EmailsGroups = mongoose.model(
  modelNames.EmailsGroupModal,
  EmailsGroupSchema
);
const PersonalizedVariables = mongoose.model(
  modelNames.PersonalizedVariablesModel,
  PersonalizedVariableSchema
);
const PersonalizedBlocks = mongoose.model(
  modelNames.PersonalizedBlocksModel,
  PersonalizedBlockSchema
);
const Workspaces = mongoose.model(modelNames.WorkspaceModel, WorkspaceSchema);
const Profiles = mongoose.model(modelNames.ProfileModel, ProfileSchema);
const CacheImages = mongoose.model(
  modelNames.CacheImageModel,
  CacheImageSchema
);
const Galleries = mongoose.model(modelNames.GalleryModel, GallerySchema);

const Tags = mongoose.model(modelNames.TagModel, TagSchema);
const Comments = mongoose.model(modelNames.CommentModel, CommentSchema);
const Integrations = mongoose.model(
  modelNames.IntegrationModel,
  IntegrationSchema
);
const Dashboards = mongoose.model(modelNames.DashboardModel, DashboardSchema);
const AIFeatureConfigs = mongoose.model(
  modelNames.AIFeatureConfigModel,
  AIFeatureConfigSchema
);
const TranslationJobs = mongoose.model(
  modelNames.TranslationJobModel,
  TranslationJobSchema
);
const FeedMappings = mongoose.model(
  modelNames.FeedMappingModel,
  FeedMappingSchema
);
const LePatronSkills = mongoose.model(
  modelNames.LePatronSkillModel,
  LePatronSkillSchema
);
const Expertises = mongoose.model(modelNames.ExpertiseModel, ExpertiseSchema);
const AISkillInvocations = mongoose.model(
  modelNames.AISkillInvocationModel,
  AISkillInvocationSchema
);
const SkillsReadTokens = mongoose.model(
  modelNames.SkillsReadTokenModel,
  SkillsReadTokenSchema
);
const SkillsFollows = mongoose.model(
  modelNames.SkillsFollowModel,
  SkillsFollowSchema
);
const PublicationGuardRuns = mongoose.model(
  modelNames.PublicationGuardRunModel,
  PublicationGuardRunSchema
);
const AIPlaygroundScenarios = mongoose.model(
  modelNames.AIPlaygroundScenarioModel,
  AIPlaygroundScenarioSchema
);
const AIPlaygroundRuns = mongoose.model(
  modelNames.AIPlaygroundRunModel,
  AIPlaygroundRunSchema
);
const TaxonomyItems = mongoose.model(
  modelNames.TaxonomyItemModel,
  TaxonomyItemSchema
);
const SecurityEvents = mongoose.model(
  modelNames.SecurityEventModel,
  SecurityEventSchema
);
const McpFeedbacks = mongoose.model(
  modelNames.McpFeedbackModel,
  McpFeedbackSchema
);
const McpUsageReports = mongoose.model(
  modelNames.McpUsageReportModel,
  McpUsageReportSchema
);
const McpUsageReportCounts = mongoose.model(
  modelNames.McpUsageReportCountModel,
  McpUsageReportCountSchema
);
const McpCallLogs = mongoose.model(
  modelNames.McpCallLogModel,
  McpCallLogSchema
);
const McpClients = mongoose.model(modelNames.McpClientModel, McpClientSchema);
const McpConnections = mongoose.model(
  modelNames.McpConnectionModel,
  McpConnectionSchema
);
const McpRetexes = mongoose.model(modelNames.McpRetexModel, McpRetexSchema);
const SignInEvents = mongoose.model(
  modelNames.SignInEventModel,
  SignInEventSchema
);
const Rollups = mongoose.model(modelNames.RollupModel, RollupSchema);
const ShareLinks = mongoose.model(modelNames.ShareLinkModel, ShareLinkSchema);
const QualityBudgets = mongoose.model(
  modelNames.QualityBudgetModel,
  QualityBudgetSchema
);
const AIUsageCounters = mongoose.model(
  modelNames.AIUsageCounterModel,
  AIUsageCounterSchema
);

module.exports = {
  mongoose,
  // Compiled schema
  Users,
  Folders,
  Logs,
  EmailsGroups,
  PersonalizedVariables,
  PersonalizedBlocks,
  Workspaces,
  Templates,
  Mailings,
  Profiles,
  Groups,
  CacheImages,
  Galleries,
  Tags,
  Comments,
  ShareLinks,
  QualityBudgets,
  Integrations,
  Dashboards,
  AIFeatureConfigs,
  TranslationJobs,
  FeedMappings,
  LePatronSkills,
  Expertises,
  AISkillInvocations,
  SkillsReadTokens,
  SkillsFollows,
  PublicationGuardRuns,
  AIPlaygroundScenarios,
  AIPlaygroundRuns,
  TaxonomyItems,
  SecurityEvents,
  McpFeedbacks,
  McpUsageReports,
  McpUsageReportCounts,
  McpCallLogs,
  McpClients,
  McpConnections,
  McpRetexes,
  SignInEvents,
  Rollups,
  AIUsageCounters,
};
