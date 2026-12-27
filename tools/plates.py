"""Encode successful browser trials for the repository. Requires Pillow."""
from PIL import Image, ImageChops
from pathlib import Path
import sys
source=Path(sys.argv[1])
dest=Path(__file__).resolve().parents[1]/'docs'/'plates'
dest.mkdir(exist_ok=True)
for f in sorted(source.glob('*.png')):
    im=Image.open(f).convert('RGB')
    assert im.size==(1280,800)
    if f.stem.endswith('-full'):
        before=Image.open(source/(f.stem[:-5]+'.png')).convert('RGB')
        diff=ImageChops.difference(before,im)
        print(f.stem,diff.getextrema(),diff.getbbox())
    else:
        im.save(dest/(f.stem+'.webp'),quality=94)
