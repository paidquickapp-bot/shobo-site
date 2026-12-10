// Founding spots counter. Update TAKEN each time a founding member subscribes.
// When TAKEN reaches TOTAL, the pages say the founding spots are full.
(function () {
  var TOTAL = 25;
  var TAKEN = 0;
  var left = Math.max(0, TOTAL - TAKEN);
  var text = left > 0
    ? left + ' of ' + TOTAL + ' spot' + (left === 1 ? '' : 's') + ' left.'
    : 'All ' + TOTAL + ' founding spots are taken.';
  document.querySelectorAll('[data-founding-left]').forEach(function (el) { el.textContent = text; });
})();
