(function () {
  "use strict";

  var healthyId = "Tomato_healthy";
  var scans = window.AgriCureStore.getScans();
  var latest = scans[0];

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

  function formatTime(timestamp) {
    var date = new Date(timestamp);
    if (Number.isNaN(date.getTime())) return "Time unavailable";
    var now = new Date();
    var today = date.toDateString() === now.toDateString();
    var yesterday = date.toDateString() === new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1).toDateString();
    var time = date.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" });
    if (today) return "Today, " + time;
    if (yesterday) return "Yesterday, " + time;
    return date.toLocaleDateString([], { month: "short", day: "numeric" }) + ", " + time;
  }

  function hasThumb(scan) {
    return typeof scan.thumb === "string" && scan.thumb.startsWith("data:image/jpeg;base64,");
  }

  function renderLatest() {
    if (!latest) {
      document.getElementById("latest-empty").hidden = false;
      return;
    }

    document.getElementById("latest-empty").hidden = true;
    document.getElementById("latest-content").hidden = false;
    var healthy = isHealthy(latest);
    var photo = document.getElementById("latest-thumb");
    photo.hidden = !hasThumb(latest);
    document.getElementById("latest-photo-empty").hidden = hasThumb(latest);
    if (hasThumb(latest)) photo.src = latest.thumb;
    document.getElementById("specimen-number").textContent = "SPECIMEN #" + scans.length;
    var focus = document.getElementById("infection-focus");
    focus.hidden = healthy;

    var panel = document.getElementById("diagnosis-panel");
    panel.classList.toggle("is-healthy", healthy);
    document.getElementById("diagnosis-icon").textContent = healthy ? "✓" : "!";
    document.getElementById("diagnosis-kicker").textContent = healthy ? "Plant Appears Healthy" : "Disease Detected";
    var diseaseName = latest.name || "Unclassified result";
    document.getElementById("diagnosis-name").textContent = diseaseName;
    document.getElementById("latest-confidence").textContent = Number(latest.confidence).toFixed(1) + "%";
    var progress = Math.max(0, Math.min(100, Number(latest.confidence) || 0));
    document.getElementById("latest-progress").setAttribute("aria-valuenow", String(Math.round(progress)));
    document.getElementById("latest-progress").setAttribute("aria-valuemin", "0");
    document.getElementById("latest-progress").setAttribute("aria-valuemax", "100");
    document.getElementById("latest-progress").setAttribute("aria-label", "Diagnostic confidence");
    document.getElementById("latest-confidence-fill").style.width = progress + "%";
  }

  function renderCure(treatment, healthy) {
    var container = document.getElementById("latest-cure-list");
    container.replaceChildren();
    var actions = (Array.isArray(treatment.organic) ? treatment.organic : []).slice();
    var chemical = Array.isArray(treatment.chemical) ? treatment.chemical : [];
    actions = actions.concat(chemical);
    if (!healthy) actions.push("Verify product and dose with your local agriculture officer");
    if (!actions.length) {
      addText(container, "p", "No treatment steps are available for this saved diagnosis.", "treatment-unavailable");
      return;
    }
    var list = document.createElement("ol");
    list.className = "latest-cure-list";
    actions.forEach(function (action) { addText(list, "li", action); });
    container.appendChild(list);
  }

  function renderOverview(treatment, healthy) {
    var empty = document.getElementById("overview-empty");
    var content = document.getElementById("overview-content");
    empty.hidden = true;
    content.hidden = false;
    var thumb = document.getElementById("overview-thumb");
    thumb.hidden = !hasThumb(latest);
    content.classList.toggle("has-no-thumb", !hasThumb(latest));
    if (hasThumb(latest)) {
      thumb.src = latest.thumb;
      thumb.alt = "Leaf specimen: " + (latest.name || "saved scan");
    }
    document.getElementById("overview-disease").textContent = healthy ? "Healthy specimen" : (treatment.name || latest.name);
    document.getElementById("overview-text").textContent = treatment.overview || "No overview is available for this saved diagnosis.";
    var scientific = document.getElementById("overview-scientific");
    scientific.textContent = treatment.scientific_name || "";
    scientific.hidden = !treatment.scientific_name;
  }

  function renderPrevention(treatment) {
    var tips = Array.isArray(treatment.prevention) ? treatment.prevention : [];
    var empty = document.getElementById("prevention-empty");
    var list = document.getElementById("prevention-list");
    list.replaceChildren();
    empty.hidden = tips.length > 0;
    list.hidden = tips.length === 0;
    tips.slice(0, 4).forEach(function (tip) {
      var item = document.createElement("li");
      addText(item, "span", "✓", "prevention-check");
      addText(item, "span", tip);
      list.appendChild(item);
    });
    if (!tips.length) empty.textContent = "Prevention guidance is unavailable for this saved diagnosis.";
  }

  function renderTreatment(treatments) {
    var treatment = treatments[latest.classId];
    if (!treatment) {
      document.getElementById("overview-empty").textContent = "Treatment guidance is unavailable for this diagnosis.";
      document.getElementById("prevention-empty").textContent = "Prevention guidance is unavailable for this diagnosis.";
      addText(document.getElementById("latest-cure-list"), "p", "Treatment guidance is unavailable for this diagnosis.", "treatment-unavailable");
      return;
    }
    var healthy = isHealthy(latest);
    document.querySelector("#diagnosis-name").textContent = treatment.name || latest.name;
    renderCure(treatment, healthy);
    renderOverview(treatment, healthy);
    renderPrevention(treatment);
  }

  function renderHealthTrend() {
    if (!scans.length) {
      document.getElementById("health-empty").hidden = false;
      return;
    }
    document.getElementById("health-empty").hidden = true;
    document.getElementById("health-visuals").hidden = false;
    var healthyCount = scans.filter(isHealthy).length;
    var percent = Math.round(healthyCount / scans.length * 100);
    var circumference = 2 * Math.PI * 43;
    var ring = document.getElementById("healthy-ring");
    ring.setAttribute("stroke-dasharray", (circumference * percent / 100) + " " + circumference);
    ring.setAttribute("aria-label", percent + "% of saved scans are healthy");
    document.getElementById("health-percent").textContent = percent + "%";
    document.getElementById("health-donut").setAttribute("aria-label", percent + "% of " + scans.length + " saved scans are healthy");
    document.getElementById("healthy-count").textContent = healthyCount + (healthyCount === 1 ? " healthy scan" : " healthy scans");

    var grouped = Object.create(null);
    scans.forEach(function (scan) {
      var date = new Date(scan.timestamp);
      if (Number.isNaN(date.getTime())) return;
      var key = [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
      if (!grouped[key]) grouped[key] = { date: date, total: 0, healthy: 0 };
      grouped[key].total += 1;
      if (isHealthy(scan)) grouped[key].healthy += 1;
    });
    var days = Object.keys(grouped).sort().slice(-5).map(function (key) {
      return { date: grouped[key].date, percent: grouped[key].healthy / grouped[key].total * 100 };
    });
    if (!days.length) return;

    var chart = document.getElementById("health-trend");
    var labels = document.getElementById("trend-labels");
    chart.replaceChildren();
    labels.replaceChildren();
    var points = days.map(function (day, index) {
      var x = days.length === 1 ? 120 : 8 + index * 224 / (days.length - 1);
      return { x: x, y: 84 - day.percent * .64, day: day };
    });
    var line = points.map(function (point, index) { return (index ? "L " : "M ") + point.x.toFixed(1) + " " + point.y.toFixed(1); }).join(" ");
    var area = "M " + points[0].x.toFixed(1) + " 88 " + points.map(function (point) { return "L " + point.x.toFixed(1) + " " + point.y.toFixed(1); }).join(" ") + " L " + points[points.length - 1].x.toFixed(1) + " 88 Z";
    var areaPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    areaPath.setAttribute("d", area);
    areaPath.setAttribute("class", "trend-area");
    chart.appendChild(areaPath);
    var linePath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    linePath.setAttribute("d", line);
    linePath.setAttribute("class", "trend-line");
    chart.appendChild(linePath);
    points.forEach(function (point) {
      var circle = document.createElementNS("http://www.w3.org/2000/svg", "circle");
      circle.setAttribute("cx", point.x.toFixed(1));
      circle.setAttribute("cy", point.y.toFixed(1));
      circle.setAttribute("r", "3.5");
      circle.setAttribute("class", "trend-point");
      chart.appendChild(circle);
      var label = point.day.date.toLocaleDateString([], { weekday: "short" });
      addText(labels, "span", label);
    });
    chart.setAttribute("aria-label", "Daily healthy percentages: " + days.map(function (day) { return Math.round(day.percent) + "%"; }).join(", "));
  }

  function renderRecentScans() {
    var container = document.getElementById("recent-dashboard-list");
    container.replaceChildren();
    if (!scans.length) {
      addText(container, "p", "Your saved leaf scans will appear here.", "recent-empty");
      return;
    }
    scans.slice(0, 3).forEach(function (scan) {
      var row = document.createElement("article");
      row.className = "recent-dashboard-row";
      var image = document.createElement("img");
      image.className = "recent-dashboard-thumb";
      image.alt = "Leaf specimen";
      if (hasThumb(scan)) image.src = scan.thumb;
      row.appendChild(image);
      var text = document.createElement("div");
      text.className = "recent-dashboard-text";
      var nameClass = isHealthy(scan) ? "recent-dashboard-name is-healthy" : "recent-dashboard-name is-disease";
      addText(text, "strong", "Tomato Leaf - " + scan.name, nameClass);
      addText(text, "span", formatTime(scan.timestamp), "recent-dashboard-time");
      row.appendChild(text);
      addText(row, "strong", Number(scan.confidence).toFixed(1) + "%", "recent-dashboard-confidence");
      container.appendChild(row);
    });
  }

  renderLatest();
  renderHealthTrend();
  renderRecentScans();
  if (latest) {
    fetch("/api/treatments")
      .then(function (response) {
        if (!response.ok) throw new Error("Treatment data request failed.");
        return response.json();
      })
      .then(renderTreatment)
      .catch(function (error) {
        console.error("Unable to load dashboard treatment guidance.", error);
        document.getElementById("overview-empty").textContent = "Treatment guidance could not load. Check the local server connection.";
        document.getElementById("prevention-empty").textContent = "Prevention guidance could not load. Check the local server connection.";
        addText(document.getElementById("latest-cure-list"), "p", "Treatment guidance could not load. Check the local server connection.", "treatment-unavailable");
      });
  }
}());
