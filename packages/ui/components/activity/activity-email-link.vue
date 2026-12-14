<script>
// The name of an email in a table of the Activity page: a link that opens the
// email in the builder, as in the email listing. /editor lives outside the Nuxt
// SPA, so a real <a href> and a full page load, no router link; middle click
// opens a new tab. Without an id there is nothing to open: plain text.
export default {
  name: 'ActivityEmailLink',
  props: {
    id: { type: String, default: '' },
    name: { type: String, default: '' },
  },
  computed: {
    href() {
      return this.id ? `/editor/${encodeURIComponent(this.id)}` : '';
    },
  },
};
</script>

<template>
  <!-- @click.stop: a click on the name must not fold the month it sits in. -->
  <a v-if="href" :href="href" class="activity-email-name" @click.stop>{{
    name
  }}</a>
  <span v-else class="activity-email-name activity-email-name--plain">{{
    name
  }}</span>
</template>

<style lang="scss" scoped>
.activity-email-name {
  font-weight: 500;
  color: var(--gray-900);
  border-radius: 2px;
}

a.activity-email-name {
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 2px;

  &:hover {
    text-decoration: underline;
    color: var(--v-primary-base);
  }

  &:focus-visible {
    outline: 2px solid var(--v-accent-base);
    outline-offset: 1px;
  }
}
</style>
