'use strict';

// How many retex forms a connection shows its person (ADR 0035), counted in
// memory per process, as the rate limit is: a guard against an assistant
// that asks again and again, not a quota.

// Far above the retex a person approves in an hour of work.
const MAX_RETEX_FORMS_PER_HOUR = 20;
const WINDOW_MS = 60 * 60 * 1000;
// Past this many connections counted, the ended windows are forgotten.
const MAX_WINDOWS = 10000;

const windows = new Map();

function forgetEndedWindows(now) {
  windows.forEach((window, key) => {
    if (now - window.start >= WINDOW_MS) windows.delete(key);
  });
}

/**
 * Counts a retex form for a connection, or refuses it when the connection
 * already showed its allowance this hour.
 *
 * @param {{ userId: string, groupId: string, clientId: string }} connection
 * @returns {boolean} whether the form may be shown
 */
function admitRetexForm({ userId, groupId, clientId }) {
  const now = Date.now();
  if (windows.size > MAX_WINDOWS) forgetEndedWindows(now);
  const key = `${userId}:${groupId}:${clientId}`;
  let window = windows.get(key);
  if (!window || now - window.start >= WINDOW_MS) {
    window = { start: now, count: 0 };
    windows.set(key, window);
  }
  if (window.count >= MAX_RETEX_FORMS_PER_HOUR) return false;
  window.count += 1;
  return true;
}

function forgetRetexForms() {
  windows.clear();
}

module.exports = {
  admitRetexForm,
  forgetRetexForms,
  MAX_RETEX_FORMS_PER_HOUR,
};
