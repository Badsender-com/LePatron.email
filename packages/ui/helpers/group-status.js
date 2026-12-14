// How a company's status is shown, by the companies list and by the activity
// page alike: the same colour and the same wording, from one place.
const COLORS = { active: 'success', demo: 'info', inactive: 'grey' };

/**
 * The Vuetify colour of a company status chip.
 *
 * @param {string} status `active`, `demo` or `inactive`
 * @returns {string}
 */
export function groupStatusColor(status) {
  return COLORS[status] || 'grey';
}

/**
 * The translation key of a company status.
 *
 * @param {string} status `active`, `demo` or `inactive`
 * @returns {string|null} null for a status the app does not know
 */
export function groupStatusLabelKey(status) {
  return COLORS[status] ? `forms.group.status.${status}` : null;
}
