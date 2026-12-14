<script>
// The pitch of a skill or an expertise (ADR 0031): one sentence saying what
// it is for, written for a person, needed to open the item to every company.
import BsTextarea from '~/components/form/bs-textarea.vue';
import { MAX_PITCH_LENGTH } from '../../../shared/ai-skill/constants.js';

export default {
  name: 'BsAiItemPitchField',
  components: { BsTextarea },
  props: {
    value: { type: String, default: '' },
  },
  data: () => ({ max: MAX_PITCH_LENGTH }),
};
</script>

<template>
  <bs-textarea
    :value="value"
    :label="$t('aiSkills.pitch')"
    :hint="$t('aiSkills.pitchHint')"
    persistent-hint
    :rows="2"
    :counter="max"
    :maxlength="max"
    @input="$emit('input', $event)"
  />
</template>
