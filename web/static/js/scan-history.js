(function () {
  "use strict";

  var sessionIds = [];
  try {
    var storedIds = JSON.parse(window.sessionStorage.getItem("agricure_session_scans") || "[]");
    if (!Array.isArray(storedIds)) throw new Error("Stored session scan list is not an array.");
    sessionIds = storedIds;
  } catch (error) {
    console.error("Unable to read this session's scan list.", error);
  }

  function makeThumb(file) {
    return new Promise(function (resolve, reject) {
      var image = new Image(), url = URL.createObjectURL(file);
      image.onload = function () {
        try {
          var scale = Math.min(1, 160 / image.width), canvas = document.createElement("canvas");
          canvas.width = Math.max(1, Math.round(image.width * scale));
          canvas.height = Math.max(1, Math.round(image.height * scale));
          var context = canvas.getContext("2d");
          if (!context) throw new Error("Unable to prepare a local thumbnail.");
          context.drawImage(image, 0, 0, canvas.width, canvas.height);
          URL.revokeObjectURL(url);
          resolve(canvas.toDataURL("image/jpeg", 0.7));
        } catch (error) {
          URL.revokeObjectURL(url);
          reject(error);
        }
      };
      image.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error("The selected photo could not be prepared for local history."));
      };
      image.src = url;
    });
  }

  function remember(id) {
    sessionIds.unshift(id);
    sessionIds = sessionIds.slice(0, 20);
    try {
      window.sessionStorage.setItem("agricure_session_scans", JSON.stringify(sessionIds));
    } catch (error) {
      console.error("Unable to update this session's scan list.", error);
    }
  }

  function addText(parent, tag, text, className) {
    var element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
  }

  function render() {
    var container = document.getElementById("session-scans");
    container.replaceChildren();
    var scans = window.AgriCureStore.getScans().filter(function (scan) {
      return sessionIds.indexOf(scan.id) !== -1;
    }).slice(0, 4);
    if (!scans.length) {
      addText(container, "p", "Your saved scans from this session will appear here.", "session-empty");
      return;
    }
    scans.forEach(function (scan) {
      var item = document.createElement("article");
      item.className = "session-scan-item";
      var image = document.createElement("img");
      image.className = "session-scan-thumb";
      image.alt = "Saved leaf specimen";
      if (typeof scan.thumb === "string" && scan.thumb.startsWith("data:image/jpeg;base64,")) image.src = scan.thumb;
      item.appendChild(image);

      var rescan = document.createElement("a");
      rescan.className = "rescan-button";
      rescan.href = "/scan";
      rescan.setAttribute("aria-label", "Start another leaf scan");
      rescan.textContent = "↻";
      item.appendChild(rescan);

      var nameClass = scan.classId === "Tomato_healthy" ? "session-scan-name is-healthy" : "session-scan-name is-disease";
      addText(item, "strong", "Tomato Leaf - " + scan.name, nameClass);
      var meta = document.createElement("div");
      meta.className = "session-scan-meta";
      var minutes = Math.max(0, Math.floor((Date.now() - new Date(scan.timestamp).getTime()) / 60000));
      var ago = minutes < 1 ? "Just now" : minutes < 60 ? minutes + (minutes === 1 ? " min ago" : " mins ago") : Math.floor(minutes / 60) + " hrs ago";
      addText(meta, "span", ago);
      addText(meta, "span", "Conf: " + Number(scan.confidence).toFixed(1) + "%", "session-scan-confidence");
      item.appendChild(meta);
      container.appendChild(item);
    });
  }

  window.AgriCureScanHistory = Object.freeze({ makeThumb: makeThumb, remember: remember, render: render });
}());
