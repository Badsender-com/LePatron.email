<script>
// The sources a version relies on (ADR 0031), shown and never edited here:
// they are written with a version, through an assistant.

// Only a web address is a link: anything else reads as text.
const WEB_LINK = /^https?:\/\//i;

export default {
  name: 'BsAiVersionSources',
  props: {
    sources: { type: Array, default: () => [] },
  },
  methods: {
    isWebLink(url) {
      return typeof url === 'string' && WEB_LINK.test(url);
    },
    factsOf({ author, date }) {
      return [author, date].filter(Boolean).join(', ');
    },
  },
};
</script>

<template>
  <div v-if="sources.length" class="bs-ai-version-sources mb-3">
    <p class="text-caption text--secondary mb-1">
      {{ $t('aiSkills.version.sources') }}
    </p>
    <ul class="bs-ai-version-sources__list">
      <li v-for="source in sources" :key="source.url">
        <a
          v-if="isWebLink(source.url)"
          :href="source.url"
          target="_blank"
          rel="noopener noreferrer"
          >{{ source.title || source.url }}</a
        >
        <span v-else>{{ source.title || source.url }}</span>
        <span v-if="factsOf(source)" class="text--secondary">
          , {{ factsOf(source) }}</span
        >
        <v-chip v-if="source.isReference" x-small class="ml-1">
          {{ $t('aiSkills.version.sourceReference') }}
        </v-chip>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.bs-ai-version-sources__list {
  padding-left: 1.25rem;
}
</style>
