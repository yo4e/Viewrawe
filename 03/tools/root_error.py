"""Independent rays at a subsample of upward-facing litter vertices."""
import argparse
from collections import defaultdict
import csv
import math
from pathlib import Path
import sys


def summarize(rows):
    data=defaultdict(list)
    seen=set()
    for row in rows:
        key=int(row['vertex'])
        if key in seen:
            raise ValueError('Repeated test point')
        seen.add(key)
        name=row['plant']
        for method in ['est','local']:
            for c in 'rgb':
                x,y=(float(row[f'{k}_{c}']) for k in (method,'reference'))
                if not (math.isfinite(x) and math.isfinite(y) and min(x,y)>=0):
                    raise ValueError('Invalid sample')
                data[name,method].append((x,y))
    if set(data)!={(p,m) for p in ('pothos','pilea') for m in ('est','local')}:
        raise ValueError('Incomplete comparison')
    for (name,method),xy in sorted(data.items()):
        n=len(xy)
        diff=[x-y for x,y in xy]
        codes=sorted(abs(127.5*(math.sqrt(x)-math.sqrt(y))) for x,y in xy)
        def rms(v):
            return math.sqrt(sum(t*t for t in v)/n)
        yield (name,method,n//3,*[f'{v:.7f}' for v in [
            sum(diff)/n,rms(diff),rms(codes),codes[n//2],codes[math.ceil(.95*n)-1],codes[-1]]])


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('trials',type=Path)
    args=cli.parse_args()
    out=csv.writer(sys.stdout,lineterminator='\n')
    out.writerow('plant method vertices mean_signed_linear rms_linear rms_codes median_abs_codes p95_abs_codes peak_abs_codes'.split())
    with args.trials.open() as f:
        out.writerows(summarize(csv.DictReader(f)))
