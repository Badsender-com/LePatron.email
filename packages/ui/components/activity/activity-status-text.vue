<script>
// A status in a table of the Activity page (a company, an account): plain
// text after a small dot of its colour, nothing that looks like a button or
// reacts to the pointer. The tone is the colour family of the companies list
// (success, info, warning, grey); the text takes its dark ink, readable on
// white, and the dot says the same as the word, never alone.
export default {
  name: 'ActivityStatusText',
  props: {
    tone: {
      type: String,
      default: 'grey',
      validator: (tone) =>
        ['success', 'info', 'warning', 'grey'].includes(tone),
    },
    text: { type: String, required: true },
  },
};
</script>

<template>
  <span class="activity-status" :class="`activity-status--${tone}`">
    <span class="activity-status__dot" aria-hidden="true" />
    {{ text }}
  </span>
</template>

<style lang="scss" scoped>
.activity-status {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-weight: 500;
  white-space: nowrap;

  &__dot {
    flex: none;
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: currentColor;
  }

  &--success {
    color: var(--success-ink);
  }

  &--info {
    color: var(--info-ink);
  }

  &--warning {
    color: var(--warning-ink);
  }

  &--grey {
    color: var(--gray-700);
  }
}
</style>
