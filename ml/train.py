import json
from pathlib import Path

import numpy as np
import tensorflow as tf
from sklearn.metrics import classification_report
from sklearn.model_selection import train_test_split

# ---------- settings ----------
DATA_DIR = Path(r"E:\Agricure\ml\data\filtered_small")  # switch to 'filtered' later
OUT_DIR = Path(__file__).parent
IMG_SIZE = 224
BATCH = 32
SEED = 42
EPOCHS_HEAD = 5
EPOCHS_FINE = 5
AUTOTUNE = tf.data.AUTOTUNE

# ---------- collect files ----------
class_names = sorted(p.name for p in DATA_DIR.iterdir() if p.is_dir())
paths, labels = [], []
for i, name in enumerate(class_names):
    for f in (DATA_DIR / name).iterdir():
        if f.suffix.lower() in (".jpg", ".jpeg", ".png"):
            paths.append(str(f))
            labels.append(i)
print(f"{len(paths)} images, {len(class_names)} classes")

# ---------- 80 / 10 / 10 split (stratified) ----------
train_p, temp_p, train_l, temp_l = train_test_split(
    paths, labels, test_size=0.2, stratify=labels, random_state=SEED)
val_p, test_p, val_l, test_l = train_test_split(
    temp_p, temp_l, test_size=0.5, stratify=temp_l, random_state=SEED)
print(f"train {len(train_p)} | val {len(val_p)} | test {len(test_p)}")

# ---------- input pipeline ----------
def load(path, label):
    img = tf.io.read_file(path)
    img = tf.image.decode_image(img, channels=3, expand_animations=False)
    img = tf.image.resize(img, (IMG_SIZE, IMG_SIZE))
    img.set_shape([IMG_SIZE, IMG_SIZE, 3])
    return img, label

augment = tf.keras.Sequential([
    tf.keras.layers.RandomFlip("horizontal_and_vertical"),
    tf.keras.layers.RandomRotation(0.1),
    tf.keras.layers.RandomZoom(0.1),
    tf.keras.layers.RandomContrast(0.1),
])

def make_ds(p, l, training):
    ds = tf.data.Dataset.from_tensor_slices((p, l))
    if training:
        ds = ds.shuffle(len(p), seed=SEED)
    ds = ds.map(load, num_parallel_calls=AUTOTUNE).batch(BATCH)
    if training:
        ds = ds.map(lambda x, y: (augment(x, training=True), y),
                    num_parallel_calls=AUTOTUNE)
    return ds.prefetch(AUTOTUNE)

train_ds = make_ds(train_p, train_l, True)
val_ds = make_ds(val_p, val_l, False)
test_ds = make_ds(test_p, test_l, False)

# ---------- model ----------
base = tf.keras.applications.MobileNetV2(
    input_shape=(IMG_SIZE, IMG_SIZE, 3), include_top=False, weights="imagenet")
base.trainable = False

inputs = tf.keras.Input(shape=(IMG_SIZE, IMG_SIZE, 3))          # raw pixels 0-255
x = tf.keras.layers.Rescaling(1 / 127.5, offset=-1)(inputs)      # scaling lives INSIDE the model
x = base(x, training=False)
x = tf.keras.layers.GlobalAveragePooling2D()(x)
x = tf.keras.layers.Dropout(0.2)(x)
outputs = tf.keras.layers.Dense(len(class_names), activation="softmax")(x)
model = tf.keras.Model(inputs, outputs)

# ---------- stage 1: train the new head ----------
model.compile(optimizer=tf.keras.optimizers.Adam(1e-3),
              loss="sparse_categorical_crossentropy", metrics=["accuracy"])
print("\n=== Stage 1: training classifier head ===")
model.fit(train_ds, validation_data=val_ds, epochs=EPOCHS_HEAD)

# ---------- stage 2: fine-tune top layers ----------
base.trainable = True
for layer in base.layers[:-30]:
    layer.trainable = False
model.compile(optimizer=tf.keras.optimizers.Adam(1e-5),
              loss="sparse_categorical_crossentropy", metrics=["accuracy"])
print("\n=== Stage 2: fine-tuning ===")
model.fit(train_ds, validation_data=val_ds, epochs=EPOCHS_FINE,
          callbacks=[tf.keras.callbacks.EarlyStopping(
              patience=2, restore_best_weights=True)])

# ---------- evaluate ----------
loss, acc = model.evaluate(test_ds)
print(f"\nTEST ACCURACY: {acc * 100:.2f}%")

preds = np.argmax(model.predict(test_ds), axis=1)
print(classification_report(test_l, preds, target_names=class_names))

# ---------- save ----------
model.save(OUT_DIR / "agricure.keras")
with open(OUT_DIR / "labels.json", "w") as f:
    json.dump(class_names, f, indent=2)
print("Saved agricure.keras and labels.json")