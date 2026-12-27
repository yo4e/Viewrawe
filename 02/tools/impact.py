"""Measure rendered display codes in the uncompressed Chrome captures."""
from pathlib import Path
from sys import argv
from PIL import Image, ImageStat, ImageChops

source=Path(argv[1])
def sample(key,rect):
    region=Image.open(source/(key+'.png')).convert('RGB').crop(rect)
    # Y' from sRGB display codes (Pillow's standard RGB to L conversion).
    g=ImageStat.Stat(region.convert('L'))
    gray=region.convert('L')
    w,h=gray.size
    grad=ImageChops.difference(gray.crop((0,0,w,h-1)),gray.crop((0,1,w,h)))
    print(f'{key:14} {rect}   mean {g.mean[0]:.2f}   std {g.stddev[0]:.2f}   vertical RMS {ImageStat.Stat(grad).rms[0]:.2f}')

for key in ['low-side','side']:
    sample(key,(180,620,234,633))
    sample(key,(180,684,234,697))
for key in ['matte-cedar','cedar']:
    sample(key,(1160,453,1290,473))
for key in ['flat-tip','tip']:
    sample(key,(870,699,1090,748))
for key in ['curve-pages','pages']:
    sample(key,(895,666,1075,725))
for key in ['sharp-pages','pages']:
    sample(key,(1190,125,1380,245))
