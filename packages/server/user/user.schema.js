'use strict';

const { Schema } = require('mongoose');
const { ObjectId } = Schema.Types;
const bcrypt = require('bcryptjs');
const validator = require('validator');
const randToken = require('rand-token');
const moment = require('moment');
const mongooseHidden = require('mongoose-hidden')();

const mail = require('../mailing/mail.service.js');
const {
  composeEmail,
  siteOrigin,
  PASSWORD_TEXTS,
  passwordTextsFor,
} = require('../email-templates/email-template.js');
const Roles = require('../account/roles');
const { normalizeString } = require('../utils/model');
const { GroupModel } = require('../constant/model.names.js');
const TwoFactorSchema = require('../two-factor/two-factor.schema.js');
const { METHODS } = require('../two-factor/two-factor.constants.js');
const { isSamlConfigured } = require('../account/saml-config.js');

// The group comes populated with its SSO certificate, read by `status`
// alone: an account's answer never carries it.
function withoutIdpCertificate(doc, ret) {
  ['_company', 'group'].forEach((key) => {
    if (ret[key] && typeof ret[key] === 'object') delete ret[key].idpCert;
  });
  return ret;
}

/**
 * @apiDefine users
 * @apiSuccess {String} id
 * @apiSuccess {String} name
 * @apiSuccess {String} externalUsername
 * @apiSuccess {Date} createdAt creation date
 * @apiSuccess {Date} updatedAt last update date
 * @apiSuccess {String} lang selected langue of the user
 * @apiSuccess {Boolean} isReinitialized wether the password has been reinitialized or not
 * @apiSuccess {Boolean} isDeactivated wether this account has been deactivated or not
 * @apiSuccess {String} role one of the product's roles (packages/shared/access/roles.js)
 * @apiSuccess {String} status on string of `deactivated` | `confirmed` | `password-mail-sent` | `to-be-initialized`
 * @apiSuccess {Object} group The group it belongs to
 * @apiSuccess {String} group.id
 * @apiSuccess {String} group.name
 */

/// ///
// USER
/// ///

const UserSchema = Schema(
  {
    name: { type: String, set: normalizeString },
    role: {
      type: String,
      enum: Object.values(Roles),
      required: false,
    },
    externalUsername: {
      type: String,
      required: false,
    },
    email: {
      type: String,
      required: [true, 'Email address is required'],
      // http://mongoosejs.com/docs/api.html#schematype_SchemaType-unique
      // from mongoose doc:
      // violating the constraint returns an E11000 error from MongoDB when saving, not a Mongoose validation error.
      unique: true,
      validate: [
        {
          validator: validator.isEmail,
          message: '{VALUE} is not a valid email address',
        },
      ],
      set: normalizeString,
    },
    _company: {
      type: ObjectId,
      ref: GroupModel,
      required: [true, 'Group is required'],
      // Ideally we should have run a script to migrate fields
      // • don't have time
      // • so just make an alias
      alias: 'group',
    },
    password: { type: String, set: encodePassword },
    lang: { type: String, default: 'en' },
    token: { type: String },
    tokenExpire: { type: Date },
    isDeactivated: { type: Boolean, default: false },
    // Session management fields
    activeSessionId: { type: String, select: false },
    sessionMetadata: {
      type: {
        ip: String,
        userAgent: String,
        loginTime: Date,
      },
      required: false,
      select: false,
    },
    lastActivity: { type: Date, default: Date.now },
    // Two-factor authentication (ADR 0008): the verification method the
    // member set up, none before the setup or after a reset. What checks it
    // is never sent, nor read unless asked for.
    twoFactorMethod: { type: String, enum: Object.values(METHODS) },
    twoFactor: { type: TwoFactorSchema, select: false },
    // The group a super admin works in (ADR 0002, amended): resolved on every
    // request by account/selected-group.js, fallbacks included.
    _selectedGroup: { type: ObjectId, ref: GroupModel },
    localStorage: {
      type: Map,
      of: Schema.Types.Mixed,
      default: {},
    },
    // AI Playground — daily run quota (ai-playground/services/test-budget).
    // `date` is the YYYY-MM-DD bucket; resets when a run comes in on a new day.
    dailyTestInvocationCount: {
      date: { type: String, default: null },
      count: { type: Number, default: 0 },
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true, transform: withoutIdpCertificate },
    toObject: { virtuals: true },
  }
);

// easily hide keys from toJSON
// https://www.npmjs.com/package/mongoose-hidden
// The users of a company: the Activity call log reads a company's logs through
// its users, so it needs their ids without scanning the collection.
UserSchema.index({ _company: 1 });

UserSchema.plugin(mongooseHidden, {
  hidden: {
    _id: true,
    __v: true,
    password: true,
    token: true,
    activeSessionId: true,
    sessionMetadata: true,
    lastActivity: true,
    twoFactor: true,
  },
});

function encodePassword(password) {
  if (typeof password === 'undefined') return;
  return bcrypt.hashSync(password, 10);
}

// The group's SSO, as the sign-in reads it: entry point, issuer and
// certificate, or the account signs in with a password.
UserSchema.virtual('status').get(function () {
  const status = this.isDeactivated
    ? 'deactivated'
    : isSamlConfigured(this._company)
    ? 'saml-authentication'
    : this.password
    ? 'confirmed'
    : this.token
    ? 'password-mail-sent'
    : 'to-be-initialized';
  return status;
});

UserSchema.virtual('isReinitialized').get(function () {
  if (this.password) return false;
  if (this.token) return true;
  return false;
});

UserSchema.methods.activate = function activate() {
  const user = this;
  user.isDeactivated = false;
  return user.save();
};

UserSchema.methods.deactivate = function deactivate() {
  const user = this;
  user.password = undefined;
  user.token = undefined;
  user.tokenExpire = undefined;
  user.isDeactivated = true;
  return user.save();
};

// Whether the account ever signed in: a sign-in stores its time
// (account/session-tracking.helper.js). The field is not loaded by default:
// read it when the document came without it. An account whose last sign-in
// predates that field is taken as never signed in: it is welcomed.
async function hasSignedIn(user) {
  if (user.isSelected('sessionMetadata')) {
    return Boolean(user.sessionMetadata && user.sessionMetadata.loginTime);
  }
  const stored = await user.constructor
    .findById(user._id)
    .select('+sessionMetadata')
    .lean();
  return Boolean(
    stored && stored.sessionMetadata && stored.sessionMetadata.loginTime
  );
}

// `type` is 'admin' when an administrator resets the account (the current
// password stops working at once and the open sessions end) or 'user' when
// the person asked for a new one (the current password and the open sessions
// keep working until the emailed link is used, so that asking in someone's
// name locks nobody out).
//
// The text follows what the account is, read before the reset clears the
// password (passwordTextsFor): an account that never signed in is welcomed,
// its invitation sent again included; one without a password that signed in
// before (reset, or deactivated and back) is told an administrator reset it.
UserSchema.methods.resetPassword = async function resetPassword(type, lang) {
  const user = this;
  const texts = passwordTextsFor({
    hasPassword: Boolean(user.password),
    hasSignedIn: await hasSignedIn(user),
    askedBy: type === 'user' ? 'user' : 'admin',
  });
  if (type !== 'user') {
    user.password = undefined;
    // No session carries this id: the session validation ends them all.
    user.activeSessionId = randToken.generate(30);
  }
  user.token = randToken.generate(30);
  user.tokenExpire = moment().add(1, 'weeks');
  lang = lang || 'en';

  const updatedUser = await user.save();
  // The address is one segment of the path: encoded, so that a `?`, a `#` or
  // a `/` in it does not cut the link. The `@` stays, a path allows it.
  const email = encodeURIComponent(updatedUser.email).replace(/%40/g, '@');
  const resetUrl = `${siteOrigin()}/account/${email}/password/${user.token}`;
  await mail.send({
    to: updatedUser.email,
    ...composeEmail(texts, lang, { url: resetUrl }),
  });

  return updatedUser;
};

UserSchema.methods.setPassword = async function setPassword(password, lang) {
  const user = this;
  user.token = undefined;
  user.tokenExpire = undefined;
  user.password = password;
  lang = lang || 'en';

  const updatedUser = await user.save();
  const loginUrl = `${siteOrigin()}/account/login`;
  await mail.send({
    to: updatedUser.email,
    ...composeEmail(PASSWORD_TEXTS.confirmation, lang, { url: loginUrl }),
  });
  return updatedUser;
};

UserSchema.methods.comparePassword = function comparePassword(password) {
  if (!this.password) return false;
  return bcrypt.compareSync(password, this.password);
};

UserSchema.statics.findOneForApi = async function findOneForApi(query = {}) {
  const mailing = await this.findOne(query).populate({
    path: '_company',
    select:
      'id name issuer entryPoint idpCert enableCrmIntelligence enableEmailBuilder emailMetadata',
  });
  return mailing;
};

/// ///
// EXPORTS
/// ///

module.exports = UserSchema;
