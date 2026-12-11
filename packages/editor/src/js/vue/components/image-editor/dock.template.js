'use strict';

// The dock of tools, under the canvas. Bare Vue with an inline template, like
// the editor (see editor.template.js).
module.exports = `
  <nav class="image-editor__dock" role="toolbar" :aria-label="messages.editor_tools">
    <template v-for="(item, index) in tools">
      <span
        v-if="startsGroup(index)"
        :key="'line-' + item.id"
        class="image-editor__dock-line"
        role="separator"
        aria-orientation="vertical"
      ></span>
      <button
        :key="item.id"
        type="button"
        class="image-editor__tool"
        :data-editor-tool="item.id"
        :aria-pressed="tool === item.id ? 'true' : 'false'"
        @click="$emit('choose', item.id)"
      >
        <span class="lucide" :class="'lucide-' + item.icon" aria-hidden="true"></span>
        <span class="image-editor__tool-label">{{ messages['editor_tool_' + item.id] }}</span>
      </button>
    </template>
  </nav>
`;
