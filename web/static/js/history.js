(function () {
  "use strict";

  var healthyId = "Tomato_healthy", scans = window.AgriCureStore.getScans(), treatments = {};
  var treatmentsReady = false, statusFilter = "all", currentPage = 1, pageSize = 20;
  var selected = new Set(), filtered = [];
  var deleteDialog = document.getElementById("delete-dialog"), pendingDeleteIds = [];

  function isHealthy(scan) {
    return scan.classId === healthyId || scan.severity === "healthy";
  }

  function dateValue(timestamp) {
    var date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return null;
    return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  function setMessage(message, isError) {
    var output = document.getElementById("history-message");
    output.textContent = message;
    output.classList.toggle("is-error", Boolean(isError));
    output.hidden = !message;
  }

  function renderStats() {
    var stats = window.AgriCureStore.stats();
    document.getElementById("stat-total").textContent = stats.total;
    document.getElementById("stat-total-bar").style.width = Math.min(100, stats.total / 500 * 100) + "%";
    document.getElementById("stat-health").textContent = stats.total ? stats.healthIndex + "%" : "—";
    document.getElementById("stat-health-caption").textContent = stats.total
      ? stats.healthy + " healthy " + (stats.healthy === 1 ? "scan" : "scans") + " of " + stats.total
      : "Based on saved scans";
    document.getElementById("stat-health-bar").style.width = stats.healthIndex + "%";
    document.getElementById("stat-health-badge").hidden = !stats.total || stats.healthIndex < 75;
    document.getElementById("stat-pathogens").textContent = stats.pathogens;
    document.getElementById("stat-pathogens-caption").textContent = "Across " + stats.distinctDiseases + (stats.distinctDiseases === 1 ? " distinct disease" : " distinct diseases");
    document.getElementById("stat-pathogens-bar").style.width = stats.total ? stats.pathogens / stats.total * 100 + "%" : "0%";
    document.getElementById("stat-confidence").textContent = stats.total ? stats.averageConfidence.toFixed(1) + "%" : "—";
    document.getElementById("stat-confidence-bar").style.width = stats.averageConfidence + "%";
  }

  function searchAndDateRows() {
    var query = document.getElementById("history-search").value.trim().toLocaleLowerCase();
    var from = document.getElementById("date-from").value, to = document.getElementById("date-to").value;
    return scans.filter(function (scan) {
      var date = dateValue(scan.timestamp);
      if (from && (!date || date < from)) return false;
      if (to && (!date || date > to)) return false;
      if (!query) return true;
      var treatment = treatments[scan.classId] || {};
      return [scan.name, treatment.name, treatment.scientific_name, scan.plotLabel]
        .some(function (value) { return String(value || "").toLocaleLowerCase().indexOf(query) !== -1; });
    });
  }

  function renderCounts(baseRows) {
    var healthyCount = baseRows.filter(isHealthy).length;
    document.getElementById("count-all").textContent = baseRows.length;
    document.getElementById("count-pathogen").textContent = baseRows.length - healthyCount;
    document.getElementById("count-healthy").textContent = healthyCount;
    document.getElementById("count-tomato").textContent = baseRows.length;
  }

  function viewConfig() {
    return {
      scans: scans,
      filtered: filtered,
      treatments: treatments,
      selected: selected,
      page: currentPage,
      pageSize: pageSize,
      onOpen: function (scan) { window.AgriCureHistoryDetails.openModal(scan, treatments, treatmentsReady); },
      onDelete: requestDelete,
      onPage: function (page) { currentPage = page; renderTable(); }
    };
  }

  function renderTable() {
    window.AgriCureHistoryView.render(viewConfig());
  }

  function render() {
    renderStats();
    var baseRows = searchAndDateRows();
    renderCounts(baseRows);
    filtered = baseRows.filter(function (scan) {
      return statusFilter === "all" || (statusFilter === "healthy" ? isHealthy(scan) : !isHealthy(scan));
    });
    currentPage = Math.min(currentPage, Math.max(1, Math.ceil(filtered.length / pageSize)));
    renderTable();
  }

  function filterChanged() {
    currentPage = 1;
    selected.clear();
    setMessage("");
    render();
  }

  function requestDelete(ids) {
    if (!ids.length) return;
    pendingDeleteIds = ids.slice();
    deleteDialog.returnValue = "";
    var count = ids.length;
    document.getElementById("delete-dialog-title").textContent = count === 1 ? "Delete this scan?" : "Delete selected scans?";
    document.getElementById("delete-dialog-message").textContent = count === 1
      ? "This scan will be permanently removed from this browser."
      : count + " scans will be permanently removed from this browser.";
    document.getElementById("delete-dialog-confirm").textContent = count === 1 ? "Delete scan" : "Delete scans";
    deleteDialog.showModal();
  }

  function deleteRows(ids) {
    if (!ids.length) return;
    if (!window.AgriCureStore.deleteScans(ids)) {
      setMessage("The selected scans could not be deleted from browser storage.", true);
      return;
    }
    scans = window.AgriCureStore.getScans();
    selected.clear();
    setMessage(ids.length + (ids.length === 1 ? " scan deleted." : " scans deleted."));
    render();
  }

  document.getElementById("history-search").addEventListener("input", filterChanged);
  document.getElementById("date-from").addEventListener("change", filterChanged);
  document.getElementById("date-to").addEventListener("change", filterChanged);
  document.querySelectorAll("[data-status]").forEach(function (button) {
    button.addEventListener("click", function () {
      statusFilter = button.dataset.status;
      document.querySelectorAll("[data-status]").forEach(function (chip) { chip.classList.toggle("is-active", chip === button); });
      filterChanged();
    });
  });
  document.getElementById("rows-per-page").addEventListener("change", function (event) {
    pageSize = Number(event.target.value);
    currentPage = 1;
    render();
  });
  document.getElementById("select-all").addEventListener("change", function (event) {
    filtered.slice((currentPage - 1) * pageSize, currentPage * pageSize).forEach(function (scan) {
      if (event.target.checked) selected.add(scan.id);
      else selected.delete(scan.id);
    });
    renderTable();
  });
  document.getElementById("delete-selected").addEventListener("click", function () { requestDelete(Array.from(selected)); });
  document.getElementById("delete-dialog-cancel").addEventListener("click", function () { deleteDialog.close("cancel"); });
  document.getElementById("delete-dialog-close").addEventListener("click", function () { deleteDialog.close("cancel"); });
  document.getElementById("delete-dialog-confirm").addEventListener("click", function () { deleteDialog.close("confirm"); });
  deleteDialog.addEventListener("close", function () {
    var ids = pendingDeleteIds;
    pendingDeleteIds = [];
    if (deleteDialog.returnValue === "confirm") deleteRows(ids);
  });
  document.getElementById("export-csv").addEventListener("click", function () {
    window.AgriCureHistoryDetails.exportCsv(filtered, treatments);
  });
  document.getElementById("print-report").addEventListener("click", function () { window.print(); });

  render();
  fetch("/api/treatments")
    .then(function (response) {
      if (!response.ok) throw new Error("Treatment data request failed.");
      return response.json();
    })
    .then(function (data) {
      treatments = data;
      treatmentsReady = true;
      setMessage("");
      render();
      window.AgriCureHistoryDetails.refreshModal(treatments, true);
    })
    .catch(function (error) {
      console.error("Unable to load scan history treatment data.", error);
      setMessage("Treatment information is unavailable. Diagnosis and scan records remain available.", true);
    });
}());
