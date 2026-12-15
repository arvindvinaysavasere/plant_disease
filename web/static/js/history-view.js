(function () {
  "use strict";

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

  function dateKey(timestamp) {
    var date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? null : [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
  }

  function formatDate(timestamp, options) {
    var date = new Date(timestamp);
    return Number.isNaN(date.getTime()) ? "Date unavailable" : date.toLocaleDateString([], options || { month: "short", day: "numeric", year: "numeric" });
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

  function progress(value, label) {
    var track = document.createElement("span");
    track.className = "progress-track";
    track.setAttribute("role", "progressbar");
    track.setAttribute("aria-label", label);
    track.setAttribute("aria-valuemin", "0");
    track.setAttribute("aria-valuemax", "100");
    track.setAttribute("aria-valuenow", String(Math.round(value)));
    var fill = document.createElement("span");
    fill.className = "progress-fill";
    fill.style.width = Math.max(0, Math.min(100, value)) + "%";
    track.appendChild(fill);
    return track;
  }

  function setIcon(button, pathData) {
    var svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    var path = document.createElementNS("http://www.w3.org/2000/svg", "path");
    svg.setAttribute("viewBox", "0 0 24 24");
    svg.setAttribute("aria-hidden", "true");
    path.setAttribute("d", pathData);
    svg.appendChild(path);
    button.appendChild(svg);
  }

  function specimenCell(cell, scan, total) {
    var wrapper = document.createElement("div");
    wrapper.className = "specimen-cell";
    var thumb = document.createElement("span");
    thumb.className = "history-thumb-wrap";
    var image = document.createElement("img");
    image.className = "history-thumb";
    image.alt = "Tomato leaf specimen";
    if (typeof scan.thumb === "string" && scan.thumb.startsWith("data:image/jpeg;base64,")) image.src = scan.thumb;
    thumb.appendChild(image);
    var dot = document.createElement("span");
    dot.className = "history-status-dot" + (isHealthy(scan) ? " is-healthy" : "");
    dot.setAttribute("aria-label", isHealthy(scan) ? "Healthy scan" : "Pathogen scan");
    thumb.appendChild(dot);
    wrapper.appendChild(thumb);
    var copy = document.createElement("span");
    copy.className = "specimen-copy";
    addText(copy, "strong", "Tomato Leaf #" + (total - totalIndex(scan)));
    addText(copy, "span", scan.plotLabel || "No plot label");
    addText(copy, "span", formatTime(scan.timestamp));
    wrapper.appendChild(copy);
    cell.appendChild(wrapper);
  }

  function totalIndex(scan) {
    return allScans.indexOf(scan);
  }

  var allScans = [];

  function diagnosisCell(cell, scan, treatments) {
    var treatment = treatments[scan.classId] || {};
    var severity = severityClass(scan.severity || treatment.severity || (isHealthy(scan) ? "healthy" : "moderate"));
    var copy = document.createElement("div");
    copy.className = "diagnosis-copy";
    var line = document.createElement("span");
    line.className = "diagnosis-name-line";
    var dot = document.createElement("span");
    dot.className = "diagnosis-dot" + (isHealthy(scan) ? " is-healthy" : "");
    dot.setAttribute("aria-hidden", "true");
    line.appendChild(dot);
    addText(line, "strong", treatment.name || scan.name || "Unknown diagnosis");
    copy.appendChild(line);
    addText(copy, "em", treatment.scientific_name || (isHealthy(scan) ? "No pathogen detected" : "Scientific name unavailable"));
    addText(copy, "span", severityName(severity), "badge badge-" + severity);
    cell.appendChild(copy);
  }

  function fieldActions(cell, scan, config) {
    var actions = document.createElement("div");
    actions.className = "field-actions";
    var details = addText(actions, "button", isHealthy(scan) ? "Details" : "View Cure", "field-action-button" + (isHealthy(scan) ? " is-healthy" : ""));
    details.type = "button";
    details.addEventListener("click", function () { config.onOpen(scan); });
    var remove = document.createElement("button");
    remove.type = "button";
    remove.className = "icon-button";
    remove.setAttribute("aria-label", "Delete " + (scan.name || "scan"));
    remove.title = "Delete scan";
    setIcon(remove, "M4 7h16M10 11v6M14 11v6M5.5 7l1 13h11l1-13M9 7V4h6v3");
    remove.addEventListener("click", function () { config.onDelete([scan.id]); });
    actions.appendChild(remove);
    var rescan = document.createElement("a");
    rescan.className = "icon-button";
    rescan.href = "/scan";
    rescan.setAttribute("aria-label", "Rescan a leaf");
    rescan.title = "New scan";
    setIcon(rescan, "M20 7v5h-5M4.5 11a7.5 7.5 0 0 1 13-4L20 12M4 17v-5h5m10.5 1a7.5 7.5 0 0 1-13 4L4 12");
    actions.appendChild(rescan);
    cell.appendChild(actions);
  }

  function recordRow(scan, config) {
    var row = document.createElement("tr");
    row.className = "record-row";
    var checkCell = document.createElement("td");
    checkCell.className = "select-cell";
    checkCell.setAttribute("data-label", "Select");
    var checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = config.selected.has(scan.id);
    checkbox.setAttribute("aria-label", "Select " + (scan.name || "scan"));
    checkbox.addEventListener("change", function () {
      if (checkbox.checked) config.selected.add(scan.id);
      else config.selected.delete(scan.id);
      updateSelection(config);
    });
    checkCell.appendChild(checkbox);
    row.appendChild(checkCell);

    var specimen = document.createElement("td");
    specimen.setAttribute("data-label", "Specimen & Plot");
    specimenCell(specimen, scan, config.scans.length);
    row.appendChild(specimen);
    var diagnosis = document.createElement("td");
    diagnosis.setAttribute("data-label", "Diagnosis & Pathogen");
    diagnosisCell(diagnosis, scan, config.treatments);
    row.appendChild(diagnosis);
    var confidence = document.createElement("td");
    confidence.className = "confidence-cell";
    confidence.setAttribute("data-label", "Confidence Level");
    var top = document.createElement("div");
    top.className = "confidence-cell-top";
    addText(top, "span", "Certainty");
    addText(top, "strong", Number(scan.confidence).toFixed(1) + "%");
    confidence.appendChild(top);
    confidence.appendChild(progress(Number(scan.confidence) || 0, "Scan confidence"));
    row.appendChild(confidence);
    var severityCell = document.createElement("td");
    severityCell.className = "severity-cell";
    severityCell.setAttribute("data-label", "Severity & Prescribed Cure");
    var treatment = config.treatments[scan.classId] || {};
    var severity = severityClass(scan.severity || treatment.severity || (isHealthy(scan) ? "healthy" : "moderate"));
    addText(severityCell, "span", severityName(severity), "badge badge-" + severity);
    addText(severityCell, "span", treatment.short_cure || (isHealthy(scan) ? "No cure needed; continue routine care" : "Guidance unavailable"), "cure-summary");
    row.appendChild(severityCell);
    var action = document.createElement("td");
    action.setAttribute("data-label", "Field Action");
    fieldActions(action, scan, config);
    row.appendChild(action);
    return row;
  }

  function updateSelection(config) {
    var current = config.filtered.slice((config.page - 1) * config.pageSize, config.page * config.pageSize);
    document.getElementById("selected-count").textContent = config.selected.size + " selected";
    document.getElementById("delete-selected").disabled = config.selected.size === 0;
    document.getElementById("bulk-actions").hidden = config.selected.size === 0;
    var selectAll = document.getElementById("select-all");
    var selectedCount = current.filter(function (scan) { return config.selected.has(scan.id); }).length;
    selectAll.checked = current.length > 0 && selectedCount === current.length;
    selectAll.indeterminate = selectedCount > 0 && selectedCount < current.length;
  }

  function pagination(config) {
    var nav = document.getElementById("pagination");
    nav.replaceChildren();
    var count = Math.ceil(config.filtered.length / config.pageSize);
    if (count < 2) return;
    function addPage(label, page, disabled, current) {
      var button = addText(nav, "button", label, current ? "is-current" : "");
      button.type = "button";
      button.disabled = Boolean(disabled);
      if (current) button.setAttribute("aria-current", "page");
      button.addEventListener("click", function () { config.onPage(page); });
    }
    addPage("‹", Math.max(1, config.page - 1), config.page === 1, false);
    var pages = new Set([1, count, config.page - 1, config.page, config.page + 1]), previous = 0;
    Array.from(pages).filter(function (page) { return page >= 1 && page <= count; }).sort(function (a, b) { return a - b; }).forEach(function (page) {
      if (previous && page - previous > 1) addText(nav, "span", "…", "pagination-ellipsis");
      addPage(String(page), page, false, page === config.page);
      previous = page;
    });
    addPage("›", Math.min(count, config.page + 1), config.page === count, false);
  }

  function render(config) {
    allScans = config.scans;
    var body = document.getElementById("history-rows");
    body.replaceChildren();
    var start = (config.page - 1) * config.pageSize, pageRows = config.filtered.slice(start, start + config.pageSize);
    var table = document.getElementById("table-responsive"), footer = document.getElementById("history-footer");
    var empty = document.getElementById("history-empty");
    if (!pageRows.length) {
      table.hidden = true;
      footer.hidden = true;
      empty.hidden = false;
      var none = config.scans.length === 0;
      document.getElementById("history-empty-title").textContent = none ? "No saved scans yet" : "No scans match these filters";
      document.getElementById("history-empty-copy").textContent = none ? "Scans you analyze will be saved here in this browser." : "Try changing your search, dates, or status filter.";
      updateSelection(config);
      return;
    }
    empty.hidden = true;
    table.hidden = false;
    footer.hidden = false;
    var counts = Object.create(null);
    config.filtered.forEach(function (scan) {
      var key = dateKey(scan.timestamp);
      if (key) counts[key] = (counts[key] || 0) + 1;
    });
    var lastDay = null;
    pageRows.forEach(function (scan) {
      var key = dateKey(scan.timestamp) || "unknown";
      if (key !== lastDay) {
        var date = new Date(scan.timestamp), label = key === "unknown" ? "Date unavailable" : formatDate(scan.timestamp);
        var yesterday = new Date();
        yesterday.setDate(yesterday.getDate() - 1);
        if (date.toDateString() === new Date().toDateString()) label = "Today - " + label;
        else if (date.toDateString() === yesterday.toDateString()) label = "Yesterday - " + label;
        var group = document.createElement("tr");
        group.className = "date-group-row";
        var heading = document.createElement("th");
        heading.colSpan = 6;
        heading.scope = "rowgroup";
        var dayCount = counts[key] || 1;
        heading.textContent = label + " (" + dayCount + (dayCount === 1 ? " scan logged)" : " scans logged)");
        group.appendChild(heading);
        body.appendChild(group);
        lastDay = key;
      }
      body.appendChild(recordRow(scan, config));
    });
    document.getElementById("showing-records").textContent = "Showing " + (start + 1) + "–" + (start + pageRows.length) + " of " + config.filtered.length + " records";
    updateSelection(config);
    pagination(config);
  }

  window.AgriCureHistoryView = Object.freeze({
    render: render,
    updateSelection: updateSelection
  });
}());
