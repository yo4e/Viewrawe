"""Distil the lab-only allocation log to explicit WebGL requests in bytes.

Example:
    node 03/tools/footprint.mjs --live --dpr=2 > run.log
    python3 -B 03/tools/check_footprint.py run.log > allocations.csv

No request URLs, system or client identifiers, or performance timestamps
are copied from the input. JS and GL figures must not be added together.
"""
from argparse import ArgumentParser
import csv
import json
from pathlib import Path
import sys

from check_trials import require


def measurements(path):
    lines=[json.loads(s) for s in path.read_text(encoding='utf-8').splitlines() if s.startswith('{')]
    require(len(lines)>=5,'Incomplete run')
    first, after_load, *visits, after_trip, last=lines
    require(after_load['label']=='loaded' and after_trip['label']=='travelled','Missing GC observations')
    views=[('loaded',first['first'],after_load)]
    views.extend((v['key'],v,None) for v in visits)
    views.append(('travelled',last['last'],after_trip))
    peak=0
    for index,(view,record,gc) in enumerate(views):
        require(view.isascii() and view.isalnum(),'Unexpected view name')
        require(not record['missed'],'Unrecognized GL format')
        sizes=record['groups']
        require(set(sizes)=={'buffers','targets','images'},'Unexpected GL storage group')
        for name,n in sizes.items():
            require(0<=n<=record['high'][name]<=record['totals'][name],'Invalid byte count in '+name)
        total=sum(sizes.values())
        require(total==record['active'] and 0<total<=record['peak'],'Unbalanced storage')
        require(peak<=record['peak'],'Nonmonotonic peak')
        peak=record['peak']
        ram=gc['memory'] if gc else None
        if ram is not None:
            require(0<ram['usedSize']<=ram['totalSize'] and ram['backingStorageSize']>0,'Invalid JS sample')
        yield dict(step=index,view=view,buffers=sizes['buffers'],renderbuffers=sizes['targets'],
                   textures=sizes['images'],active=total,peak_so_far=peak,
                   js_used_after_gc=ram['usedSize'] if ram else '',
                   backing_after_gc=ram['backingStorageSize'] if ram else '')


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    cli.add_argument('log',type=Path)
    rows=list(measurements(cli.parse_args().log))
    writer=csv.DictWriter(sys.stdout,fieldnames=rows[0].keys(),lineterminator='\n')
    writer.writeheader()
    writer.writerows(rows)
