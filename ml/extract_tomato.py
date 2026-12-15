import zipfile
from pathlib import Path

ZIP_PATH = r"E:\DATASET of leaf images.zip"
DEST = Path(r"E:\Agricure\ml\data\filtered")
CROP = "Tomato"

DEST.mkdir(parents=True, exist_ok=True)
counts = {}
seen = set()  # avoids copying duplicates from the nested PlantVillage folder
IMG_EXT = (".jpg", ".jpeg", ".png")

with zipfile.ZipFile(ZIP_PATH) as z:
    for name in z.namelist():
        parts = name.replace("\\", "/").split("/")
        if name.endswith("/") or len(parts) < 2:
            continue
        if not name.lower().endswith(IMG_EXT):
            continue
        class_name = parts[-2]
        if not class_name.lower().startswith(CROP.lower() + "_"):
            continue
        key = (class_name, parts[-1])
        if key in seen:
            continue
        seen.add(key)
        out_dir = DEST / class_name
        out_dir.mkdir(exist_ok=True)
        with z.open(name) as src, open(out_dir / parts[-1], "wb") as dst:
            dst.write(src.read())
        counts[class_name] = counts.get(class_name, 0) + 1

for cls, n in sorted(counts.items()):
    print(f"{cls}: {n} images")
print(f"\n{len(counts)} classes extracted to {DEST}")