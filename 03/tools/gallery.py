"""Make a thumbnail contact sheet from the real 3D view captures."""
from pathlib import Path
import json,subprocess,sys
from PIL import Image

base,tag=Path(sys.argv[1]),sys.argv[2]
order=json.loads(subprocess.check_output(["node","--input-type=module","-e",
    "import {sections} from './03/views.js';console.log(JSON.stringify(Object.values(sections).flat()))"]))
assert len(order)==42
w,h=304,190
sheet=Image.new("RGB",(w*6,h*7))
for i,key in enumerate(order):
    prefix=base/(tag+'-'+key)
    path=next(prefix.with_suffix(e) for e in (".png",".jpg",".webp") if prefix.with_suffix(e).exists())
    with Image.open(path) as im:
        assert abs(im.width/im.height-1.6)<.01
        thumb=im.convert("RGB").resize((w,h),Image.Resampling.LANCZOS)
        sheet.paste(thumb,((i%6)*w,(i//6)*h))
sheet.save("03/views.webp",quality=88,method=6)
