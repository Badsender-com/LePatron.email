'use strict';

const _ = require('lodash');
const { isBootstrapAccount } = require('../account/bootstrap-account.js');
const mongoose = require('mongoose');
const mongoosePaginate = require('mongoose-paginate-v2');
const config = require('../node.config.js');
const { normalizeString } = require('../utils/model');
const {
  UserModel,
  TemplateModel,
  GroupModel,
  WorkspaceModel,
  FolderModel,
  CommentModel,
  TaxonomyItemModel,
  PersonalizedBlocksModel,
} = require('../constant/model.names');
const logger = require('../utils/logger.js');
const { EmailTriggerValues } = require('../constant/email-trigger');
const { resolveTrackingConfig } = require('../utils/resolve-tracking-config');
const {
  resolveQualitySettings,
} = require('../../shared/quality/resolve-quality-settings.js');
const { HEAD_CSS_MAX_LENGTH } = require('../../shared/head-css/constants.js');
const {
  keepBlockInformationFields,
} = require('../../shared/block-information.js');
const {
  TEMPLATE_FLAG_PROJECTION,
  syntheticBlockFlagsOf,
} = require('./synthetic-block-guard.js');
const {
  MAILING_LIST_PROJECTION,
} = require('../constant/mailing-list-projection.js');
const { deriveLibraryEntries } = require('./library-entries.js');

const { Schema, Types } = mongoose;
const { ObjectId } = Schema.Types;

/**
 * @apiDefine mailings
 * @apiSuccess {String} id
 * @apiSuccess {String} name
 * @apiSuccess {Date} createdAt creation date
 * @apiSuccess {Date} updatedAt last update date
 * @apiSuccess {Array[String]} tags tags list
 * @apiSuccess {String} userId the author's ID
 * @apiSuccess {String} userName the author's name
 * @apiSuccess {String} templateId The template it was based on
 * @apiSuccess {String} templateName
 * @apiSuccess {Object} group the group's mailing
 * @apiSuccess {String} group.id the group's ID
 * @apiSuccess {String} group.name the group's name
 */

const MailingSchema = Schema(
  {
    name: {
      type: String,
      required: true,
    },
    previewHtml: {
      type: String,
    },
    // Stylesheet injected into the <head> of this mailing's export, so pasted
    // markup can carry responsive rules the template's own CSS does not
    // provide. Stored outside `data` on purpose: Mosaico's checkModel splices
    // out any property its block definitions do not declare, and this one
    // belongs to the mailing rather than to a block.
    // Guarded by head-css-guard.js; injected by packages/shared/head-css.
    // Left out of every list payload (findForApi, the admin group and user
    // listings): only the editor reads it, through findOneForMosaico.
    headCss: {
      type: String,
      default: '',
      // The route refuses it first, with its own error code; this bound only
      // catches a write that does not go through updateMosaico.
      maxlength: HEAD_CSS_MAX_LENGTH,
    },
    // _user can't be required: the bootstrap account has none to set
    _user: { type: ObjectId, ref: UserModel, alias: 'userId' },
    // replicate user name for ordering purpose
    author: {
      type: String,
      set: normalizeString,
      alias: 'userName',
    },
    _workspace: {
      type: ObjectId,
      ref: WorkspaceModel,
      required: false,
      alias: 'workspace',
    },
    _parentFolder: {
      type: ObjectId,
      ref: FolderModel,
      required: false,
    },
    _wireframe: {
      type: ObjectId,
      required: true,
      ref: TemplateModel,
      // Ideally we should have run a script to migrate fields
      // • don't have time
      // • so just make an alias
      alias: 'templateId',
    },
    // replicate wireframe name for ordering purpose
    wireframe: {
      type: String,
      set: normalizeString,
      // Ideally we should have run a script to migrate fields
      // • don't have time
      // • so just make an alias
      alias: 'templateName',
    },
    // _company can't be required: the bootstrap account has none
    _company: {
      type: ObjectId,
      ref: GroupModel,
      // Ideally we should have run a script to migrate fields
      // • don't have time
      // • so just make an alias
      alias: 'group',
    },
    tags: [
      {
        type: String,
      },
    ],
    // --- Editorial metadata (behind the company's emailMetadata.enabled flag) ---
    // Single field: no A/B variants in this phase.
    subject: {
      type: String,
      // Both ends of an email header have a practical ceiling; nothing else would
      // bound this field.
      maxlength: 255,
    },
    plannedSendDate: {
      type: Date,
    },
    // Strict reference to the company's own taxonomy — no free text. Validated
    // against the mailing's company and the `emailType` taxonomy on write.
    // NOTE: the preheader is deliberately NOT a field here, and not part of the
    // metadata this phase edits at all. It is a template property living in
    // `data`, editable where it always has been — the template's own options in
    // the editor. Bringing it into the metadata would mean changing how our
    // templates declare it, which is a product question still to be settled.
    _emailType: {
      type: ObjectId,
      ref: TaxonomyItemModel,
    },
    // The second classification dimension: is there a human decision for this
    // particular send? Independent of the type — a password reset is
    // transactional AND automated. Two closed values, so unlike the type this one
    // is an enum and not a taxonomy: a company may not add a third.
    //
    // No index: nothing filters on it yet, and #1081 removed exactly this kind of
    // index-with-no-reader.
    trigger: {
      type: String,
      enum: EmailTriggerValues,
    },
    // Quality control findings the team chose to ignore on this email (the
    // quality drawer's "Ignore"). Keyed by the finding's fingerprint — rule,
    // block, property and a hash of the faulty value — so an ignored finding
    // comes back on its own once its content changes. Shared by everyone who
    // edits the email. Bounded by MAX_QUALITY_IGNORES in mailing-quality.service.
    qualityIgnores: {
      type: [
        {
          _id: false,
          fingerprint: { type: String, required: true, maxlength: 512 },
          ruleId: { type: String, maxlength: 64 },
          // Who ignored it is kept for audit and shown to nobody: the JSON
          // transform below drops the whole list, and the editor's metadata
          // (findOneForMosaico) keeps only the fingerprints. Never
          // `select: false`: Mongoose would add `qualityIgnores._user: 0` to
          // the lists' projection, which already excludes `qualityIgnores`,
          // and MongoDB 4.4+ rejects that path collision.
          _user: { type: ObjectId, ref: UserModel },
          ignoredAt: { type: Date, default: Date.now },
        },
      ],
      default: undefined,
    },
    // http://mongoosejs.com/docs/schematypes.html#mixed
    data: {},
    espIds: {
      type: [],
    },
    // The library entries the email's composed blocks were inserted from
    // (ADR 0027), each once: derived by the model from `data` at every write
    // of it (library-entries.js), never taken from a request. Outside `data`,
    // so checkModel never sees it. Kept out of every response until #1546
    // decides who may see where an entry is used: unselected by default, and
    // dropped by toJSON for a document that just derived it.
    libraryEntries: {
      type: [{ type: ObjectId, ref: PersonalizedBlocksModel }],
      default: [],
      select: false,
    },
  },
  {
    timestamps: true,
    toJSON: {
      virtuals: true,
      // The ignored quality findings reach the editor with its own metadata
      // (findOneForMosaico) and nowhere else: no API answer carries them, nor
      // the ids of who ignored them. The library entries are shown to no one
      // until #1546 (ADR 0027).
      transform: (_doc, ret) => {
        delete ret.qualityIgnores;
        delete ret.libraryEntries;
        return ret;
      },
    },
    // Derived, so never a reason to refuse a save: setting an array would
    // otherwise make every save of the content check and bump the version,
    // and turn two saves in a row into a VersionError.
    skipVersioning: { libraryEntries: true },
  }
);

deriveLibraryEntries(MailingSchema);

MailingSchema.pre('find', function () {
  this._startTime = Date.now();
});

MailingSchema.post('find', function () {
  if (this._startTime != null) {
    logger.log('find Mailing Runtime: ', Date.now() - this._startTime);
  }
  this._startTime = null;
});
MailingSchema.plugin(mongoosePaginate);

MailingSchema.methods.duplicate = function duplicate(_user) {
  const oldId = this._id.toString();
  const newId = Types.ObjectId();
  this._id = newId;
  this.name = `${this.name.trim()} copy`;
  this.isNew = true;
  this.espIds = [];
  // The subject, the typology and the trigger describe the email and are worth
  // keeping — a copy of an automated transactional email is still one; a planned
  // send date belongs to one campaign and must not be inherited.
  this.plannedSendDate = undefined;
  // Ignored quality findings are a decision about the original: the copy is
  // reviewed afresh (MAILING_COPY_OMITTED_FIELDS says the same for copies).
  this.qualityIgnores = undefined;
  this.createdAt = new Date();
  this.updatedAt = new Date();
  // set new user
  if (_user.id) {
    this._user = _user._id;
    this.author = _user.name;
  }
  // update all templates infos
  if (this.data) {
    let data = JSON.stringify(this.data);

    const replaceRegexp = new RegExp(oldId, 'gm');
    data = data.replace(replaceRegexp, String(newId));
    this.data = keepBlockInformationFields(JSON.parse(data));
    this.markModified('data');
  }

  return this;
};
MailingSchema.index({ createdAt: 1 });
MailingSchema.index({ createdAt: -1 });
MailingSchema.index({ updatedAt: 1 });
MailingSchema.index({ updatedAt: -1 });
MailingSchema.index({ name: 1 });
MailingSchema.index({ name: -1 });
MailingSchema.index({ author: 1 });
MailingSchema.index({ author: -1 });
MailingSchema.index({ wireframe: 1 });
MailingSchema.index({ wireframe: -1 });
MailingSchema.index({ tags: 1 });
MailingSchema.index({ tags: -1 });
MailingSchema.index({ _company: 1, tags: 1 });
MailingSchema.index({ _company: 1, _parentFolder: 1, updatedAt: -1 });
MailingSchema.index({ _company: 1, _workspace: 1, updatedAt: -1 });
// The same, by creation: list_mailings sorts by either (MCP, #1804).
MailingSchema.index({ _company: 1, _parentFolder: 1, createdAt: -1 });
MailingSchema.index({ _company: 1, _workspace: 1, createdAt: -1 });
// Admin group-wide listing (GET /groups/:groupId/mailings → group.controller
// readMailings) sorts ALL of a company's mailings by one column. Without a
// composite { _company, <sortField> } index, Mongo scans a global single-field
// index and filters _company doc-by-doc, which times out on large companies.
// One index per sortable column of the admin table (admin-table.vue); a single
// direction suffices since Mongo can read an index in reverse. The sort by
// creation is served by the first two keys of the index of the emails by
// creation below.
MailingSchema.index({ _company: 1, updatedAt: -1 });
// The Activity page counts the emails made from a template, by month (ADR
// 0030). Created in production before the release.
MailingSchema.index({ _company: 1, _wireframe: 1, createdAt: 1 });
// The emails of a company by creation, one index for every read on them
// (ADR 0030): the admin table sorted by creation (its first two keys), the
// Activity page's emails of a month newest first with `_id` breaking the ties
// (the keyset cursor needs `_id` in the index, or MongoDB reads and sorts the
// whole month for each page), the count of a period and the users who created
// an email in a month, read from the keys alone (`_user` closes it), and the
// oldest email of a company. It replaces `{ _company, createdAt: -1 }`,
// `{ _company, createdAt, _user }` and `{ _company, createdAt: -1, _id: -1 }`.
// Created in production before the release.
MailingSchema.index({ _company: 1, createdAt: -1, _id: -1, _user: 1 });
// The emails exported to an ESP, newest first, for the Activity page (ADR
// 0030). Partial: only the emails with an export are in it, a small share of
// a company's emails, so that a page reads exported emails only. The query
// must repeat the filter `'espIds.0': { $exists: true }` for MongoDB to use
// it. MongoDB 4.0 holds one index per key pattern, whatever its options: the
// trailing `name` (which the list shows) keeps the pattern apart from the
// index of the emails by creation above. Created in production before the release, in the background.
MailingSchema.index(
  { _company: 1, createdAt: -1, _id: -1, name: 1 },
  {
    name: 'activity_esp_exports',
    partialFilterExpression: { 'espIds.0': { $exists: true } },
  }
);
// The columns that tie (a name, a template, an author) end in `_id`: the
// listings sort them with `_id` as a tie-break (findForApiWithPagination), and
// an index that stops before it cannot serve that sort, so MongoDB would read
// and sort every email instead of the first page.
// It also holds where each email is: the search across workspaces (ADR 0007)
// matches a name and checks its location on the keys alone, without reading
// an email. Its first three fields still serve the sort by name.
MailingSchema.index({
  _company: 1,
  name: 1,
  _id: 1,
  _parentFolder: 1,
  _workspace: 1,
});
MailingSchema.index({ _company: 1, wireframe: 1, _id: 1 });
MailingSchema.index({ _company: 1, author: 1, _id: 1 });
// Editorial metadata filters on the mailing listing, same reasoning as above:
// the `_company` prefix is what keeps the query from scanning a global index.
MailingSchema.index({ _company: 1, _emailType: 1 });
MailingSchema.index({ _company: 1, plannedSendDate: -1 });
MailingSchema.index({ _user: 1 });
MailingSchema.index({ _parentFolder: 1 });
// "Which emails use library entry X" (ADR 0027), for synchronised blocks
// (#1545) and usage statistics (#1546). Multikey.
MailingSchema.index({ libraryEntries: 1 });

MailingSchema.statics.findForApi = async function findForApi(query = {}) {
  return this.find(query, MAILING_LIST_PROJECTION);
};

// The sort keys whose values tie often (see the indexes above).
const TIED_SORT_KEYS = ['name', 'author', 'wireframe'];

MailingSchema.statics.findForApiWithPagination = async function findForApiWithPagination(
  query = {}
) {
  // `countScope`, when set, stands for the scope of the query in its count
  // (the listing's filters still apply): a narrower one an index serves alone.
  const {
    paginationJSON,
    filtersJSON,
    maxTimeMS,
    countScope,
    ...restQuery
  } = query;
  const filters = {};
  const additionalQueryParams = {};

  if (paginationJSON && paginationJSON.page && paginationJSON.itemsPerPage) {
    if (paginationJSON.itemsPerPage !== -1) {
      additionalQueryParams.page = paginationJSON.page;
      additionalQueryParams.limit = parseInt(paginationJSON.itemsPerPage);
    } else {
      additionalQueryParams.pagination = false;
    }
  }

  if (
    Array.isArray(paginationJSON?.sortBy) &&
    Array.isArray(paginationJSON?.sortDesc)
  ) {
    let sortByKey;
    switch (paginationJSON.sortBy[0]) {
      case 'templateName':
        sortByKey = 'wireframe';
        break;
      case 'userName':
        sortByKey = 'author';
        break;
      default:
        [sortByKey] = paginationJSON.sortBy;
    }

    const direction = paginationJSON.sortDesc[0] ? -1 : 1;
    // A name, a template or an author ties often: `_id` breaks the ties, or
    // MongoDB may repeat or skip an email from one page to the next. Dates
    // hardly ever tie, and their indexes serve the sort as it is.
    additionalQueryParams.sort = TIED_SORT_KEYS.includes(sortByKey)
      ? { [sortByKey]: direction, _id: direction }
      : { [sortByKey]: direction };
  }
  if (filtersJSON) {
    if (filtersJSON.name) {
      // Escape regex metacharacters to avoid ReDoS and accidental pattern injection.
      const escapedName = filtersJSON.name.replace(
        /[.*+?^${}()|[\]\\]/g,
        '\\$&'
      );
      filters.name = { $regex: escapedName, $options: 'i' };
    }

    if (
      Array.isArray(filtersJSON.templates) &&
      filtersJSON.templates?.length > 0
    ) {
      filters._wireframe = { $in: filtersJSON.templates };
    }

    if (Array.isArray(filtersJSON.tags) && filtersJSON.tags?.length > 0) {
      filters.tags = { $in: filtersJSON.tags };
    }

    if (filtersJSON.createdAtStart) {
      filters.createdAt = { $gte: new Date(filtersJSON.createdAtStart) };
    }

    if (filtersJSON.createdAtEnd) {
      filters.createdAt = {
        ...(filters.createdAt || {}),
        $lt: new Date(filtersJSON.createdAtEnd),
      };
    }

    if (filtersJSON.updatedAtStart) {
      filters.updatedAt = { $gte: new Date(filtersJSON.updatedAtStart) };
    }

    if (filtersJSON.updatedAtEnd) {
      filters.updatedAt = {
        ...(filters.updatedAt || {}),
        $lt: new Date(filtersJSON.updatedAtEnd),
      };
    }
  }

  const pageQuery = { ...restQuery, ...filters };
  const countQuery = countScope ? { ...countScope, ...filters } : pageQuery;

  const result = await this.paginate(pageQuery, {
    projection: {
      id: '$_id',
      name: 1,
      group: '$_company',
      wireframe: 1,
      templateId: '$_wireframe',
      author: 1,
      userId: '$_user',
      tags: 1,
      _workspace: 1,
      _parentFolder: 1,
      espIds: 1,
      // What a mailing's status reads besides its approval (MCP, ADR 0012).
      subject: 1,
      plannedSendDate: 1,
      updatedAt: 1,
      createdAt: 1,
    },
    lean: true,
    ...additionalQueryParams,
    // A time limit, on the page and on its count, when the caller sets one.
    ...(maxTimeMS && {
      options: { maxTimeMS },
      useCustomCountFn: () =>
        this.countDocuments(countQuery).maxTimeMS(maxTimeMS).exec(),
    }),
  });

  const { docs, ...restPaginationProperties } = result;

  const ids = docs.map((doc) => doc._id);

  // Derive the preview-badge flag without transferring the (potentially large)
  // rendered-email HTML for every row. A find() projection can't compute a
  // boolean from `previewHtml` because mongoose-paginate-v2 uses .find(), whose
  // projection rejects aggregation expressions ($ne/$cond/$ifNull) — so we fetch
  // only the _ids that have it. This _id-only query is cheap.
  //
  // "Has a preview" means non-empty, not merely present: the download/FTP flow
  // sends `previewHtml` verbatim as the email body (mailing.service.js), so an
  // empty string is nothing to download. Matches the `!!previewHtml` semantics
  // used by the other listing path (findWithHasPreview).
  const mailingsWithHtmlPreview = await this.find(
    { _id: { $in: ids }, previewHtml: { $exists: true, $nin: [null, ''] } },
    { _id: 1 }
  ).lean();
  const mailingsWithHtmlPreviewSet = new Set(
    mailingsWithHtmlPreview.map((mailing) => mailing._id.toString())
  );

  // Get unresolved comment counts for each mailing
  const Comment = mongoose.models[CommentModel];
  let commentCountsMap = {};
  let approvedMailingIds = new Set();
  if (Comment) {
    approvedMailingIds = new Set(await Comment.findApprovedMailingIds(ids));
    // Never a reply nor an approval (ADR 0020), as the editor counts them.
    commentCountsMap = await Comment.countUnresolvedByMailings(ids);
  }

  // Strip previewHtml defensively: the projection above already omits it, but
  // destructuring it out here keeps the "never serve the blob in the listing"
  // invariant even if a future change reprojects it. `hasHtmlPreview` carries
  // the only bit the client needs.
  const finalDocs = docs.map(({ previewHtml: _previewHtml, ...doc }) => ({
    ...doc,
    hasHtmlPreview: mailingsWithHtmlPreviewSet.has(doc._id.toString()),
    unresolvedCommentsCount: commentCountsMap[doc._id.toString()] || 0,
    isApproved: approvedMailingIds.has(doc._id.toString()),
  }));

  const convertedResultMailingDocs = finalDocs.map(
    ({ wireframe, author, ...doc }) => ({
      templateName: wireframe,
      userName: author,
      ...doc,
    })
  );

  return { docs: convertedResultMailingDocs, ...restPaginationProperties };
};

// addTagsToEmail method to add tags to an email and increment the usage count
MailingSchema.statics.addTagsToEmail = async function addTagsToEmail(
  emailId,
  tagLabels
) {
  const email = await this.findById(emailId);
  if (email) {
    email.tags.push(...tagLabels);
    await email.save();
    await mongoose.models.Tag.updateMany(
      { label: { $in: tagLabels }, companyId: email._company },
      { $inc: { usageCount: 1 } }
    );
  }
};

MailingSchema.statics.findTags = async function findTags(query = {}) {
  const { _company: companyId } = query;

  // Find tags by company ID and sort them alphabetically by label
  const tags = await mongoose.models.Tag.find({ companyId })
    .sort({ label: 1 }) // Sort tags by label in ascending order
    .lean();

  return tags.map(({ label }) => label);
};

// removeTagsFromEmail method to remove tags from an email and decrement the usage count
MailingSchema.statics.removeTagsFromEmail = async function removeTagsFromEmail(
  emailId,
  tagLabels
) {
  // Find the email by ID
  const email = await this.findById(emailId);
  if (email) {
    // Remove the specified tags from the email
    email.tags = email.tags.filter((label) => !tagLabels.includes(label));
    await email.save();

    await this.releaseTags(email._company, tagLabels);
  }
};

// releaseTags: one use less for each tag of a company, and the tags no longer
// used are deleted. Also called once an email is deleted, with its tags.
MailingSchema.statics.releaseTags = async function releaseTags(
  companyId,
  tagLabels
) {
  // Decrement the usage count for the specified tags
  await mongoose.models.Tag.updateMany(
    { label: { $in: tagLabels }, companyId },
    { $inc: { usageCount: -1 } }
  );

  // Retrieve the updated tags to check their usage count
  const updatedTags = await mongoose.models.Tag.find({
    label: { $in: tagLabels },
    companyId,
  });

  // Delete tags with a usage count of zero
  const tagsToRemove = updatedTags
    .filter((tag) => tag.usageCount <= 0)
    .map((tag) => tag._id);
  if (tagsToRemove.length > 0) {
    await mongoose.models.Tag.deleteMany({ _id: { $in: tagsToRemove } });
  }
};

const translations = {
  en: _.assignIn(
    {},
    require('../../../public/lang/mosaico-en.json'),
    require('../../../public/lang/badsender-en')
  ),
  fr: _.assignIn(
    {},
    require('../../../public/lang/mosaico-fr.json'),
    require('../../../public/lang/badsender-fr')
  ),
};

/**
 * @apiDefine mailingMosaico
 * @apiSuccess {Object} metadata
 * @apiSuccess {String} metadata.id id
 * @apiSuccess {String} metadata.templateId id of the template
 * @apiSuccess {String} metadata.name name
 * @apiSuccess {String} metadata.template the URL where Mosaico will fetch the markup
 * @apiSuccess {Boolean} metadata.htmlBlockEnabled whereas the "HTML code" block shows up in the palette
 * @apiSuccess {String} metadata.headCss stylesheet injected into the &lt;head&gt; of this mailing's export
 * @apiSuccess {Boolean} metadata.blockBuilderEnabled whereas the block builder shows up in the palette
 * @apiSuccess {Object} metadata.url an object of useful urls for Mosaico
 * @apiSuccess {String} metadata.url.update update URL
 * @apiSuccess {String} metadata.url.send send by mail URL
 * @apiSuccess {String} metadata.url.zip zip download URL
 * @apiSuccess {Object} metadata.assets templates assets list
 * @apiSuccess {Object} metadata.imagesUrl all API images endpoints for Mosaico
 * @apiSuccess {String} metadata.imagesUrl.images
 * @apiSuccess {String} metadata.imagesUrl.crop
 * @apiSuccess {String} metadata.imagesUrl.cover
 * @apiSuccess {String} metadata.imagesUrl.placeholder
 * @apiSuccess {String} metadata.editorIcon configuration for top-right icon
 * @apiSuccess {String} metadata.editorIcon.logoPath `src` of the logo
 * @apiSuccess {String} metadata.editorIcon.logoUrl link `href`
 * @apiSuccess {String} metadata.editorIcon.logoAlt alt text
 */

MailingSchema.statics.findOneForMosaico = async function findOneForMosaico(
  user,
  query = {},
  lang = 'fr'
) {
  const mailing = await this.findOne(query)
    .populate({
      path: '_company',
      select: { id: 1, name: 1 },
    })
    .populate({
      path: '_wireframe',
      select: {
        _id: 1,
        name: 1,
        _company: 1,
        assets: 1,
        trackingConfig: 1,
        qualitySettings: 1,
        ...TEMPLATE_FLAG_PROJECTION,
      },
    });
  if (!mailing) return mailing;

  // group is needed to check zip format
  // • a mailing without a group is from the "admin"
  // • so group configuration will be find on the template
  // • admin will have the same option as a company user
  const Groups = mongoose.models[GroupModel];
  const group = await Groups.findById(mailing._wireframe._company);
  if (!group) return group;

  // we try to keep a response as close as possible as the config used in the mosaico editor
  const mailingId = mailing._id;
  const groupId = group._id;
  const templateId = mailing._wireframe._id;

  // Which AI features the editor offers: each needs to be on, with an active
  // integration. Lazy require to avoid a circular dependency.
  const aiFeatureService = require('../ai-feature/ai-feature.service');
  const templateFlags = await aiFeatureService.getEditorFeatureFlags({
    groupId,
    group,
  });
  const { hasTranslationFeature } = templateFlags;

  // Editorial metadata for the editor's email-settings section, when the company
  // opted in. The policy — which company the typology list is scoped to, what to
  // do when the mailing and its template disagree — belongs with the write path
  // that has to stay consistent with it, not in this schema.
  //
  // Lazy require to avoid a circular dependency, like aiFeatureService above:
  // the service reaches models.common, which reaches back here.
  const mailingMetadataService = require('./mailing-metadata.service.js');
  const editorMetadata = await mailingMetadataService.buildEditorMetadata({
    mailing,
    group,
  });

  // Whether a save from the editor would be accepted where the email lives
  // (its workspace or folder), the capability apart: the editor locks itself
  // instead of offering a save the server refuses. Lazy require, as above.
  const mailingService = require('./mailing.service.js');
  const canWrite = await mailingService.userCanEditMailing(user, mailing);

  // Text generation as the routes judge it, for the company billed, which may
  // not be the template's: known before the editor starts so that every way
  // into the AI actions is hidden at once (ADR 0020). Lazy require, as above.
  const {
    textGenerationForEditor,
  } = require('../text-generation/billed-company.js');
  const {
    textGenerationSkills,
    canUseTextGeneration,
  } = await textGenerationForEditor({
    user,
    mailing,
    templateGroup: group,
    templateFlags,
    canWrite,
  });

  // Lazy require like the services above: share-link.service reaches
  // models.common, which reaches back here.
  const shareLinkService = require('../share-link/share-link.service.js');
  // The company the server judges a link by, not always the template's.
  const { allowed: shareLinksEnabled } = await shareLinkService.companySharing(
    await shareLinkService.sharingCompanyOf(mailing)
  );

  let redirectUrl = null;

  // The bootstrap account stays in the settings; a super admin goes back to
  // the module, like a company admin (ADR 0002, amended).
  if (isBootstrapAccount(user)) {
    redirectUrl = `/groups/${groupId}?redirectTab=mailings`;
  } else {
    // Target the Email Builder route directly (`/mailings`), not the app root
    // (`/`). The root only redirects to the first enabled module and was
    // dropping the query string, landing the user on an empty page with no
    // sidebar. `/mailings?fid=/wid=` mounts the workspace tree on the right
    // folder/workspace.
    redirectUrl = mailing?._parentFolder
      ? `/mailings?fid=${mailing._parentFolder}`
      : `/mailings?wid=${mailing._workspace}`;
  }

  return {
    metadata: {
      id: mailingId,
      groupId: groupId,
      templateId,
      name: mailing.name,
      hasHtmlPreview: !!mailing.previewHtml,
      canWrite,
      hasTranslationFeature,
      // The skills of text generation that run for the company billed: each
      // action of the editor is offered only while the skill it calls is there.
      textGenerationSkills,
      // The AI actions of the editor, for this user on this email: their one
      // condition in the editor.
      canUseTextGeneration,
      // Drive palette visibility of the two synthetic blocks only — their
      // definitions are always injected client-side. Independent of each other.
      // Named after the descriptors' flags, which the editor reads them by.
      // See docs/plans/html-code-block.md
      ...syntheticBlockFlagsOf(mailing._wireframe),
      // The editor injects this into the <head> of every export it produces.
      // Gated by the same flag as the HTML code block it exists to style.
      headCss: mailing.headCss || '',
      // Mosaico's template loading URL
      template: `/api/templates/${templateId}/markup`,
      url: {
        update: `/api/mailings/${mailingId}/mosaico`,
        send: `/api/mailings/${mailingId}/mosaico/send-test-mail`,
        zip: `/api/mailings/${mailingId}/mosaico/download-zip`,
        profileList: `/api/profiles/${groupId}/profile-list-for-editor`,
        sendCampaignMail: `/api/profiles/${mailingId}/send-campaign-mail`,
        qualityIgnores: `/api/mailings/${mailingId}/quality-ignores`,
        qualityResources: `/api/mailings/${mailingId}/quality/resources`,
        // Absent when the company turned the preview links off: the editor
        // shows the sharing section only when the address is there.
        ...(shareLinksEnabled && {
          shareLinks: `/api/mailings/${mailingId}/share-links`,
        }),
      },
      // The limit the sharing section quotes, from the service that holds it.
      ...(shareLinksEnabled && {
        shareLinks: { maxActive: shareLinkService.MAX_ACTIVE_LINKS },
      }),
      // Fingerprints of the quality findings ignored on this email.
      qualityIgnores: (mailing.qualityIgnores || []).map(
        (ignore) => ignore.fingerprint
      ),
      downloadConfig: {
        cdnImages: group.downloadMailingWithCdnImages,
        cdnButtonLabel: group.cdnButtonLabel,
        ftpImages: group.downloadMailingWithFtpImages,
        ftpButtonLabel: group.ftpButtonLabel,
      },
      trackingConfig: resolveTrackingConfig(group, mailing._wireframe),
      // Every check's state and thresholds for this mailing: its template's,
      // else its group's, else the defaults (ADR 0009).
      qualitySettings: resolveQualitySettings(group, mailing._wireframe),
      fileuploadConfig: {
        url: {
          mailing: `/api/images/gallery/${mailingId}`,
          template: `/api/images/gallery/${templateId}`,
        },
      },
      imagesUrl: {
        images: '/api/images/',
        crop: '/api/images/crop/',
        cover: '/api/images/cover/',
        placeholder: '/api/images/placeholder/',
      },
      assets: mailing._wireframe.assets,
      editorIcon: { ...config.brandOptions.editorIcon, logoUrl: redirectUrl },
      // Spread so both keys are simply absent when the company opted out, rather
      // than present and undefined — the editor tests for presence.
      ...(editorMetadata || {}),
    },
    titleToken: 'BADSENDER Responsive Email Designer',
    // TODO: should be in metadata
    // we will keep those URLS here for better control
    // • don't prepend basePath
    // • CORS errors can occur while using browserSync
    fileuploadConfig: {
      url: {
        mailing: `/api/images/gallery/${mailingId}`,
        template: `/api/images/gallery/${templateId}`,
      },
    },
    // TODO: this should be name downloadConfig and should be in metadata
    // this will be used to configure 2 DL options in UI
    download: {
      cdnImages: group.downloadMailingWithCdnImages,
      cdnButtonLabel: group.cdnButtonLabel,
      ftpImages: group.downloadMailingWithFtpImages,
      ftpButtonLabel: group.ftpButtonLabel,
    },
    // Mosaico absolutely need an object as `data`
    data: mailing.data || {},
    lang,
    strings: translations[lang],
  };
};

module.exports = MailingSchema;
