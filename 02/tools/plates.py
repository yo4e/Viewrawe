"""Verify the source PNGs before producing compact WebP copies for the report."""
from pathlib import Path
from PIL import Image, ImageChops
from sys import argv
import json

source=Path(argv[1])
docs=Path(__file__).resolve().parents[2]/'docs'
dest=docs/'plates-02'
dest.mkdir(exist_ok=True)
results=json.loads((source/'trials.json').read_text())
checks={}
for series in results['series']:
    for row in series['frames']:
        name=row['id']
        pic=Image.open(source/(name+'.png')).convert('RGB')
        assert pic.size==(1600,1000)
        if name.endswith('-all'):
            ref=Image.open(source/(name[:-4]+'.png')).convert('RGB')
            diff=ImageChops.difference(pic,ref)
            changes=sum(v!=(0,0,0) for v in diff.getdata())
            checks[name]={'changedPixels':changes, 'maxError':max(p[1] for p in diff.getextrema())}
            continue
        pic.save(dest/(name+'.webp'),quality=96,method=5)
print(checks)
results['culling']=checks
(docs/'trials-02.json').write_text(json.dumps(results,indent=2,ensure_ascii=False)+'\n')
