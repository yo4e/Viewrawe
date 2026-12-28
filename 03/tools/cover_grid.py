"""Independent check of the 48 x 30 cover validation grid.

Uses only the published CSV. With --rgba, also match every sample to
the old and new pre-WebP files retained in the scratch tree.
"""
import argparse
import csv
import json
import math
from pathlib import Path

from cover import summary, require


def verify(path, rgba=None):
    scores = summary(path)
    data = [f.read_bytes() for f in rgba] if rgba else []
    require(all(len(b)==512*672*4 for b in data),'Map size')
    with path.open() as f:
        rows = list(csv.DictReader(f))
    errors = {key:[] for key in ['old','new']}
    for j,r in enumerate(rows):
        x,y = int(r['x']),int(r['y'])
        u,v = j%48,j//48
        require(21+469*u//48<=x<21+469*(u+1)//48,'Wrong column')
        require(225+296*v//30<=y<225+296*(v+1)//30,'Wrong row')
        i = (512*y+x)*4
        for k,key in enumerate(['old','new']):
            sample = bytes(int(r[key+'_'+c]) for c in 'rgba')
            if data:
                require(sample==data[k][i:i+4],'Raw data mismatch')
            for c,n in zip('rgb',sample):
                a,b = [float(r[t+'_'+c]) for t in ('ref1','ref2')]
                require(min(a,b)>=0 and math.isfinite(a+b),'Invalid reference')
                errors[key].append(abs(n-127.5*math.sqrt((a+b)*.5)))
    for k,e in errors.items():
        seq = sorted(e)
        scores.setdefault('absolute_rgb_codes',{})[k] = {
            'p95':round(seq[math.ceil(.95*len(seq))-1],6),
            'max':round(seq[-1],6),
            'over_4':sum(q>4 for q in seq),
            'channels':len(seq)
        }
    return {'unique_cells':len(rows),'errors':scores}


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('csv',type=Path)
    cli.add_argument('--rgba',type=Path,nargs=2,metavar=('OLD','NEW'))
    args=cli.parse_args()
    print(json.dumps(verify(args.csv,args.rgba),indent=2))
