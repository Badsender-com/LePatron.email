'use strict';

const Vue = require('vue/dist/vue.common');
const isEmail = require('validator/lib/isEmail');

let uid = 0;
const MAX_SUGGESTIONS = 5;

/**
 * How many recipients the chips stand for: one per address, a list for the
 * addresses it holds.
 * @param {Array<{ kind: string, count?: number }>} chips
 * @returns {number}
 */
const countRecipients = (chips) =>
  chips.reduce(
    (sum, chip) => sum + (chip.kind === 'list' ? chip.count || 0 : 1),
    0
  );

/**
 * The one « Destinataires » field of a test (board q4): addresses and a saved
 * list, as chips. An address is added with Enter, a comma, a semicolon or a
 * space, or when the field is left; a list is chosen among those whose name
 * is typed. The server takes one list per send: choosing another replaces it,
 * and says so.
 * Backspace in the empty field removes the last chip.
 *
 * v-model: [{ kind: 'email', value } | { kind: 'list', code, label, count }]
 */
const RecipientsField = Vue.component('RecipientsField', {
  props: {
    value: { type: Array, default: () => [] },
    // The saved lists: [{ code, label, count? }]
    lists: { type: Array, default: () => [] },
    label: { type: String, required: true },
    t: { type: Function, required: true },
  },
  data: () => ({
    draft: '',
    invalid: [],
    active: 0,
    dismissed: false,
    // Said once a list replaced another: « Liste X remplacée par Y ».
    replaced: '',
  }),
  created() {
    uid += 1;
    this.inputId = `recipients-${uid}`;
    this.listId = `recipients-lists-${uid}`;
    this.helpId = `recipients-help-${uid}`;
    this.errorId = `recipients-error-${uid}`;
  },
  computed: {
    count() {
      return countRecipients(this.value);
    },
    // The help, and the error while there is one: read with the field.
    describedBy() {
      return this.invalid.length ? `${this.helpId} ${this.errorId}` : this.helpId;
    },
    suggestions() {
      const query = this.draft.trim().toLowerCase();
      if (this.dismissed || !query || query.includes('@')) return [];
      return this.lists
        .filter((list) => list.label.toLowerCase().includes(query))
        .slice(0, MAX_SUGGESTIONS);
    },
  },
  methods: {
    update(chips) {
      this.$emit('input', chips);
    },
    focus() {
      this.$refs.input.focus();
    },
    // What is typed, as addresses, each once whatever its case; what is not
    // one stays, named.
    commit() {
      const parts = this.draft.split(/[\s,;]+/).filter(Boolean);
      if (!parts.length) return true;
      const known = new Set(
        this.value
          .filter((chip) => chip.kind === 'email')
          .map((chip) => chip.value.toLowerCase())
      );
      const added = [];
      parts.filter((part) => isEmail(part)).forEach((part) => {
        if (known.has(part.toLowerCase())) return;
        known.add(part.toLowerCase());
        added.push({ kind: 'email', value: part });
      });
      const rest = parts.filter((part) => !isEmail(part));
      if (added.length) this.update(this.value.concat(added));
      this.invalid = rest;
      this.setDraft(rest.join(' '));
      return rest.length === 0;
    },
    // Whether what is typed may be sent: something, not known as invalid.
    setDraft(value) {
      this.draft = value;
      this.$emit('draft', value.trim() !== '' && !this.invalid.length);
    },
    choose(list) {
      const previous = this.value.find((chip) => chip.kind === 'list');
      const others = this.value.filter((chip) => chip.kind !== 'list');
      this.update(others.concat({ kind: 'list', ...list }));
      this.replaced =
        previous && previous.code !== list.code
          ? this.t('quality-recipients-list-replaced', {
              previous: previous.label,
              name: list.label,
            })
          : '';
      this.setDraft('');
      this.invalid = [];
      this.$refs.input.focus();
    },
    remove(index) {
      this.replaced = '';
      this.update(this.value.filter((_chip, i) => i !== index));
      this.$refs.input.focus();
    },
    onKey(event) {
      const open = this.suggestions.length > 0;
      if (open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {
        event.preventDefault();
        const step = event.key === 'ArrowDown' ? 1 : -1;
        const total = this.suggestions.length;
        this.active = (this.active + step + total) % total;
      } else if (event.key === 'Enter') {
        // Enter that ends a composition (an input method) is not a validation.
        if (event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        if (open) this.choose(this.suggestions[this.active]);
        else this.commit();
      } else if (event.key === 'Escape' && open) {
        // The list closes; what was typed stays.
        event.preventDefault();
        event.stopPropagation();
        this.dismissed = true;
      } else if (event.key === 'Backspace' && !this.draft && this.value.length) {
        this.remove(this.value.length - 1);
      }
    },
    onInput(event) {
      this.invalid = [];
      this.replaced = '';
      this.setDraft(event.target.value);
      this.active = 0;
      this.dismissed = false;
      if (/[,;]\s*$|\s$/.test(this.draft) && this.draft.includes('@')) this.commit();
    },
    removeLabel(chip) {
      return chip.kind === 'list'
        ? this.t('quality-recipient-remove-list', { name: chip.label })
        : this.t('quality-recipient-remove', { name: chip.value });
    },
    chipLabel(chip) {
      if (chip.kind === 'email') return chip.value;
      return chip.count ? `${chip.label} · ${chip.count}` : chip.label;
    },
  },
  template: `
    <div class="qc-recipients">
      <label :for="inputId" class="qc-field__label">{{ label }}</label>
      <div class="qc-recipients__box" :class="{ 'qc-recipients__box--invalid': invalid.length }" @click="$refs.input.focus()">
        <span v-for="(chip, i) in value" :key="chip.kind + (chip.value || chip.code)" class="qc-recipients__chip">
          <span v-if="chip.kind === 'list'" class="lucide lucide-users" aria-hidden="true"></span>{{ chipLabel(chip) }}
          <button type="button" class="qc-recipients__remove" :aria-label="removeLabel(chip)" @click.stop="remove(i)">
            <span class="lucide lucide-x" aria-hidden="true"></span>
          </button>
        </span>
        <input
          :id="inputId"
          ref="input"
          class="qc-recipients__input"
          type="text"
          autocomplete="off"
          :value="draft"
          :placeholder="t('quality-recipients-placeholder')"
          role="combobox"
          :aria-invalid="invalid.length ? 'true' : 'false'"
          :aria-describedby="describedBy"
          aria-autocomplete="list"
          :aria-expanded="suggestions.length ? 'true' : 'false'"
          :aria-controls="listId"
          :aria-activedescendant="suggestions.length ? listId + '-' + active : null"
          @input="onInput"
          @keydown="onKey"
          @blur="commit"
        >
      </div>
      <ul v-show="suggestions.length" :id="listId" role="listbox" :aria-label="t('Saved list of addresses')" class="qc-recipients__lists">
        <li
          v-for="(list, i) in suggestions"
          :id="listId + '-' + i"
          :key="list.code"
          role="option"
          :aria-selected="i === active ? 'true' : 'false'"
          class="qc-recipients__option"
          @mousedown.prevent="choose(list)"
        >
          <span class="lucide lucide-users" aria-hidden="true"></span>{{ chipLabel(list) }}
        </li>
      </ul>
      <!-- The help stays as it is; what changes is said apart, briefly. -->
      <p :id="helpId" class="qc-field__help">{{ t('quality-recipients-help') }}</p>
      <p :id="errorId" class="qc-field__help" :class="{ 'qc-field__help--error': invalid.length }" aria-live="polite">
        <template v-if="invalid.length">{{ t('quality-recipients-invalid', { value: invalid.join(' ') }) }}</template>
        <template v-else>{{ replaced }} <template v-if="count">{{ t(count === 1 ? 'quality-recipients-count-one' : 'quality-recipients-count', { count: count }) }}</template></template>
      </p>
    </div>
  `,
});

module.exports = { RecipientsField, countRecipients };
