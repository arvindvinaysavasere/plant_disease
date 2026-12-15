(function () {
  "use strict";

  var STORAGE_KEY = "agricure_scans";
  var MAX_SCANS = 500;

  function readScans() {
    try {
      var raw = window.localStorage.getItem(STORAGE_KEY);
      if (!raw) return [];
      var scans = JSON.parse(raw);
      if (!Array.isArray(scans)) {
        console.error("AgriCure scan history is not an array.");
        return [];
      }
      return scans;
    } catch (error) {
      console.error("Unable to read AgriCure scan history.", error);
      return [];
    }
  }

  function isQuotaError(error) {
    return error && (
      error.name === "QuotaExceededError" ||
      error.name === "NS_ERROR_DOM_QUOTA_REACHED" ||
      error.code === 22 ||
      error.code === 1014
    );
  }

  function writeScans(scans) {
    try {
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scans));
      return true;
    } catch (error) {
      if (!isQuotaError(error)) {
        console.error("Unable to save AgriCure scan history.", error);
        return false;
      }
      while (scans.length > 1) {
        scans.pop();
        try {
          window.localStorage.setItem(STORAGE_KEY, JSON.stringify(scans));
          console.warn("AgriCure scan history was shortened because browser storage is full.");
          return true;
        } catch (retryError) {
          if (!isQuotaError(retryError)) {
            console.error("Unable to save AgriCure scan history.", retryError);
            return false;
          }
        }
      }
      console.error("Browser storage is full; the latest scan could not be saved.", error);
      return false;
    }
  }

  function getScans() {
    return readScans();
  }

  function addScan(scan) {
    if (!scan || typeof scan !== "object" || !scan.id || !scan.timestamp || !scan.classId) {
      console.error("A scan requires id, timestamp, and classId.");
      return false;
    }
    var scans = readScans();
    scans.unshift(scan);
    scans.length = Math.min(scans.length, MAX_SCANS);
    return writeScans(scans);
  }

  function deleteScans(ids) {
    var selected = Array.isArray(ids) ? ids : [ids];
    var removed = new Set(selected);
    return writeScans(readScans().filter(function (scan) {
      return !removed.has(scan.id);
    }));
  }

  function clearScans() {
    try {
      window.localStorage.removeItem(STORAGE_KEY);
      return true;
    } catch (error) {
      console.error("Unable to clear AgriCure scan history.", error);
      return false;
    }
  }

  function stats() {
    var scans = readScans();
    var healthyScans = scans.filter(function (scan) {
      return scan.classId === "Tomato_healthy" || scan.severity === "healthy";
    });
    var pathogenScans = scans.filter(function (scan) {
      return scan.classId !== "Tomato_healthy" && scan.severity !== "healthy";
    });
    var diseases = new Set(pathogenScans.map(function (scan) {
      return scan.classId;
    }));
    var confidenceTotal = scans.reduce(function (total, scan) {
      return total + (Number(scan.confidence) || 0);
    }, 0);
    return {
      total: scans.length,
      healthy: healthyScans.length,
      pathogens: pathogenScans.length,
      distinctDiseases: diseases.size,
      healthIndex: scans.length ? Math.round(healthyScans.length / scans.length * 100) : 0,
      averageConfidence: scans.length ? Math.round(confidenceTotal / scans.length * 10) / 10 : 0
    };
  }

  window.AgriCureStore = Object.freeze({
    getScans: getScans,
    addScan: addScan,
    deleteScans: deleteScans,
    clearScans: clearScans,
    stats: stats
  });
}());
