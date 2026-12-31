<script>
import * as apiRoutes from '~/helpers/api-routes.js';
import BsTemplateCoverImage from '~/components/template/cover-image.vue';

export default {
  name: 'TemplateCard',
  components: { BsTemplateCoverImage },
  props: {
    template: { type: Object, default: () => ({}) },
    isSelected: { type: Boolean, default: false },
  },
  computed: {
    hasCover() {
      return this.template.coverImage != null;
    },
    coverSrc() {
      if (!this.hasCover) {
        return apiRoutes.imagesPlaceholder({ width: 450, height: 250 });
      }
      const imageName = this.template.coverImage;
      return apiRoutes.imagesItem({ imageName });
    },
    selectedClass() {
      return this.isSelected ? 'bs-template-card_selected' : '';
    },
    hoverClass() {
      return !this.isSelected ? 'card-hover' : '';
    },
  },
  methods: {
    onClick() {
      this.$emit('click', this.template);
    },
  },
};
</script>

<template>
  <v-card
    flat
    tile
    :class="`mr-2 mb-4 bs-template-card ${selectedClass} ${hoverClass}`"
    @click="onClick"
  >
    <bs-template-cover-image :src="coverSrc" :fit-cover="!hasCover" />
    <!-- Its own classes: inside a dialog, `.v-card__title` is styled as the
         dialog's title (dialogs.scss). -->
    <div class="bs-template-card__text">
      <div class="bs-template-card__name">{{ template.name }}</div>
      <div v-if="template.description" class="bs-template-card__description">
        {{ template.description }}
      </div>
    </div>
  </v-card>
</template>

<style lang="scss" scoped>
.bs-template-card {
  --cover-min-height: 200px;
  --cover-max-height: 200px;
  max-width: 30%;
  box-shadow: 0 0 0 1px var(--v-primary-base) !important;
}

.bs-template-card__text {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 16px;
  overflow-wrap: anywhere;
}
.bs-template-card__name {
  font-size: 16px;
  font-weight: 600;
  line-height: 1.3;
}
.bs-template-card__description {
  font-size: 14px;
  line-height: 1.45;
  color: rgba(0, 0, 0, 0.6);
}

.bs-template-card {
  &:hover {
    box-shadow: 0 0 0 5px var(--v-accent-lighten1) !important;
  }
}
.bs-template-card_selected {
  box-shadow: 0 0 0 5px var(--v-accent-base) !important;
}
</style>
