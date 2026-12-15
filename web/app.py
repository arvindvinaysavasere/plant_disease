from flask import Flask, jsonify, render_template, request
from pathlib import Path
import io
import json
import threading
import time

import numpy as np
from PIL import Image
import tensorflow as tf

BASE_DIR = Path(__file__).resolve().parent
MODEL_PATH = BASE_DIR / "model" / "agricure.tflite"
LABELS_PATH = BASE_DIR / "model" / "labels.json"
TREATMENTS_PATH = BASE_DIR / "treatments.json"

app = Flask(__name__)

with LABELS_PATH.open("r", encoding="utf-8") as handle:
    LABELS = json.load(handle)
with TREATMENTS_PATH.open("r", encoding="utf-8") as handle:
    TREATMENTS = json.load(handle)

# Agronomy content must be verified by an agriculture officer before real use.
interpreter = None
inference_lock = threading.Lock()


def load_model():
    global interpreter
    if interpreter is None:
        interpreter = tf.lite.Interpreter(model_path=str(MODEL_PATH))
        interpreter.allocate_tensors()
    return interpreter


@app.route("/")
def dashboard():
    return render_template("dashboard.html")


@app.route("/scan")
def scan():
    return render_template("scan.html")


@app.route("/history")
def history():
    return render_template("history.html")


@app.route("/guide")
def guide():
    return render_template("guide.html", treatments=TREATMENTS)


@app.route("/about")
def about():
    return render_template("about.html")


@app.route("/health")
def health():
    loaded = MODEL_PATH.is_file() and len(LABELS) == 10
    return jsonify({"status": "ok" if loaded else "offline", "model": "MobileNetV2", "classes": 10})


@app.route("/api/treatments")
def api_treatments():
    return jsonify(TREATMENTS)


@app.post("/predict")
def predict():
    upload = request.files.get("image")
    if upload is None:
        return jsonify({"error": "No image provided"}), 400

    try:
        image = Image.open(io.BytesIO(upload.read())).convert("RGB")
        image = image.resize((224, 224), Image.Resampling.BILINEAR)
        pixel_data = np.asarray(image, dtype=np.float32)
        pixel_data = np.expand_dims(pixel_data, axis=0)
    except Exception:
        return jsonify({"error": "Invalid image"}), 400

    started = time.perf_counter()
    try:
        with inference_lock:
            model = load_model()
            input_detail = model.get_input_details()[0]
            output_detail = model.get_output_details()[0]
            model.set_tensor(input_detail["index"], pixel_data)
            model.invoke()
            scores = model.get_tensor(output_detail["index"])[0]

        top_indices = np.argsort(scores)[-3:][::-1]
        results = []
        for index in top_indices:
            class_id = LABELS[int(index)]
            treatment = TREATMENTS.get(class_id, {})
            results.append({
                "id": class_id,
                "name": treatment.get("name", class_id),
                "confidence": round(float(scores[int(index)]) * 100, 2),
                "treatment": treatment,
            })
        elapsed_ms = round((time.perf_counter() - started) * 1000, 1)
        return jsonify({"results": results, "inference_ms": elapsed_ms})
    except Exception as exc:
        app.logger.exception("Inference failed")
        return jsonify({"error": "Model inference failed", "detail": str(exc)}), 500


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
