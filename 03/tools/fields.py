"""Pack square roots of irradiance in RGB and a visibility or cosine scalar in A."""
from pathlib import Path
import sys
from PIL import Image

sizes = {'desk':(576,464), 'book':(640,480), 'point':(320,1280), 'wide':(1536,840),
         'cabinet':(1280,2496), 'boards':(1728,1856), 'rug':(1360,1176),
         'deck':(1024,2560), 'cover':(512,672)}
src, dst = map(Path, sys.argv[1:3])
for name in sys.argv[3:] or sizes:
    size = sizes[name]
    raw = (src / (name+'.rgba')).read_bytes()
    if len(raw)!=size[0]*size[1]*4:
        raise ValueError(name+' size')
    Image.frombytes('RGBA',size,raw).save(dst / (name+'.webp'),lossless=True,method=5)
