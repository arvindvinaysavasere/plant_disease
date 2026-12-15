import random, shutil
from pathlib import Path

SRC = Path(r"E:\Agricure\ml\data\filtered")
DST = Path(r"E:\Agricure\ml\data\filtered_small")
CAP = 350
random.seed(42)

for cls in sorted(p for p in SRC.iterdir() if p.is_dir()):
    files = list(cls.glob("*"))
    random.shuffle(files)
    out = DST / cls.name
    out.mkdir(parents=True, exist_ok=True)
    for f in files[:CAP]:
        shutil.copy(f, out / f.name)
    print(cls.name, min(len(files), CAP))