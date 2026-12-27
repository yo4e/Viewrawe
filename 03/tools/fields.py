"""Package linear incident-light fields with a square-root transfer curve."""
from pathlib import Path
import sys
from PIL import Image

src, dst = map(Path, sys.argv[1:3])
for name, size in [('desk',(576,464)), ('book',(640,480)), ('point',(320,1280)), ('wide',(1536,840)), ('cabinet',(1280,1120)), ('boards',(1728,1856)), ('rug',(1360,1176))]:
    pixels = (src / (name+'.rgb')).read_bytes()
    assert len(pixels)==size[0]*size[1]*3
    image = Image.frombytes('RGB',size,pixels)
    image.save(dst / (name+'.webp'),lossless=True,method=5)

for name, size in [('deck',(896,616)), ('cover',(512,672))]:
    raw = (src / (name+'.rgba')).read_bytes()
    assert len(raw)==size[0]*size[1]*4
    Image.frombytes('RGBA',size,raw).save(dst / (name+'.webp'),lossless=True,method=5)
