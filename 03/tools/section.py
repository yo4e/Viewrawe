"""Pack the desk's cross sections and distance volume into one WebP."""
from pathlib import Path
import sys
from PIL import Image

src, target = map(Path,sys.argv[1:3])
w,h = 3072,2688
raw = src.read_bytes()
if len(raw) != 4*w*h:
    raise ValueError("Run envelope with scale 2, then distance")
im = Image.frombytes("RGBA",(w,h),raw)
if im.getextrema()[3][0]<128:
    raise ValueError("Unused texels must have nonzero alpha")
im.save(target,lossless=True,method=5)
with Image.open(target) as test:
    assert test.tobytes() == raw
for layer in range(31):
    for x,z in ((6,220),(40,57),(217,208),(115,168),(350,100)):
        def cell(tile):
            return im.getpixel((384*(tile%8)+x,1792+224*(tile//8)+z))
        end = (cell(layer)[3]-128)/127
        start = cell(layer+1)[0]/255
        assert abs(end-start) <= .5/127 + .5/255
print(w,h,target.stat().st_size)
