"""Cut the horizon band from Andreas Mischok's Alps Field (CC0).
From the repository root, pass Poly Haven's tone-mapped 8192 × 4096 JPEG.
Each tile includes eight texels from its neighbours. The seam wraps in x.
"""
import hashlib
import sys
from pathlib import Path
from PIL import Image

target = Path("03/valley")
n, overlap = 512, 8


def cut(src):
    if hashlib.md5(src.read_bytes()).hexdigest() != "6693084c7fd3831ba3c183314fbb6ade":
        raise ValueError("Expected the tone-mapped alps_field.jpg from Poly Haven")
    target.mkdir(parents=True, exist_ok=True)
    with Image.open(src) as original:
        w, h = original.size
        if (w, h, original.mode) != (16*n, 8*n, "RGB"):
            raise ValueError("Unexpected JPEG dimensions")
        original.load()
        for j in range(2, 5):
            top = j*n - overlap
            bottom = (j+1)*n + overlap
            for i in range(16):
                x = i*n - overlap
                edge = n + 2*overlap
                dst = Image.new("RGB", (edge, edge))
                for start in [x-w, x, x+w]:
                    a = max(0, start)
                    b = min(w, start+edge)
                    if a < b:
                        dst.paste(original.crop((a, top, b, bottom)), (a-start, 0))
                dst.save(target / f"{j}-{i}.webp", quality=94, method=6)
    files = list(target.glob('*.webp'))
    print(len(files), "tiles,", sum(f.stat().st_size for f in files), "bytes")


if __name__ == "__main__":
    cut(Path(sys.argv[1]))
