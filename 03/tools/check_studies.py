"""Cross-check photographs and the readouts saved by studies.mjs.

With two folders compare two deployments. With one folder verify pairs
from --pair or --field. No WebP-derived pixel error is reported.
"""
import argparse
import csv
from hashlib import sha256
import json
import math
from pathlib import Path
import sys

from PIL import Image


def require(test,message):
    if not test:
        raise ValueError(message)


def load(folder):
    found = {}
    for r in json.loads((folder/'study.json').read_text()):
        name = r['name']
        path = folder/name
        require(path.parent == folder and path.suffix == '.webp', 'Invalid file')
        data = path.read_bytes()
        require(len(data) == r['bytes'] and sha256(data).hexdigest() == r['sha256'], name+' changed')
        with Image.open(path) as im:
            require(im.format=='WEBP' and im.size==(r['w'],r['h'])==(1200,750),name+' dimensions')
            im.verify()
        key = (r['key'],r['setting'])
        require(key not in found and r['main']>0 and r['secondary']>=0,name+' submission')
        require(r['samples']==(24 if r['change'] or r['key']=='attic' else 48),name+' samples')
        found[key] = r
    require(found,'Empty study')
    return found


def pose(a,b):
    for name in ('camera','pose','samples','aperture','key','change'):
        require(a[name]==b[name],a['key']+' different '+name)
    return dict(view=a['key'],samples=a['samples'],before_main=a['main'],after_main=b['main'],
                before_focus_mm=round(a['focus']*1000,5),after_focus_mm=round(b['focus']*1000,5))


def compare(first,second):
    a,b=map(load,(first,second))
    require(a.keys()==b.keys(),'Different views')
    for k,v in a.items():
        w=b[k]
        require(k[1]==1 and not v['change'],'Use two complete deployments')
        yield dict(**pose(v,w),before_sha256=v['sha256'],after_sha256=w['sha256'])


def variants(path):
    rows=load(path)
    names=sorted({key for key,setting in rows})
    require(len(names)*2==len(rows),'Incomplete pair')
    for key in names:
        a,b=rows[key,0],rows[key,1]
        for field in ['fluff','main','focus','live']:
            require(a[field]==b[field],key+' different '+field)
        require(a['aperture']==0 and b['change'] and b['difference'],key+' missing control')
        pair=pose(a,b)
        d=b['difference']
        require(0<=d['mae']<=d['rms']<=d['peak']<=255 and
                0<=d['ge6']<=d['changed']<=1,key+' invalid display counts')
        row={k:d[k] for k in ['mae','rms','peak','changed','ge6']}
        for setting in ['off','on']:
            for measure in ['luma','brightFraction','adjacentRMS']:
                row[setting+'_'+measure] = d[setting][measure]
        require(all(math.isfinite(f) for f in row.values()),key+' nonfinite display measure')
        yield dict(effect=b['change'],**pair,hairs=b['fluff'],
                   **{k:round(v,8) for k,v in row.items()})


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('before',type=Path)
    parser.add_argument('after',type=Path,nargs='?')
    cli=parser.parse_args()
    items=list(compare(cli.before,cli.after) if cli.after else variants(cli.before))
    stream=csv.DictWriter(sys.stdout,fieldnames=list(items[0]),lineterminator='\n')
    stream.writeheader()
    stream.writerows(items)
