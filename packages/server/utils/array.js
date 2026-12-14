function onlyUnique(value, index, self) {
  return self.indexOf(value) === index;
}

// Code-unit order, the one of `sort()` without a function, whatever the
// locale: what a key or a digest binds reads the same everywhere.
const byCodeUnit = (a, b) => (a < b ? -1 : Number(a > b));

module.exports = { onlyUnique, byCodeUnit };
