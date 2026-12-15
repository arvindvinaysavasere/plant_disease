from pathlib import Path

import numpy as np
import tensorflow as tf

HERE = Path(__file__).parent
model = tf.keras.models.load_model(HERE / "agricure.keras")

converter = tf.lite.TFLiteConverter.from_keras_model(model)
converter.optimizations = [tf.lite.Optimize.DEFAULT]
tflite_model = converter.convert()

out = HERE / "agricure.tflite"
out.write_bytes(tflite_model)
print(f"Saved {out} ({len(tflite_model) / 1e6:.1f} MB)")

# ---- sanity check: TFLite output should match the Keras output ----
interp = tf.lite.Interpreter(model_content=tflite_model)
interp.allocate_tensors()
inp = interp.get_input_details()[0]
outp = interp.get_output_details()[0]
print("Input shape:", inp["shape"], "dtype:", inp["dtype"])

x = np.random.randint(0, 256, (1, 224, 224, 3)).astype("float32")
interp.set_tensor(inp["index"], x)
interp.invoke()
tfl = interp.get_tensor(outp["index"])[0]
ker = model.predict(x, verbose=0)[0]
print("Max difference Keras vs TFLite:", float(np.abs(tfl - ker).max()))
print("Same top class:", int(tfl.argmax()) == int(ker.argmax()))