"""Package linear incident-light fields with a square-root transfer curve."""
from pathlib import Path
import sys
from PIL import Image

src, dst = map(Path, sys.argv[1:3])
for name, size in [('desk',(576,464)), ('book',(640,480)), ('point',(320,1280)), ('wide',(1536,840)), ('cover',(384,512))]:
    pixels = (src / (name+'.rgb')).read_bytes()
    assert len(pixels)==size[0]*size[1]*3
    image = Image.frombytes('RGB',size,pixels)
    image.save(dst / (name+'.webp'),lossless=True,method=5)

raw = (src / 'deck.rgba').read_bytes()
assert len(raw)==896*616*4
Image.frombytes('RGBA',(896,616),raw).save(dst / 'deck.webp',lossless=True,method=5)
