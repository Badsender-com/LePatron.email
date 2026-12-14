const Vue = require('vue/dist/vue.common');
const { confirmDialog } = require('../../../ext/confirm-dialog');
const { SimpleSelect } = require('../select/simpleSelect');
const {
  listShareLinks,
  createShareLink,
  revokeShareLink,
  copyText,
} = require('./share-link-api');

const {
  SHARE_LINK_EXPIRY,
} = require('../../../../../../shared/quality/limits.js');

const EXPIRY_OPTIONS = SHARE_LINK_EXPIRY.days;
// The 422 of share-link.service.js when the email has all the links it may.
const LIMIT_REACHED_CODE = 'SHARE_LINKS_LIMIT_REACHED';

// « Lien d'aperçu », under the send form of the drawer: a link anyone can
// open without an account, to the last saved version of the email. The active
// links are listed, to copy again or to turn off. A link the server cannot
// show again (no encryption key configured) is shown once, when created.
const ShareLinkPanel = Vue.component('ShareLinkPanel', {
  components: { SimpleSelect },
  props: {
    vm: { type: Object, required: true },
    // The tab is shown: the list is loaded then, and again at each visit, so
    // that links that expired meanwhile are gone.
    active: { type: Boolean, default: false },
  },
  data: () => ({
    expiry: null,
    links: [],
    created: null,
    // The link whose address was just copied: its button says so.
    copiedId: null,
    busy: false,
    // Links being turned off: a second click must not send a second request.
    revoking: [],
    // Said once a link is turned off.
    revokedMessage: '',
    // What « expired » is measured against: the list's last load, then each
    // half minute while the tab is shown.
    now: Date.now(),
  }),
  computed: {
    url() {
      const urls = (this.vm.metadata && this.vm.metadata.url) || {};
      return urls.shareLinks || null;
    },
    // Active links per email, as the server states it with the address.
    maxActiveLinks() {
      const sharing = (this.vm.metadata && this.vm.metadata.shareLinks) || {};
      return sharing.maxActive;
    },
    expiryOptions() {
      return EXPIRY_OPTIONS.map((days) => ({
        code: days,
        label:
          days === 1
            ? this.t('1 day')
            : this.t('__count__ days', { count: days }),
      }));
    },
    days() {
      return this.expiry ? this.expiry.code : SHARE_LINK_EXPIRY.defaultDays;
    },
    activeLinks() {
      return this.links.filter((link) => !this.isExpired(link));
    },
    // Expired while the tab was shown: out of « Liens actifs », said apart
    // until the next visit, when the server lists them no more.
    expiredLinks() {
      return this.links.filter((link) => this.isExpired(link));
    },
  },
  watch: {
    active: {
      immediate: true,
      handler(isActive) {
        if (isActive && this.url) this.refresh();
        clearInterval(this.clock);
        this.clock = isActive
          ? setInterval(() => (this.now = Date.now()), 30000)
          : null;
      },
    },
  },
  beforeDestroy() {
    clearInterval(this.clock);
  },
  created() {
    this.expiry = this.expiryOptions.find((option) => option.code === 7);
  },
  methods: {
    t(key, params) {
      return this.vm.t(key, params);
    },
    // In the language of the page the editor runs in, to the minute, in the
    // author's own clock; the public page shows the same moment in the
    // platform's zone (share-page.controller.js formatDate).
    formatDate(value) {
      return new Date(value).toLocaleString(
        document.documentElement.lang || undefined,
        {
          day: 'numeric',
          month: 'long',
          year: 'numeric',
          hour: '2-digit',
          minute: '2-digit',
        }
      );
    },
    // A link that expired while the tab was shown: the server lists it no
    // more, here it says so until the next visit.
    isExpired(link) {
      return Boolean(link.expiresAt) && new Date(link.expiresAt) <= this.now;
    },
    // Two links of the same day must read differently: when each was made.
    describe(link) {
      const params = {
        name: link.createdBy,
        created: this.formatDate(link.createdAt),
        date: this.formatDate(link.expiresAt),
      };
      if (this.isExpired(link)) {
        return link.createdBy
          ? this.t('quality-share-expired-by', params)
          : this.t('quality-share-expired', params);
      }
      return link.createdBy
        ? this.t('Created __created__ by __name__, until __date__', params)
        : this.t('Created __created__, until __date__', params);
    },
    refresh() {
      return listShareLinks(this.url)
        .then((links) => {
          this.now = Date.now();
          this.links = links;
        })
        .catch(() =>
          this.vm.notifier.error(this.t('The links could not be loaded'))
        );
    },
    create() {
      if (this.busy) return;
      this.busy = true;
      createShareLink(this.url, this.days)
        .then((link) => {
          this.created = link;
          this.copiedId = null;
          this.links = [
            { ...link, url: link.copyable ? link.url : null },
          ].concat(this.links);
          this.$nextTick(
            () => this.$refs.createdUrl && this.$refs.createdUrl.focus()
          );
        })
        .catch((error) => {
          const code =
            error.response &&
            error.response.data &&
            error.response.data.message;
          this.vm.notifier.error(
            code === LIMIT_REACHED_CODE
              ? this.t(
                  'This email already has __count__ active links: turn one off first',
                  {
                    count: this.maxActiveLinks,
                  }
                )
              : this.t('The link could not be created')
          );
        })
        .finally(() => {
          this.busy = false;
        });
    },
    copy(link, field) {
      copyText(link.url, field).then((ok) => {
        this.copiedId = ok ? link.id : null;
        if (ok) return;
        // Only the link just created has its address on screen to select by
        // hand: the addresses of the list are in hidden fields.
        const onScreen = this.created && this.created.id === link.id;
        this.vm.notifier.error(
          this.t(
            onScreen
              ? 'Copy failed: select the link and copy it'
              : 'The link could not be copied'
          )
        );
      });
    },
    async revoke(link) {
      if (this.revoking.includes(link.id)) return;
      // For good: asked first, the icon being a small target next to « copy ».
      const agreed = await confirmDialog(this.t('quality-share-turn-off-confirm'), {
        t: this.t,
        confirmLabel: this.t('quality-share-turn-off'),
      });
      if (!agreed || this.revoking.includes(link.id)) return;
      this.revoking.push(link.id);
      // Emptied, then filled once done: a second « Lien désactivé » is heard
      // too, though its words are the same.
      this.revokedMessage = '';
      revokeShareLink(this.url, link.id)
        .then(() => {
          this.links = this.links.filter((l) => l.id !== link.id);
          if (this.created && this.created.id === link.id) this.created = null;
          // The button went with its link: the section's title takes the
          // focus, and the user hears it is done.
          this.revokedMessage = '';
          this.$nextTick(() => {
            this.revokedMessage = this.t('quality-share-revoked');
            const title = this.$el && this.$el.querySelector('#qc-share-title');
            if (title) title.focus();
          });
        })
        .catch(() =>
          this.vm.notifier.error(this.t('The link could not be turned off'))
        )
        .finally(() => {
          this.revoking = this.revoking.filter((id) => id !== link.id);
        });
    },
  },
  template: `
    <section v-if="url" class="qc-share" aria-labelledby="qc-share-title">
      <h3 id="qc-share-title" class="qc-share__title" tabindex="-1">{{ t('quality-share-title') }}</h3>
      <p class="qc-field__help">{{ t('Anyone with the link sees the last saved version of the email, without an account.') }}</p>

      <div class="qc-share__create">
        <div class="qc-field qc-share__expiry">
          <span id="qc-share-expiry-label" class="qc-field__label">{{ t('quality-share-valid-for') }}</span>
          <SimpleSelect v-model="expiry" labelledby="qc-share-expiry-label" :options="expiryOptions" />
        </div>
        <button type="button" class="qc-button qc-button--outline qc-share__button" :disabled="busy" @click="create">
          <span class="lucide lucide-link" aria-hidden="true"></span>{{ t('Create a link') }}
        </button>
      </div>

      <div v-if="created" class="qc-share__created" role="status">
        <div class="qc-share__url">
          <input
            ref="createdUrl"
            class="qc-field__input"
            type="text"
            readonly
            :value="created.url"
            :aria-label="t('Preview link')"
            @focus="$event.target.select()"
          >
          <button type="button" class="qc-button qc-button--outline qc-share__button" @click="copy(created, $refs.createdUrl)">
            <span :class="['lucide', copiedId === created.id ? 'lucide-check qc-share__done' : 'lucide-copy']" aria-hidden="true"></span>{{ copiedId === created.id ? t('quality-share-copied') : t('quality-share-copy') }}
          </button>
        </div>
        <p v-if="!created.copyable" class="qc-field__help">{{ t('Copy it now: it will not be shown again.') }}</p>
      </div>

      <ul v-if="activeLinks.length" class="qc-share__list" :aria-label="t('Active links')">
        <li v-for="link in activeLinks" :key="link.id" class="qc-share__item">
          <!-- A card as a comment's: its title (made on), what it says
               (valid until), a rule, then who made it and what can be done. -->
          <div class="qc-share__meta">
            <span class="qc-share__made">{{ t('quality-share-line-created', { created: formatDate(link.createdAt) }) }}</span>
            <span>{{ t('quality-share-line-until', { date: formatDate(link.expiresAt) }) }}</span>
          </div>
          <div class="qc-share__foot">
          <span v-if="link.createdBy" class="qc-share__by">{{ t('quality-share-line-by', { name: link.createdBy }) }}</span>
          <div class="qc-share__actions">
            <button
              v-if="link.url"
              type="button"
              class="qc-icon-button"
              :class="{ 'qc-icon-button--done': copiedId === link.id }"
              :aria-label="t('Copy the link: __link__', { link: describe(link) })"
              :title="copiedId === link.id ? t('quality-share-copied') : t('quality-share-copy')"
              @click="copy(link, $refs['url-' + link.id][0])"
            >
              <span :class="['lucide', copiedId === link.id ? 'lucide-check' : 'lucide-copy']" aria-hidden="true"></span>
            </button>
            <input
              v-if="link.url"
              :ref="'url-' + link.id"
              class="qc-sr-only"
              type="text"
              readonly
              tabindex="-1"
              aria-hidden="true"
              :value="link.url"
            >
            <!-- For good: said in the tooltip, and read through aria-describedby. -->
            <button
              type="button"
              class="qc-icon-button qc-icon-button--danger"
              :disabled="revoking.includes(link.id)"
              :aria-label="t('Turn off the link: __link__', { link: describe(link) })"
              :title="t('quality-share-turn-off') + '. ' + t('quality-share-definitive-short')"
              aria-describedby="qc-share-definitive"
              @click="revoke(link)"
            >
              <span class="lucide lucide-link-2-off" aria-hidden="true"></span>
            </button>
          </div>
          </div>
        </li>
      </ul>
      <ul v-if="expiredLinks.length" class="qc-share__list" :aria-label="t('quality-share-expired-links')">
        <li v-for="link in expiredLinks" :key="link.id" class="qc-share__item qc-share__item--expired">
          <span class="qc-share__meta">{{ describe(link) }}</span>
        </li>
      </ul>
      <!-- Decision 5: anyone may turn a link off, for good, and is told so. -->
      <p v-if="activeLinks.length" id="qc-share-definitive" class="qc-sr-only">{{ t('quality-share-definitive') }}</p>
      <p class="qc-sr-only" aria-live="polite">{{ revokedMessage }}</p>
    </section>
  `,
});

module.exports = { ShareLinkPanel };
