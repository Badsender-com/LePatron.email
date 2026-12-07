<script>
import { mapMutations } from 'vuex';
import { PAGE, SHOW_SNACKBAR } from '~/store/page.js';
import * as apiRoutes from '~/helpers/api-routes.js';
import {
  LANGUAGE_LABELS,
  getLanguageLabel,
} from '~/helpers/constants/languages.js';
import destinationTreeMixin from '~/helpers/mixins/mixin-destination-tree';
import { Languages, FolderOpen, Folder, Users } from 'lucide-vue';
import { SPACE_TYPE } from '~/helpers/constants/space-type';
import { escapeHtml } from '~/helpers/escape-html';
import {
  POLL_INTERVAL_MS,
  POLL_REQUEST_TIMEOUT_MS,
  nextPollDelay,
} from '~/helpers/poll-delay';

const SECONDS_PER_HOUR = 3600;

export default {
  name: 'BsMailingModalDuplicateTranslate',
  components: {
    LucideLanguages: Languages,
    LucideFolderOpen: FolderOpen,
    LucideFolder: Folder,
    LucideUsers: Users,
  },
  SPACE_TYPE,
  mixins: [destinationTreeMixin],
  data() {
    return {
      show: false,
      loading: false,
      translating: false,
      mailing: null,
      config: {
        availableLanguages: [],
        hasActiveIntegration: false,
      },
      form: {
        newName: '',
        sourceLanguage: '',
        targetLanguage: '',
      },
      // Progress tracking
      jobId: null,
      polling: false,
      // Bumped on every stop: a poll that answers after a stop and restart
      // must not start a second chain.
      pollGeneration: 0,
      pollTimer: null,
      pollDelay: POLL_INTERVAL_MS,
      destroyed: false,
      progress: {
        status: null,
        currentBatch: 0,
        totalBatches: 0,
      },
      // Time estimation
      batchTimes: [],
      estimatedTimeRemaining: null,
      cancelling: false,
    };
  },
  computed: {
    // The group of the mailings on screen: a super admin's selected group,
    // anyone else's own group (ADR 0002, amended).
    groupId() {
      const group = this.$store.getters['user/MODULES_GROUP'];
      return group && group.id;
    },
    mailingName() {
      return this.mailing ? this.mailing.name : '';
    },
    sourceLanguageOptions() {
      // Filter out unknown languages (old codes stored in DB) and sort alphabetically
      return this.config.availableLanguages
        .filter((lang) => LANGUAGE_LABELS[lang])
        .map((lang) => ({
          value: lang,
          text: getLanguageLabel(lang),
        }))
        .sort((a, b) => a.text.localeCompare(b.text));
    },
    targetLanguageOptions() {
      // Filter out unknown languages, exclude selected source, and sort alphabetically
      return this.config.availableLanguages
        .filter(
          (lang) => LANGUAGE_LABELS[lang] && lang !== this.form.sourceLanguage
        )
        .map((lang) => ({
          value: lang,
          text: getLanguageLabel(lang),
        }))
        .sort((a, b) => a.text.localeCompare(b.text));
    },
    isFormValid() {
      return (
        this.form.newName.trim() &&
        this.form.sourceLanguage &&
        this.form.targetLanguage &&
        // Picking the target as source hides it from the target's options
        // without clearing it: never translate a language into itself.
        this.form.sourceLanguage !== this.form.targetLanguage &&
        this.config.hasActiveIntegration
      );
    },
    nameRequired() {
      return (v) => (v && v.trim() ? true : this.$t('global.errors.required'));
    },
    progressPercent() {
      if (this.progress.status === 'completed') return 100;
      if (!this.progress.totalBatches) return 0;
      return Math.round(
        (this.progress.currentBatch / this.progress.totalBatches) * 100
      );
    },
    progressLabel() {
      if (this.progress.status === 'completed') {
        return this.$t('translation.progressCompleted');
      }
      if (this.progress.totalBatches > 0) {
        return this.$t('translation.progressBatch', {
          current: this.progress.currentBatch,
          total: this.progress.totalBatches,
        });
      }
      return this.$t('translation.progressStarting');
    },
    estimatedTimeLabel() {
      if (!this.estimatedTimeRemaining || this.progress.currentBatch < 2) {
        return null;
      }
      const minutes = Math.floor(this.estimatedTimeRemaining / 60);
      const seconds = Math.round(this.estimatedTimeRemaining % 60);
      const time =
        minutes > 0
          ? `${minutes}min ${String(seconds).padStart(2, '0')}s`
          : `${seconds}s`;
      return this.$t('translation.estimatedTime', { time });
    },
  },
  beforeDestroy() {
    // Otherwise polling keeps hitting the API after the user navigates away
    // from a translation in progress.
    this.destroyed = true;
    this.stopPolling();
  },
  methods: {
    ...mapMutations(PAGE, { showSnackbar: SHOW_SNACKBAR }),
    escapeHtml,

    async open(mailing) {
      this.mailing = mailing;
      this.form.newName = `${mailing.name} - `;
      this.form.sourceLanguage = '';
      this.form.targetLanguage = '';
      this.show = true;
      // Asked alongside the config: the email's language pre-fills the source.
      const emailLanguage = this.fetchEmailLanguage(mailing);
      await this.fetchConfig();
      // Init tree AFTER fetchConfig completes (treeview is not rendered while loading)
      this.initDestinationTree();
      this.prefillSourceLanguage(mailing, await emailLanguage);
    },

    // The email's language (ADR-0023), ISO 639-1, null when unknown or when it
    // cannot be read: the source is then left for the user to choose.
    async fetchEmailLanguage(mailing) {
      try {
        const context = await this.$axios.$get(
          apiRoutes.mailingGovernanceContext(mailing.id)
        );
        return (context && context.language) || null;
      } catch (error) {
        return null;
      }
    },

    // The source starts on the option of the email's language: the exact
    // code, otherwise the first one of that language (`en` → `en-gb`). Never
    // over a choice the user already made, nor once the dialog moved on, nor on
    // the target already selected (a group with one language): a pre-fill
    // never makes the source the target.
    prefillSourceLanguage(mailing, language) {
      if (!language || this.mailing !== mailing || this.form.sourceLanguage) {
        return;
      }
      const codes = this.sourceLanguageOptions.map((option) => option.value);
      const base = (code) => code.split('-')[0].toLowerCase();
      const match =
        codes.find((code) => code.toLowerCase() === language.toLowerCase()) ||
        codes.find((code) => base(code) === base(language));
      if (match && match !== this.form.targetLanguage) {
        this.form.sourceLanguage = match;
      }
    },

    close() {
      this.stopPolling();
      this.show = false;
      this.mailing = null;
      this.translating = false;
      this.jobId = null;
      this.progress = {
        status: null,
        currentBatch: 0,
        totalBatches: 0,
      };
      this.batchTimes = [];
      this.estimatedTimeRemaining = null;
      this.cancelling = false;
      this.resetDestination();
    },

    startPolling(jobId) {
      this.jobId = jobId;
      this.polling = true;
      this.pollDelay = POLL_INTERVAL_MS;
      this.pollJobStatus();
    },

    stopPolling() {
      this.polling = false;
      this.pollGeneration += 1;
      if (this.pollTimer) {
        clearTimeout(this.pollTimer);
        this.pollTimer = null;
      }
    },

    // Chained rather than on an interval: the next poll leaves once the
    // previous one has answered, so a busy server gets one request at a time.
    scheduleNextPoll({ failed }) {
      if (!this.polling) return;
      this.pollDelay = nextPollDelay(this.pollDelay, { failed });
      this.pollTimer = setTimeout(() => this.pollJobStatus(), this.pollDelay);
    },

    async pollJobStatus() {
      this.pollTimer = null;
      if (!this.jobId || !this.polling) return;

      const generation = this.pollGeneration;
      let failed = false;
      try {
        // Disable Nuxt progress bar for polling requests
        const job = await this.$axios.$get(
          apiRoutes.translationJobStatus(this.jobId),
          { progress: false, timeout: POLL_REQUEST_TIMEOUT_MS }
        );
        // Stopped while the request was in flight: closed or cancelled.
        if (generation !== this.pollGeneration) return;

        // Track batch times for estimation
        const previousBatch = this.progress.currentBatch;
        const newBatch = job.progress.currentBatch;

        this.progress = {
          status: job.status,
          currentBatch: newBatch,
          totalBatches: job.progress.totalBatches,
        };

        // Record batch completion time for estimation
        if (newBatch > previousBatch && newBatch > this.batchTimes.length) {
          this.batchTimes.push(Date.now());
          this.calculateEstimate();
        }

        if (job.status === 'completed') {
          this.stopPolling();
          this.handleTranslationComplete(job.result);
        } else if (job.status === 'failed') {
          this.stopPolling();
          this.handleTranslationError(job.error);
        } else if (job.status === 'cancelled') {
          this.stopPolling();
          this.showSnackbar({
            text: this.$t('translation.cancelled'),
            color: 'info',
          });
          this.close();
        }
      } catch (error) {
        console.error('Error polling job status:', error);
        // Don't stop polling on network errors, keep trying, less often
        failed = true;
      }
      if (generation === this.pollGeneration) this.scheduleNextPoll({ failed });
    },

    calculateEstimate() {
      if (this.batchTimes.length < 2) return;

      // Calculate average time per batch (in ms)
      const totalTime =
        this.batchTimes[this.batchTimes.length - 1] - this.batchTimes[0];
      const batchCount = this.batchTimes.length - 1;
      const avgTimePerBatch = totalTime / batchCount;

      // Remaining batches
      const remainingBatches =
        this.progress.totalBatches - this.progress.currentBatch;

      // Estimation in seconds
      this.estimatedTimeRemaining = (remainingBatches * avgTimePerBatch) / 1000;
    },

    handleTranslationComplete(result) {
      this.showSnackbar({
        text: this.$t('translation.success'),
        color: 'success',
      });

      this.$emit('translated');
      this.$emit('show-warning', result && result.warningKeys);
      this.close();
    },

    handleTranslationError(errorMessage) {
      this.showSnackbar({
        text: errorMessage || this.$t('global.errors.errorOccured'),
        color: 'error',
      });
      this.translating = false;
    },

    async handleCancel() {
      if (!this.jobId || this.cancelling) return;

      try {
        this.cancelling = true;
        // Polling paused first: no new poll competes with the cancel for a
        // connection while the server is busy. Resumed if the cancel fails.
        this.stopPolling();
        await this.$axios.$post(apiRoutes.translationJobCancel(this.jobId));
        this.showSnackbar({
          text: this.$t('translation.cancelled'),
          color: 'info',
        });
        this.close();
      } catch (error) {
        console.error('Cancel failed:', error);
        this.showSnackbar({
          text: this.$t('global.errors.errorOccured'),
          color: 'error',
        });
        this.cancelling = false;
        if (!this.destroyed) this.startPolling(this.jobId);
      }
    },

    async fetchConfig() {
      if (!this.groupId) return;
      try {
        this.loading = true;
        const config = await this.$axios.$get(
          apiRoutes.aiFeatures(this.groupId)
        );
        const features = config && config.features ? config.features : [];
        const translationFeature = features.find(
          (f) => f.featureType === 'translation'
        );
        const featureConfig = translationFeature && translationFeature.config;
        const integration =
          translationFeature && translationFeature.integration;
        this.config = {
          availableLanguages:
            (featureConfig && featureConfig.availableLanguages) || [],
          hasActiveIntegration:
            translationFeature &&
            translationFeature.isActive &&
            integration &&
            integration.isActive,
        };

        // Pre-select first available language if only one
        if (this.config.availableLanguages.length === 1) {
          this.form.targetLanguage = this.config.availableLanguages[0];
        }
      } catch (error) {
        console.error('Error fetching translation config:', error);
        this.config = {
          availableLanguages: [],
          hasActiveIntegration: false,
        };
      } finally {
        this.loading = false;
      }
    },

    updateNewName() {
      if (this.form.targetLanguage && this.mailing) {
        // Use ISO code (uppercase) as suffix, e.g., "FR", "EN-US", "PT-BR"
        const langCode = this.form.targetLanguage.toUpperCase();
        this.form.newName = `${this.mailing.name} - ${langCode}`;
      }
    },

    async handleTranslate() {
      if (!this.isFormValid || !this.mailing) return;

      try {
        this.translating = true;
        const payload = {
          sourceLanguage: this.form.sourceLanguage,
          targetLanguage: this.form.targetLanguage,
          newName: this.form.newName.trim(),
          // Destination (optional - defaults to same location)
          ...(this.selectedLocation?.type === 'workspace' && {
            workspaceId: this.selectedLocation.id,
          }),
          ...(this.selectedLocation?.type === 'folder' && {
            folderId: this.selectedLocation.id,
          }),
        };

        // Start async translation and get jobId
        const response = await this.$axios.$post(
          apiRoutes.mailingDuplicateTranslate(this.mailing.id),
          payload
        );

        // Start polling for progress
        if (response && response.jobId) {
          this.startPolling(response.jobId);
        } else {
          // Fallback for old API response (shouldn't happen)
          this.showSnackbar({
            text: this.$t('translation.success'),
            color: 'success',
          });
          this.$emit('translated');
          this.$emit('show-warning');
          this.close();
        }
      } catch (error) {
        this.showSnackbar({
          text: this.translateErrorMessage(error),
          color: 'error',
        });
        this.translating = false;
      }
    },

    // The AI rate limit (429) says how long to wait in Retry-After, in
    // seconds: the minute window ends within a minute, the day ones at
    // midnight UTC.
    translateErrorMessage(error) {
      const response = error.response || {};
      if (response.status === 429) {
        const headers = response.headers || {};
        const seconds = Number(headers['retry-after']);
        if (!Number.isFinite(seconds) || seconds <= 0) {
          return this.$t('global.errors.tooManyRequests');
        }
        if (seconds <= SECONDS_PER_HOUR) {
          return this.$t('translation.rateLimitedMinutes', {
            minutes: Math.ceil(seconds / 60),
          });
        }
        return this.$t('translation.rateLimitedHours', {
          hours: Math.ceil(seconds / SECONDS_PER_HOUR),
        });
      }
      if (response.status === 413) {
        return this.$t('translation.payloadTooLarge');
      }
      return (
        (response.data && response.data.message) ||
        this.$t('global.errors.errorOccured')
      );
    },
  },
  watch: {
    'form.targetLanguage': 'updateNewName',
  },
};
</script>

<template>
  <v-dialog v-model="show" width="clamp(500px, 60vw, 800px)" persistent>
    <v-card>
      <v-card-title class="d-flex align-center">
        <lucide-languages
          :size="20"
          class="mr-2"
          style="color: var(--v-primary-base)"
        />
        {{ $t('translation.duplicateAndTranslate') }}
      </v-card-title>

      <v-card-text>
        <v-skeleton-loader v-if="loading" type="article" />

        <template v-else>
          <!-- No integration warning -->
          <v-alert
            v-if="!config.hasActiveIntegration"
            type="warning"
            dense
            outlined
            class="mb-4"
          >
            {{ $t('translation.noActiveIntegration') }}
          </v-alert>

          <!-- No languages configured -->
          <v-alert
            v-else-if="config.availableLanguages.length === 0"
            type="info"
            dense
            outlined
            class="mb-4"
          >
            {{ $t('translation.noLanguagesConfigured') }}
          </v-alert>

          <template v-else>
            <!-- Progress display when translating -->
            <template v-if="translating">
              <p class="text--secondary mb-4">
                {{ $t('translation.translatingNotice') }}
              </p>

              <v-progress-linear
                :value="progressPercent"
                color="primary"
                height="24"
                striped
                class="mb-2"
              >
                <template #default>
                  <span class="white--text text-caption font-weight-medium">
                    {{ progressPercent }}%
                  </span>
                </template>
              </v-progress-linear>

              <p class="text-center text--secondary mb-0">
                {{ progressLabel }}
                <span v-if="estimatedTimeLabel" class="ml-1">
                  ({{ estimatedTimeLabel }})
                </span>
              </p>
            </template>

            <!-- Form when not translating -->
            <template v-else>
              <p
                class="text--secondary mb-4"
                v-html="
                  $t('translation.duplicateNotice', {
                    name: escapeHtml(mailingName),
                  })
                "
              />

              <!-- Source Language -->
              <label class="form-label">
                {{ $t('translation.sourceLanguage') }}
                <span class="form-label__required">*</span>
              </label>
              <v-select
                v-model="form.sourceLanguage"
                :items="sourceLanguageOptions"
                :disabled="translating"
                :rules="[(v) => !!v || $t('global.errors.required')]"
                solo
                flat
                dense
                hide-details="auto"
                class="form-input mb-4"
              />

              <!-- Target Language -->
              <label class="form-label">
                {{ $t('translation.targetLanguage') }}
                <span class="form-label__required">*</span>
              </label>
              <v-select
                v-model="form.targetLanguage"
                :items="targetLanguageOptions"
                :disabled="translating"
                :rules="[(v) => !!v || $t('global.errors.required')]"
                solo
                flat
                dense
                hide-details="auto"
                class="form-input mb-4"
              />

              <!-- New Name -->
              <label class="form-label">
                {{ $t('translation.newName') }}
                <span class="form-label__required">*</span>
              </label>
              <v-text-field
                v-model="form.newName"
                :disabled="translating"
                :rules="[nameRequired]"
                solo
                flat
                dense
                hide-details="auto"
                class="form-input"
              />

              <!-- Destination -->
              <div class="mt-2">
                <div class="text-subtitle-2 mb-2">
                  {{ $t('translation.destination') }}
                </div>
                <v-skeleton-loader
                  type="list-item, list-item"
                  :loading="areLoadingWorkspaces"
                >
                  <div class="destination-tree">
                    <v-treeview
                      item-key="id"
                      activatable
                      :items="treeviewWorkspacesHasRight"
                      :open="openNodes"
                      :active="activeNode"
                      :load-children="loadDestinationChildren"
                      hoverable
                      dense
                      :return-object="true"
                      @update:active="handleSelectDestination"
                    >
                      <template #prepend="{ item, active }">
                        <!-- Workspace icon -->
                        <lucide-users
                          v-if="item.type === $options.SPACE_TYPE.WORKSPACE"
                          :size="18"
                          :class="[
                            'tree-icon',
                            { 'tree-icon--active': active },
                          ]"
                        />
                        <!-- Folder icons -->
                        <template v-else>
                          <lucide-folder-open
                            v-if="active"
                            :size="18"
                            class="tree-icon tree-icon--active"
                          />
                          <lucide-folder v-else :size="18" class="tree-icon" />
                        </template>
                      </template>
                    </v-treeview>
                  </div>
                </v-skeleton-loader>
                <div class="text-caption text--secondary mt-1">
                  {{ $t('translation.destinationHint') }}
                </div>
              </div>
            </template>
          </template>
        </template>
      </v-card-text>

      <v-divider />

      <v-card-actions>
        <v-spacer />
        <v-btn v-if="!translating" text color="primary" @click="close">
          {{ $t('global.cancel') }}
        </v-btn>
        <v-btn
          v-if="!translating"
          color="accent"
          :disabled="!isFormValid"
          @click="handleTranslate"
        >
          <lucide-languages :size="16" class="mr-2" />
          {{ $t('translation.translate') }}
        </v-btn>
        <v-btn
          v-if="translating"
          text
          color="error"
          :disabled="cancelling"
          :loading="cancelling"
          @click="handleCancel"
        >
          {{ $t('global.cancel') }}
        </v-btn>
      </v-card-actions>
    </v-card>
  </v-dialog>
</template>

<style lang="scss" scoped>
.destination-tree {
  max-height: clamp(280px, 70vh, 720px);
  overflow-y: auto;
  border: 1px solid #e0e0e0;
  border-radius: 4px;

  .v-treeview-node--active {
    cursor: pointer;
  }
}

/* Tree icon color states and alignment - aligned with sidebar */
.tree-icon {
  color: rgba(0, 0, 0, 0.54);
  transition: color 0.15s ease;
  vertical-align: middle;

  &--active {
    color: var(--v-accent-base);
  }
}

/* Form label styling - matching BsTextField */
.form-label {
  display: block;
  font-size: 0.75rem;
  font-weight: 500;
  color: rgba(0, 0, 0, 0.6);
  margin-bottom: 0.375rem;

  &__required {
    color: #f04e23;
    margin-left: 2px;
  }
}

/* Form input styling - matching BsTextField */
.form-input {
  &.v-text-field.v-text-field--solo,
  &.v-select.v-text-field--solo {
    ::v-deep .v-input__slot {
      border: 1px solid rgba(0, 0, 0, 0.2);
      border-radius: 4px;
      background: #fff;
      min-height: 36px;
      padding: 0 12px;
      transition: border-color 0.2s ease;

      &:hover {
        border-color: rgba(0, 0, 0, 0.4);
      }
    }

    &.v-input--is-focused ::v-deep .v-input__slot {
      border-color: var(--v-accent-base);
    }

    &.error--text ::v-deep .v-input__slot {
      border-color: #f04e23;
    }

    ::v-deep input,
    ::v-deep .v-select__selection {
      font-size: 0.875rem;
    }

    ::v-deep .v-text-field__details {
      padding: 4px 0 0 0;
      min-height: auto;
    }

    ::v-deep .v-messages__message {
      font-size: 0.75rem;
    }
  }
}
</style>
