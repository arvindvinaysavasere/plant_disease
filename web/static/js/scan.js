(function () {
  "use strict";

  var MAX_FILE_BYTES = 10 * 1024 * 1024;
  var fileInput = document.getElementById("leaf-file"), cameraInput = document.getElementById("camera-file");
  var previewImage = document.getElementById("preview-image"), previewVideo = document.getElementById("camera-video");
  var placeholder = document.getElementById("preview-placeholder"), previewNote = document.getElementById("preview-note");
  var analyzeButton = document.getElementById("analyze-button"), analyzeLabel = document.getElementById("analyze-label");
  var formMessage = document.getElementById("form-message"), analysisCard = document.getElementById("analysis-result");
  var selectedFile = null, previewUrl = null, cameraStream = null, latestResults = [];

  function showMessage(message, warning) {
    formMessage.textContent = message;
    formMessage.hidden = false;
    formMessage.classList.toggle("is-warning", Boolean(warning));
  }

  function clearMessage() {
    formMessage.hidden = true;
    formMessage.textContent = "";
    formMessage.classList.remove("is-warning");
  }

  function stopCamera() {
    if (cameraStream) cameraStream.getTracks().forEach(function (track) { track.stop(); });
    cameraStream = null;
    previewVideo.srcObject = null;
    previewVideo.hidden = true;
    document.getElementById("capture-photo").hidden = true;
  }

  function updatePreview(file) {
    selectedFile = file;
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = URL.createObjectURL(file);
    previewImage.src = previewUrl;
    previewImage.hidden = false;
    placeholder.hidden = true;
    previewNote.textContent = file.name || "Camera specimen";
    previewNote.hidden = false;
    analyzeButton.disabled = false;
    analysisCard.hidden = true;
    clearMessage();
  }

  function acceptFile(file) {
    if (!file) return;
    if (!file.type || !file.type.startsWith("image/")) {
      showMessage("Choose a supported image file to analyze.");
      return;
    }
    if (file.size > MAX_FILE_BYTES) {
      showMessage("This image is larger than 10 MB. Choose a smaller photo.");
      return;
    }
    stopCamera();
    previewImage.hidden = true;
    placeholder.hidden = false;
    updatePreview(file);
  }

  function resetSpecimen() {
    stopCamera();
    selectedFile = null;
    fileInput.value = "";
    cameraInput.value = "";
    previewImage.removeAttribute("src");
    previewImage.hidden = true;
    placeholder.hidden = false;
    previewNote.hidden = true;
    analyzeButton.disabled = true;
    analysisCard.hidden = true;
    clearMessage();
    if (previewUrl) URL.revokeObjectURL(previewUrl);
    previewUrl = null;
  }

  function addText(parent, tag, text, className) {
    var element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    parent.appendChild(element);
    return element;
  }

  function addGuidanceList(parent, title, values) {
    if (!Array.isArray(values) || !values.length) return;
    addText(parent, "h4", title, "cure-section-label");
    var list = document.createElement("ul");
    list.className = "cure-list";
    values.forEach(function (value) { addText(list, "li", value); });
    parent.appendChild(list);
  }

  function renderCure(result) {
    var content = document.getElementById("cure-content"), treatment = result.treatment || {};
    content.replaceChildren();
    addText(content, "p", result.name, "cure-disease-name");
    addText(content, "span", (treatment.severity || "moderate").replace(/^\w/, function (letter) { return letter.toUpperCase(); }), "badge badge-" + (treatment.severity || "moderate") + " cure-severity");
    addGuidanceList(content, "Symptoms", treatment.symptoms);
    addGuidanceList(content, "Organic control", treatment.organic);
    if (result.id !== "Tomato_healthy") {
      addGuidanceList(content, "Chemical control", treatment.chemical);
      addText(content, "p", "Verify product and dose with your local agriculture officer", "cure-note");
      if (treatment.preharvest_interval) {
        addText(content, "p", "Pre-harvest interval: " + treatment.preharvest_interval, "cure-note");
      }
    } else {
      addGuidanceList(content, "Care", treatment.chemical);
    }
    addText(content, "p", "Guidance only. Confirm with a local agriculture officer before applying chemicals.", "cure-note");
  }

  function selectResult(index) {
    var selected = latestResults[index];
    if (!selected) return;
    document.querySelectorAll(".prediction-row").forEach(function (row, rowIndex) {
      row.classList.toggle("is-selected", rowIndex === index);
      row.setAttribute("aria-pressed", rowIndex === index ? "true" : "false");
    });
    document.getElementById("cure-title").textContent = selected.id === "Tomato_healthy" ? "Healthy Plant Care" : "Recommended Cure & Remediation";
    renderCure(selected);
  }

  function renderResults(results, threshold) {
    latestResults = results;
    var list = document.getElementById("prediction-list");
    list.replaceChildren();
    results.forEach(function (result, index) {
      var row = document.createElement("button");
      row.type = "button";
      row.className = "prediction-row";
      row.setAttribute("aria-pressed", "false");
      var rowTop = document.createElement("span");
      rowTop.className = "prediction-row-top";
      addText(rowTop, "span", result.name, "prediction-row-name");
      addText(rowTop, "span", Number(result.confidence).toFixed(1) + "%", "prediction-row-confidence");
      row.appendChild(rowTop);
      var track = document.createElement("span");
      track.className = "progress-track";
      track.setAttribute("role", "progressbar");
      track.setAttribute("aria-label", result.name + " confidence");
      track.setAttribute("aria-valuemin", "0");
      track.setAttribute("aria-valuemax", "100");
      track.setAttribute("aria-valuenow", String(Math.round(result.confidence)));
      var fill = document.createElement("span");
      fill.className = "progress-fill";
      fill.style.width = Math.max(0, Math.min(100, Number(result.confidence))) + "%";
      track.appendChild(fill);
      row.appendChild(track);
      row.addEventListener("click", function () { selectResult(index); });
      list.appendChild(row);
    });
    var warning = document.getElementById("confidence-warning");
    if (Number(results[0].confidence) < threshold) {
      warning.textContent = "Low confidence: the top result is below " + threshold + "%. Retake a clear, well-lit photo or consult an agriculture officer.";
      warning.hidden = false;
    } else {
      warning.hidden = true;
    }
    document.getElementById("cure-panel").hidden = !document.getElementById("show-cure").checked;
    analysisCard.hidden = false;
    selectResult(0);
    analysisCard.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  async function analyzeSpecimen() {
    if (!selectedFile) return;
    clearMessage();
    analyzeButton.disabled = true;
    analyzeButton.classList.add("is-loading");
    analyzeButton.setAttribute("aria-busy", "true");
    analyzeLabel.textContent = "Analyzing…";
    try {
      var threshold = Number(document.getElementById("confidence-threshold").value);
      var body = new FormData();
      body.append("image", selectedFile);
      var response;
      try {
        response = await fetch("/predict", { method: "POST", body: body });
      } catch (networkError) {
        throw new Error("Cannot reach the local AgriCure server. Confirm it is running and try again.");
      }
      var data;
      try {
        data = await response.json();
      } catch (parseError) {
        throw new Error("The local server returned an unreadable response. Try again.");
      }
      if (!response.ok) throw new Error(data.error || "The image could not be analyzed.");
      if (!Array.isArray(data.results) || !data.results.length) throw new Error("The model returned no diagnosis. Try another image.");
      document.getElementById("inference-time").textContent = Number(data.inference_ms).toFixed(1) + " ms";
      renderResults(data.results, threshold);

      var best = data.results[0];
      var id = window.crypto && window.crypto.randomUUID ? window.crypto.randomUUID() : Date.now() + "-" + Math.random().toString(36).slice(2);
      var thumb = await window.AgriCureScanHistory.makeThumb(selectedFile);
      var scan = {
        id: id,
        timestamp: new Date().toISOString(),
        classId: best.id,
        name: best.name,
        confidence: Number(best.confidence),
        severity: best.treatment && best.treatment.severity ? best.treatment.severity : "moderate",
        plotLabel: document.getElementById("plot-label").value.trim(),
        thumb: thumb,
        top3: data.results.map(function (result) {
          return { classId: result.id, name: result.name, confidence: Number(result.confidence) };
        })
      };
      if (window.AgriCureStore.addScan(scan)) {
        window.AgriCureScanHistory.remember(id);
        window.AgriCureScanHistory.render();
      } else {
        showMessage("Analysis finished, but browser storage could not save this scan. Free storage space and try again.", true);
      }
    } catch (error) {
      console.error("Specimen analysis failed.", error);
      showMessage(error.message || "Analysis failed. Check the image and confirm the local server is running.");
    } finally {
      analyzeButton.disabled = !selectedFile;
      analyzeButton.classList.remove("is-loading");
      analyzeButton.removeAttribute("aria-busy");
      analyzeLabel.textContent = "Analyze Specimen";
    }
  }

  async function startCamera() {
    clearMessage();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      cameraInput.click();
      return;
    }
    try {
      stopCamera();
      selectedFile = null;
      analyzeButton.disabled = true;
      previewImage.hidden = true;
      placeholder.hidden = true;
      previewNote.hidden = true;
      cameraStream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      previewVideo.srcObject = cameraStream;
      previewVideo.hidden = false;
      document.getElementById("capture-photo").hidden = false;
      await previewVideo.play();
    } catch (error) {
      stopCamera();
      placeholder.hidden = false;
      showMessage("Camera access is unavailable or was denied. You can still take a photo using your device camera.");
      cameraInput.click();
    }
  }

  function capturePhoto() {
    if (!previewVideo.videoWidth) return;
    var canvas = document.createElement("canvas");
    canvas.width = previewVideo.videoWidth;
    canvas.height = previewVideo.videoHeight;
    canvas.getContext("2d").drawImage(previewVideo, 0, 0);
    canvas.toBlob(function (blob) {
      if (!blob) {
        showMessage("The camera photo could not be captured. Try selecting an image file.");
        return;
      }
      var file = new File([blob], "camera-specimen.jpg", { type: "image/jpeg" });
      acceptFile(file);
    }, "image/jpeg", 0.92);
  }

  document.getElementById("select-file").addEventListener("click", function () { fileInput.click(); });
  document.getElementById("use-camera").addEventListener("click", startCamera);
  document.getElementById("capture-photo").addEventListener("click", capturePhoto);
  document.getElementById("analyze-button").addEventListener("click", analyzeSpecimen);
  fileInput.addEventListener("change", function () { acceptFile(fileInput.files[0]); });
  cameraInput.addEventListener("change", function () { acceptFile(cameraInput.files[0]); });
  document.getElementById("confidence-threshold").addEventListener("input", function (event) {
    document.getElementById("threshold-value").textContent = event.target.value + "%";
    var percent = (event.target.value - event.target.min) / (event.target.max - event.target.min) * 100;
    event.target.style.setProperty("--range-progress", percent + "%");
  });
  document.getElementById("show-cure").addEventListener("change", function (event) {
    document.getElementById("cure-panel").hidden = !event.target.checked;
  });
  var dropZone = document.getElementById("drop-zone");
  dropZone.addEventListener("click", function (event) {
    if (!event.target.closest("button")) fileInput.click();
  });
  dropZone.addEventListener("dragover", function (event) {
    event.preventDefault();
    dropZone.classList.add("is-dragging");
  });
  dropZone.addEventListener("dragleave", function () { dropZone.classList.remove("is-dragging"); });
  dropZone.addEventListener("drop", function (event) {
    event.preventDefault();
    dropZone.classList.remove("is-dragging");
    acceptFile(event.dataTransfer.files[0]);
  });
  window.AgriCureScanHistory.render();
}());
