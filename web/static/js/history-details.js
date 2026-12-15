(function () {
  "use strict";

  var dialog = document.getElementById("cure-dialog"), modalScan = null;
  var healthyId = "Tomato_healthy";

  function isHealthy(scan) {
    return scan.classId === healthyId || scan.severity === "healthy";
  }

  function addText(parent, tag, text, className) {
    var element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
  }

  function formatDate(timestamp) {
    var date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  }

  function formatTime(timestamp) {
    var date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? "Time unavailable" : date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
  }

  function severityName(severity) {
    return ({ healthy: "Optimal State", moderate: "Moderate Risk", high: "High Triage", critical: "Critical Spread" })[severity] || "Moderate Risk";
  }

  function severityClass(severity) {
    return ["healthy", "moderate", "high", "critical"].indexOf(severity) < 0 ? "moderate" : severity;
  }

  function renderList(parent, title, values) {
    if (!Array.isArray(values) || !values.length) return;
    var section = document.createElement("section");
    section.className = "modal-section";
    addText(section, "h4", title);
    var list = document.createElement("ul");
    values.forEach(function (value) { addText(list, "li", value); });
    section.appendChild(list);
    parent.appendChild(section);
  }

  function renderModal(treatments, ready) {
    if (!modalScan) return;
    var scan = modalScan, treatment = treatments[scan.classId] || {}, healthy = isHealthy(scan);
    var content = document.getElementById("modal-content");
    content.replaceChildren();
    var photo = document.createElement("img");
    photo.className = "modal-photo";
    photo.alt = "Saved tomato leaf specimen";
    photo.hidden = true;
    if (typeof scan.thumb === "string" && scan.thumb.startsWith("data:image/jpeg;base64,")) {
      photo.src = scan.thumb;
      photo.hidden = false;
    }
    content.appendChild(photo);
    if (photo.hidden) addText(content, "div", "Specimen photo unavailable", "modal-photo-fallback");
    var details = document.createElement("div");
    details.className = "modal-diagnosis";
    addText(details, "h3", treatment.name || scan.name || "Unknown diagnosis");
    addText(details, "em", treatment.scientific_name || (healthy ? "No pathogen detected" : "Scientific name unavailable"), "modal-scientific");
    var meta = document.createElement("div");
    meta.className = "modal-meta";
    addText(meta, "span", "Confidence: " + Number(scan.confidence).toFixed(1) + "%");
    var severity = severityClass(scan.severity || treatment.severity || (healthy ? "healthy" : "moderate"));
    addText(meta, "span", severityName(severity), "badge badge-" + severity);
    details.appendChild(meta);
    renderList(details, "Symptoms", treatment.symptoms);
    renderList(details, "Organic control", treatment.organic);
    renderList(details, "Chemical control", treatment.chemical);
    if (!ready) addText(details, "p", "Loading treatment guidance…", "treatment-unavailable");
    else if (!treatment.name) addText(details, "p", "Treatment guidance is unavailable for this scan.", "treatment-unavailable");
    if (treatment.preharvest_interval) renderList(details, "Pre-harvest interval", [treatment.preharvest_interval]);
    else if (ready) renderList(details, "Pre-harvest interval", ["Not specified; verify the product label locally."]);
    var verify = healthy ? "No chemical treatment is indicated for this healthy scan." : "Verify product and dose with your local agriculture officer";
    addText(details, "p", "Guidance only. Confirm with a local agriculture officer before applying chemicals. " + verify, "modal-guidance-note");
    content.appendChild(details);
    document.getElementById("modal-title").textContent = "Diagnosis & Cure — " + (treatment.name || scan.name || "Saved scan");
  }

  function openModal(scan, treatments, ready) {
    modalScan = scan;
    renderModal(treatments, ready);
    if (!dialog.open) dialog.showModal();
  }

  function csvCell(value) {
    var text = String(value == null ? "" : value);
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  function exportCsv(filtered, treatments) {
    var lines = [["Date", "Time", "Disease", "Scientific Name", "Confidence", "Severity", "Plot Label"].map(csvCell).join(",")];
    filtered.forEach(function (scan) {
      var treatment = treatments[scan.classId] || {};
      lines.push([
        formatDate(scan.timestamp), formatTime(scan.timestamp), treatment.name || scan.name,
        treatment.scientific_name || "", Number(scan.confidence).toFixed(1) + "%",
        severityName(scan.severity || treatment.severity || (isHealthy(scan) ? "healthy" : "moderate")),
        scan.plotLabel || ""
      ].map(csvCell).join(","));
    });
    var blob = new Blob(["\ufeff" + lines.join("\r\n")], { type: "text/csv;charset=utf-8" });
    var url = URL.createObjectURL(blob), link = document.createElement("a");
    link.href = url;
    link.download = "agricure-scan-history.csv";
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  document.getElementById("modal-close").addEventListener("click", function () { dialog.close(); });
  dialog.addEventListener("close", function () { modalScan = null; });
  window.AgriCureHistoryDetails = Object.freeze({ openModal: openModal, refreshModal: renderModal, exportCsv: exportCsv });
}());
