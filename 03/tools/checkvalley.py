"""Measure the disagreement in shared gutter texels after WebP coding."""
from pathlib import Path
from math import sqrt
from PIL import Image, ImageChops


def pixels(row, col):
    with Image.open(Path("03/valley") / f"{row}-{col % 16}.webp") as tile:
        assert not any(tile.info.get(k) for k in ('xmp', 'exif', 'icc_profile'))
        assert tile.size == (528, 528)
        return tile.convert('RGB')


def accumulate(hist, a, b):
    d = ImageChops.difference(a, b).histogram()
    for i, k in enumerate(d):
        hist[i % 256] += k


def summarize(hist):
    count = sum(hist)
    error = sqrt(sum(n*x*x for x, n in enumerate(hist))/count)
    p99 = next(x for x in range(256) if sum(hist[:x+1]) >= count*.99)
    print(f"{count} channels, RMS {error:.4f}, p99 {p99}, >16 {sum(hist[17:])}")
    assert error < 4 and p99 < 15


if __name__ == "__main__":
    across, down = [0]*256, [0]*256
    for j in range(2, 5):
        for i in range(16):
            tile = pixels(j, i)
            accumulate(across, tile.crop((518, 8, 522, 520)),
                       pixels(j, i+1).crop((6, 8, 10, 520)))
            if j < 4:
                accumulate(down, tile.crop((8, 518, 520, 522)),
                           pixels(j+1, i).crop((8, 6, 520, 10)))
    summarize(across)
    summarize(down)
