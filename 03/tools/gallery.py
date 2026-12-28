"""Make a thumbnail contact sheet from the real 3D view captures."""
from pathlib import Path
import json,subprocess,sys,hashlib
from PIL import Image

base=Path(sys.argv[1])
tag=sys.argv[2] if len(sys.argv)>2 else None
order=json.loads(subprocess.check_output(["node","--input-type=module","-e",
    "import {sections} from './03/views.js';console.log(JSON.stringify(Object.values(sections).flat()))"]))
assert len(order)==42
if tag is None:
    # Use the 19 published views and the remaining 23 thumbnails exactly
    # once. Require their final render logs, including exposure completion.
    merged={}
    for name,shape in [('capture-03',(1440,900)),('capture-03-extras',(960,600))]:
        for row in json.loads((base/(name+'.json')).read_text()):
            key=row['key']
            assert key in order and key not in merged
            assert row['version']=='03' and row['quality']=='high'
            assert (row['w'],row['h'])==shape and row['dpr']==1
            assert row['samples']==(24 if key=='attic' else 48)
            merged[key]=row
    assert set(order)==set(merged)
w,h=304,190
sheet=Image.new("RGB",(w*6,h*7))
for i,key in enumerate(order):
    if tag is None:
        path=base/'03'/(key+'.webp')
        assert hashlib.sha256(path.read_bytes()).hexdigest()==merged[key]['sha256']
    else:
        prefix=base/(tag+'-'+key)
        path=next(prefix.with_suffix(e) for e in (".png",".jpg",".webp") if prefix.with_suffix(e).exists())
    with Image.open(path) as im:
        assert abs(im.width/im.height-1.6)<.01
        thumb=im.convert("RGB").resize((w,h),Image.Resampling.LANCZOS)
        sheet.paste(thumb,((i%6)*w,(i//6)*h))
sheet.save("03/views.webp",quality=88,method=6)
