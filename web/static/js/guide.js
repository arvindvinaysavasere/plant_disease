(function () {
  "use strict";

  var search = document.getElementById("guide-search");
  var severity = document.getElementById("guide-severity");
  var cards = Array.from(document.querySelectorAll(".guide-card"));
  var grid = document.getElementById("guide-grid");
  var empty = document.getElementById("guide-no-results");
  var count = document.getElementById("guide-result-count");

  function filterProfiles() {
    var query = search.value.trim().toLocaleLowerCase();
    var selectedSeverity = severity.value;
    var visible = 0;
    cards.forEach(function (card) {
      var matches = (!query || card.textContent.toLocaleLowerCase().indexOf(query) !== -1) &&
        (selectedSeverity === "all" || card.dataset.severity === selectedSeverity);
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    count.textContent = "Showing " + visible + " of " + cards.length + (cards.length === 1 ? " profile" : " profiles");
    empty.hidden = visible !== 0;
    grid.hidden = visible === 0;
  }

  search.addEventListener("input", filterProfiles);
  severity.addEventListener("change", filterProfiles);
  filterProfiles();
}());
