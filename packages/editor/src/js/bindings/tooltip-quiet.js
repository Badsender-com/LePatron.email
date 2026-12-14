'use strict';

/**
 * A tooltip that only shows what its element already says. jQuery UI's
 * tooltip describes its element by the tooltip (aria-describedby) and writes
 * its text to a live region; on a button whose accessible name already holds
 * that text (the panel rail, ADR 0020), a screen reader would hear it twice.
 * Called on the tooltip's `open`, it undoes both, for that one tooltip.
 *
 * @param {Element} container - the element the tooltip widget is on
 * @param {string} tooltipId - the id of the tooltip just opened
 * @param {Element} [liveRegion] - the widget's live region
 */
function quietTooltip(container, tooltipId, liveRegion) {
  const described = [container].concat(
    Array.from(container.querySelectorAll('[aria-describedby]'))
  );
  described.forEach((element) => {
    const ids = (element.getAttribute('aria-describedby') || '').split(/\s+/);
    if (ids.indexOf(tooltipId) === -1) return;
    const others = ids.filter((id) => id && id !== tooltipId);
    if (others.length) element.setAttribute('aria-describedby', others.join(' '));
    else element.removeAttribute('aria-describedby');
  });
  // What the tooltip just wrote is the region's last child.
  if (liveRegion && liveRegion.lastElementChild) {
    liveRegion.removeChild(liveRegion.lastElementChild);
  }
}

module.exports = { quietTooltip };
