'use strict';

const { disableOutboundKeepAlive } = require('./utils/outbound-keep-alive.js');
// First, before any module can make an outbound call.
disableOutboundKeepAlive();

const path = require('path');
const chalk = require('chalk');
const crypto = require('crypto');
const bodyParser = require('body-parser');
const express = require('express');
const session = require('express-session');
const MongoDBStore = require('connect-mongodb-session')(session);
const mongoose = require('mongoose');
const cookieParser = require('cookie-parser');
const compression = require('compression');
const favicon = require('express-favicon');
const passport = require('passport');
const moment = require('moment');
const { Nuxt, Builder } = require('nuxt');

const terminate = require('./utils/terminate.js');
const cluster = require('cluster');

const config = require('./node.config.js');
const { assertNoDevDefaults } = require('./config/dev-defaults.js');
const { sessionCookieOptions, forceHttps } = require('./utils/https-only.js');
const { shouldCompress } = require('./utils/compression-filter.js');
const {
  isReturnPath,
  samlReturnPath,
} = require('../shared/access/return-path.js');
const nuxtConfig = require('../../nuxt.config.js');
const logger = require('./utils/logger.js');
const { connectDatabase } = require('./utils/connect-database.js');
const {
  openSessionStore,
  deferMiddleware,
} = require('./utils/session-store.js');
const versionRouter = require('./version/version.routes');
const groupRouter = require('./group/group.routes');
const workspaceRouter = require('./workspace/workspace.routes');
const personalizedBlockRouter = require('./personalized-blocks/personalized-block-routes.js');
const folderRouter = require('./folder/folder.routes');
const profileRouter = require('./profile/profile.routes');
const mailingRouter = require('./mailing/mailing.routes');
const templateRouter = require('./template/template.routes');
const userRouter = require('./user/user.routes');
const selectedGroupRouter = require('./account/selected-group.routes');
const {
  attachSelectedGroup,
  forgetSessionSelection,
} = require('./account/selected-group.js');
const imageRouter = require('./image/image.routes');
const accountRouter = require('./account/account.routes');
const EmailGroupRouter = require('./emails-group/emails-group.routes');
const {
  mailingCommentsRouter,
  commentsRouter,
} = require('./comment/comment.routes.js');
const crmIntelligenceRouter = require('./crm-intelligence/crm-intelligence.routes.js');
const integrationRouter = require('./integration/integration.routes.js');
const feedMappingRouter = require('./feed-mapping/feed-mapping.routes.js');
const taxonomyRouter = require('./taxonomy/taxonomy.routes.js');
const dimensionRouter = require('./taxonomy/dimension.routes.js');
const dashboardRouter = require('./dashboard/dashboard.routes.js');
const sessionValidationMiddleware = require('./account/session-validation.middleware.js');
const {
  updateSessionTracking,
} = require('./account/session-tracking.helper.js');
const aiFeatureRouter = require('./ai-feature/ai-feature.routes');
const {
  skillsRouter: aiSkillsRouter,
  expertiseRouter: aiExpertiseRouter,
  invocationsRouter: aiInvocationsRouter,
  skillsImportBodyParser: aiSkillsImportBodyParser,
  skillsSourceRouter: aiSkillsSourceRouter,
} = require('./ai-skill/ai-skill.routes');
const mcpFeedbackRouter = require('./mcp/mcp-feedback.routes.js');
const mcpClientRouter = require('./mcp/mcp-client.routes.js');
const {
  connectedApplicationsRouter,
  groupConnectedApplicationsRouter,
} = require('./mcp/connected-application.routes.js');
const relayedImagesRouter = require('./mcp/mcp-relayed-images.routes.js');
const { mountMcp } = require('./mcp/mcp-http.js');
const { oauthBodyParsers, jwksOf } = require('./mcp/mcp-oauth.js');
const { McpOAuthAdapter } = require('./mcp/mcp-oauth-adapter.js');
const { siteOrigin } = require('./utils/site-origin.js');
const aiPlaygroundRouter = require('./ai-playground/ai-playground.routes');
const translationRouter = require('./translation/translation.routes');
const { workerCount } = require('./utils/worker-count.js');
const textGenerationRouter = require('./text-generation/text-generation.routes.js');
const { aiBodyParser, AI_ROUTE_PATHS } = require('./ai-usage/ai-rate-limit.js');

process.env.TMPDIR = path.join(process.env.HOME, 'badsender-vips');

const cpuCount = require('os').cpus().length;
const workers = workerCount({ cpuCount });

if (cluster.isMaster) {
  // Before any worker: a worker that fails on start is forked again.
  assertNoDevDefaults(config, process.env.NODE_ENV);
  // A WORKERS above the CPU count falls back to a single worker, not to the
  // CPU count, and used to do so silently. Left as is: each worker gets its
  // own heap limit, so capping instead would multiply the memory an instance
  // needs on the next deploy. Said out loud until the instances are sized.
  if (process.env.WORKERS > cpuCount) {
    logger.warn(
      `WORKERS=${process.env.WORKERS} exceeds the ${cpuCount} CPUs available: running a single worker`
    );
  }
  logger.log(chalk.cyan('start cluster with %s workers'), workers);

  for (let i = 0; i < workers; ++i) {
    const worker = cluster.fork().process;
    logger.log(chalk.green('worker %s started.'), worker.pid);
  }

  cluster.on('exit', function (worker) {
    logger.log(
      chalk.bgYellow('worker %s died. restart...'),
      worker.process.pid
    );
    cluster.fork();
  });
} else {
  const app = express();

  // Resolved once Mongoose has connected, at the end of the startup below.
  let databaseOpened;
  const databaseOpen = new Promise((resolve) => {
    databaseOpened = resolve;
  });

  // The session store opens its own connection: started once the database
  // answers, it no longer times out while the app is still loading.
  const sessionReady = databaseOpen
    .then(() =>
      openSessionStore({
        createStore: (callback) =>
          new MongoDBStore(
            { uri: config.database, collection: 'sessions' },
            callback
          ),
        logger,
      })
    )
    .then((store) =>
      session({
        secret: config.sessionSecret,
        name: 'badsender.sid',
        resave: false,
        saveUninitialized: false,
        store: store,
        rolling: true, // Reset cookie expiry on each request (idle timeout)
        // The platform's proxy ends TLS: its X-Forwarded-Proto tells the
        // session the request was HTTPS, so the secure cookie is set. For the
        // session only, not `trust proxy`: req.ip stays as rate-limit.js reads it.
        proxy: true,
        cookie: sessionCookieOptions(config),
      })
    );

  app.use(deferMiddleware(sessionReady));

  mongoose.set('useFindAndModify', false);
  mongoose.set('useCreateIndex', true);

  const db = mongoose.connection;
  db.on('error', console.error.bind(console, 'connection error:'));
  db.once('open', () => {
    console.log(chalk.green('DB Connection open'));
  });

  app.use(cookieParser());
  // fix size error while downloading a zip
  // https://stackoverflow.com/a/19965089
  // The MCP endpoint takes tool calls, never files (ADR 0012): read before the
  // app's own limit, which would let one call carry 50 MB of arguments.
  app.use('/mcp', bodyParser.json({ limit: '1mb' }));
  // Nor does the authorization server, which anyone may call.
  app.use('/oauth', ...oauthBodyParsers());
  // A skills export is 5 MB at most (ADR 0018).
  app.use('/api/ai-skills/import', aiSkillsImportBodyParser);
  // What a route forwards to an AI provider is 256 KB at most.
  app.use(AI_ROUTE_PATHS, aiBodyParser);
  app.use(bodyParser.json({ limit: '50mb' }));
  app.use(bodyParser.urlencoded({ limit: '50mb', extended: false }));

  // enable gzip compression
  // • file manager uploads are omitted by this
  app.use(
    compression({
      // • this param was used for compression to play gracefully with SSE
      //   but it doesn't solve our chunksize issues
      //   https://github.com/expressjs/compression/issues/86#issuecomment-245377396
      // flush: zlib.Z_SYNC_FLUSH,
      filter: shouldCompress,
    })
  );

  app.use(
    favicon(path.join(__dirname, '../../packages/ui/static/favicon.png'))
  );

  // FORCE HTTPS
  const httpsOnly = forceHttps(config);
  if (httpsOnly) app.use(httpsOnly);

  // ----- TEMPLATES

  // we need to keep a template engine to render Mosaico
  // • we could have done it without one…
  // • …but for fast refactor this will do for now

  app.set('views', path.join(__dirname, './html-templates'));
  app.set('view engine', 'pug');

  // ----- STATIC

  const md5public = require('./md5public.json');
  const maxAge = config.isDev
    ? moment.duration(30, 'minutes')
    : moment.duration(1, 'years');
  const staticOptions = { maxAge: maxAge.as('milliseconds') };
  const compiledStatic = express.static(
    path.join(__dirname, '../../public/dist'),
    staticOptions
  );
  const compiledStaticNoCache = express.static(
    path.join(__dirname, '../../public/dist')
  );
  const apiDocumentationNoCache = express.static(
    path.join(__dirname, '../documentation/api')
  );

  app.locals.md5Url = (url) => {
    // disable md5 on dev
    // better for hot reload
    if (config.isDev) return url;
    if (url in md5public) url = `/${md5public[url]}${url}`;
    return url;
  };

  const removeHash = (req, res, next) => {
    const { md5 } = req.params;
    const staticPath = req.url.replace(`/${md5}`, '');
    req._restoreUrl = req.url;
    if (md5public[staticPath] === md5) {
      req.url = staticPath;
      // we don't want statics to be cached by the browser if the md5 is invalid
      // pass it to the next static handler which doesn't set cache
    } else {
      // console.log('[MD5] bad hash for', staticPath, md5)
      req._staticPath = staticPath;
    }
    next();
  };

  const restoreUrl = (req, res, next) => {
    // • get here if static middleware fail to find the file
    // • even if the md5 is invalid we ca guess that the file exists
    if (req._staticPath in md5public) {
      // console.log( '[MD5] RESTOREURL – found in md5Public with bad hash', req.url, req._staticPath )
      req.url = req._staticPath;
      // • if not that mean we have an url for another ressource => restore the original url
    } else {
      console.log('[MD5] should be another ressource', req._restoreUrl);
      req.url = req._restoreUrl;
    }
    next();
  };

  // compiled assets
  app.get('/:md5([a-zA-Z0-9]{32})*', removeHash, compiledStatic, restoreUrl);
  app.use(compiledStaticNoCache);

  // committed assets
  app.use(express.static(path.join(__dirname, '../../public')));
  // libs
  app.use(
    '/lib/skins',
    express.static(path.join(__dirname, '../../public/skins'))
  );
  // API documentation
  app.use('/api/documentation', apiDocumentationNoCache);

  // ----- SESSION & I18N

  app.use(logger.logRequest());
  app.use(logger.logResponse());

  // What a copy reads production's skills and expertises with (ADR 0019): a
  // read token, before the session's user is read, so the route knows no one.
  // The logs above keep the method and the path, never the token.
  app.use('/api/skills-source', aiSkillsSourceRouter);

  app.use(passport.initialize());
  app.use(passport.session());

  // The password link opens on a signed-out page: a session of the account
  // left in this browser (current, or replaced since) is closed first, so the
  // link is never lost to a redirection.
  app.get('/account/:email/password/:token', (req, res, next) => {
    if (req.isAuthenticated()) req.logout();
    next();
  });

  // Session validation middleware (checks for session replacement)
  app.use(sessionValidationMiddleware());

  // The selected group on the request's user (ADR 0002, amended), for the
  // routes and for the first server-rendered page.
  app.use(attachSelectedGroup);

  // Where a sign-in through the identity provider that failed lands: the
  // login page, which says it failed (shared with the page's `sso` query).
  const SSO_FAILED = '/account/login?sso=failed';

  app.get(
    '/account/SAML-login',
    (req, res, next) => {
      // This route starts a sign-in, for an email: a response or a request
      // of the identity provider comes back on the POST callback only.
      if (req.query.SAMLResponse || req.query.SAMLRequest || !req.query.email) {
        return res.redirect('/');
      }
      // Where the callback sends the user back: the consent page of a
      // connected application, or home (ADR 0012).
      req.session.returnPath = isReturnPath(req.query.next)
        ? req.query.next
        : undefined;
      // The identity provider posts its answer back cross-site, where the
      // session's lax cookie does not travel: the path goes with the request,
      // as its RelayState, which the identity provider sends back.
      if (req.session.returnPath) req.query.RelayState = req.query.next;
      next();
    },
    passport.authenticate('saml', { failureRedirect: SSO_FAILED }),
    (err, req, res, _next) => {
      console.error('SAML sign-in could not start', err);
      return res.redirect(SSO_FAILED);
    }
  );

  app.post(
    '/SAML-login/callback',
    bodyParser.urlencoded({ extended: false }),
    passport.authenticate('saml', { failureRedirect: SSO_FAILED }),
    async function (req, res) {
      // Update session tracking after SAML login
      await updateSessionTracking(req, req.user);
      const returnPath = samlReturnPath(
        req.body && req.body.RelayState,
        req.session.returnPath
      );
      delete req.session.returnPath;
      res.redirect(returnPath || '/');
    },
    // A response that could not be read (signature, configuration…): the
    // login page says so too, rather than an error page.
    (err, req, res, _next) => {
      console.error('SAML response refused', err);
      return res.redirect(SSO_FAILED);
    }
  );

  // The administrator of the configuration signs in on the login page like
  // everyone, through its rate-limited API; the old admin page is gone.
  app.get(['/account/admin', '/account/login/admin'], (req, res) =>
    res.redirect('/account/login')
  );

  app.get('/account/logout', (req, res) => {
    forgetSessionSelection(req);
    req.logout();
    // Changing accounts on a consent page brings the user back to it.
    const { next } = req.query;
    res.redirect(
      isReturnPath(next)
        ? `/account/login?next=${encodeURIComponent(next)}`
        : '/account/login'
    );
  });

  // The MCP endpoint and LePatron's authorization server (ADR 0012), after
  // the session: the consent reads the app's user.
  mountMcp(app, {
    origin: siteOrigin(),
    // A key of its own, derived from the session's secret.
    cookieKeys: [
      crypto
        .createHmac('sha256', config.sessionSecret)
        .update('mcp-oauth-cookies')
        .digest('base64'),
    ],
    adapter: McpOAuthAdapter,
    // Required outside development, though nothing is signed with them
    // today (opaque tokens, no ID token): without them the provider would
    // use its public development keys, and they will sign the day something
    // is. Do not remove them; changing them disconnects no assistant. See
    // createAuthorizationServer.
    ...(config.mcpOauthJwks && { jwks: jwksOf(config.mcpOauthJwks) }),
  });

  // Passport configuration
  const { GUARD_USER_REDIRECT } = require('./account/auth.guard.js');

  // API routes
  app.use('/api/folders', folderRouter);
  app.use('/api/profiles', profileRouter);
  app.use('/api/workspaces', workspaceRouter);
  app.use('/api/personalized-blocks', personalizedBlockRouter);
  // A company's MCP settings MUST be before groups routes (groups has a
  // catch-all)
  app.use('/api/groups/:groupId/mcp-clients', mcpClientRouter);
  app.use(
    '/api/groups/:groupId/connected-applications',
    groupConnectedApplicationsRouter
  );
  app.use('/api/groups', groupRouter);
  // Comments routes MUST be before mailings routes (mailing has a catch-all)
  app.use('/api/mailings/:mailingId/comments', mailingCommentsRouter);
  app.use('/api/mailings', mailingRouter);
  app.use('/api/templates', templateRouter);
  app.use('/api/users/me/selected-group', selectedGroupRouter);
  app.use('/api/users', userRouter);
  app.use('/api/images', imageRouter);
  // The external images of an assistant's preview, relayed (ADR 0022).
  app.use('/api/relayed-images', relayedImagesRouter);
  app.use('/api/emails-groups', EmailGroupRouter);
  app.use('/api/integrations', integrationRouter);
  app.use('/api/feed-mappings', feedMappingRouter);
  app.use('/api/taxonomy-items', taxonomyRouter);
  app.use('/api/taxonomy-dimensions', dimensionRouter);
  app.use('/api/ai-features', aiFeatureRouter);
  app.use('/api/ai-skills', aiSkillsRouter);
  app.use('/api/ai-expertise', aiExpertiseRouter);
  app.use('/api/mcp-feedbacks', mcpFeedbackRouter);
  app.use('/api/connected-applications', connectedApplicationsRouter);
  app.use('/api/ai-invocations', aiInvocationsRouter);
  app.use('/api/ai-playground', aiPlaygroundRouter);
  app.use('/api/translation', translationRouter);
  app.use('/api/text-generation', textGenerationRouter);
  app.use('/api/account', accountRouter);
  app.use('/api/version', versionRouter);
  app.use('/api/comments', commentsRouter);
  app.use('/api/crm-intelligence', crmIntelligenceRouter);
  app.use('/api/dashboards', dashboardRouter);

  // Mosaico's editor route
  const mosaicoEditor = require('./mailing/mosaico-editor.controller.js');
  app.get(
    '/editor/:mailingId',
    GUARD_USER_REDIRECT,
    mosaicoEditor.exposeHelpersToPug,
    mosaicoEditor.render
  );

  // Public preview of an email, opened from a share link: no session needed.
  const sharePage = require('./share-link/share-page.controller.js');
  app.get('/share/:token', sharePage.renderShare);

  const maintenanceEditor = require('./maintenance/maintenance.controller.js');
  app.get(
    '/maintenance',
    // maintenanceEditor.exposeHelpersToPug,
    maintenanceEditor.render
  );

  const nuxt = new Nuxt(nuxtConfig);
  const isNuxtReady =
    config.isDev && !config.nuxt.preventBuild
      ? new Builder(nuxt).build()
      : nuxt.ready();
  isNuxtReady.then(() => logger.info('Nuxt initialized'));

  app.use(nuxt.render);

  app.use(function apiErrorHandler(err, _req, res, next) {
    logger.error(err);
    // If the response has already started streaming (e.g. an image stream to
    // S3/Cellar aborted mid-flight), we can't send a JSON error body anymore.
    // Delegate to Express' default handler, which closes the connection
    // instead of throwing "Cannot set headers after they are sent".
    if (res.headersSent) return next(err);
    // delete err.config;
    // anything can come here
    // • make sure we have the minimum error informations
    const errStatus = err.status || err.statusCode || (err.status = 500);
    const errMessage = err.message || 'an error as occurred';
    const stack = err.stack ? err.stack : new Error(err).stack;
    const errStack = stack.split('\n').map((line) => line.trim());
    const errorResponse = {
      ...err,
      status: errStatus,
      message: errMessage,
    };
    // we don't want the stack to leak in production mode
    if (config.isDev) errorResponse.stack = errStack;
    res.status(errStatus).json(errorResponse);
  });

  // Connect once the routes and Nuxt are loaded: that load runs without
  // yielding, and on one CPU it can outlast the selection timeout, which then
  // fires before the server's answer is read.
  connectDatabase({
    mongoose,
    uri: config.database,
    options: {
      useNewUrlParser: true,
      useUnifiedTopology: true,
      // Bound the connection pool so a slow query can't starve every other
      // request: without this a few heavy queries make the whole app hang.
      maxPoolSize: 20,
      // Fail fast instead of hanging when no server/connection is available.
      serverSelectionTimeoutMS: 5000,
      // Kill sockets stuck on a query that never returns, releasing the
      // connection back to the pool.
      socketTimeoutMS: 45000,
    },
    logger,
  }).then(databaseOpened);

  const server = app.listen(config.PORT, () => {
    console.log(
      chalk.green('API is listening on port'),
      chalk.cyan(config.PORT),
      chalk.green('on mode'),
      chalk.cyan(config.NODE_ENV)
    );
  });

  const exitHandler = terminate(server, {
    coredump: false,
    timeout: 500,
  });
  //

  process.on('SIGTERM', exitHandler(0, 'SIGTERM'));
  process.on('SIGINT', exitHandler(0, 'SIGINT'));

  process.on('uncaughtException', (err) => {
    console.error('UNCAUGHT EXCEPTION:', err);
    exitHandler(1, 'Uncaught exception');
  });

  process.on('unhandledRejection', (reason) => {
    console.error('UNHANDLED PROMISE REJECTION:', reason);
    exitHandler(1, 'Unhandled promise');
  });

  process.stdout.on('error', function (err) {
    if (err.code === 'EPIPE') {
      exitHandler(1, 'EPIPE Exception');
    }
  });
}
