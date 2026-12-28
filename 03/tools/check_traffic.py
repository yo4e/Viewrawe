"""Reconcile the HTTP timeline with the static files in a measured commit.

Usage: python3 -B 03/tools/check_traffic.py RECORD_DIR [--site CHECKOUT] [--revision FULL_COMMIT_SHA]
Only same-project relative paths belong in requests.csv. The totals in
the three rows are separate observations, not increments to add together.
"""
import argparse
import csv
from pathlib import Path
import re
import subprocess
import sys
from collections import Counter

from check_trials import check, require


def git_sizes(site,revision):
    # Historical files can be checked in place, without checking out a
    # second working tree or moving HEAD away from the deployed revision.
    require(re.fullmatch('[0-9a-f]{40}',revision),'Use the full commit SHA')
    raw=subprocess.check_output(['git','ls-tree','-rlz',revision],cwd=site)
    result={}
    for entry in raw.split(b'\0'):
        if not entry:
            continue
        meta,path=entry.split(b'\t',1)
        mode,kind,_,size=meta.split()
        if kind==b'blob' and mode in (b'100644',b'100755'):
            result[path.decode()]=int(size)
    return result


def totals(folder, site, revision=None):
    # Includes the page counter checks against per-request byte sums.
    list(check(folder))
    with (folder/'requests.csv').open(newline='',encoding='utf8') as stream:
        entries=list(csv.DictReader(stream))
    phases=['cold','zoom','reload']
    require(list(dict.fromkeys(e['phase'] for e in entries))==phases,'Unexpected measurement phases')
    site=site.resolve()
    frozen=git_sizes(site,revision) if revision else None
    for phase in phases:
        rows=[e for e in entries if e['phase']==phase]
        counts=Counter(e['path'] for e in rows)
        assets={}
        for name in counts:
            require(re.fullmatch(r'[\w-][\w.-]*(?:/[\w-][\w.-]*)*',name,re.ASCII),
                    'Non-project path')
            if frozen is not None:
                require(name in frozen,'No such file at measured revision '+name)
                assets[name]=frozen[name]
                continue
            path=(site/name).resolve()
            require(site in path.parents and path.is_file(),'Unresolved path '+name)
            assets[name]=path.stat().st_size
        for e in rows:
            require(int(e['file_bytes'])==assets[e['path']],'Changed local file '+e['path'])
            for k in ('encoded','decoded','transfer'):
                require(int(e[k])>=0,'Invalid length')
        def total(field):
            return sum(int(e[field]) for e in rows)
        changed=[e for e in rows if e['decoded']!=e['encoded']]
        mismatch=[e for e in rows if e['decoded']!=e['file_bytes']]
        yield dict(phase=phase,requests=len(rows),unique_files=len(assets),
                   unique_bytes=sum(assets.values()),transfer=total('transfer'),
                   encoded=total('encoded'),decoded=total('decoded'),
                   zero_transfer=sum(int(e['transfer'])==0 for e in rows),
                   different_sizes=len(changed),disk_mismatches=len(mismatch),
                   repeated_files=' '.join(k for k,n in counts.items() if n>1),
                   disk_mismatch_files=' '.join(e['path'] for e in mismatch))


if __name__=='__main__':
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument('folder',type=Path)
    p.add_argument('--site',type=Path,default=Path(__file__).resolve().parents[2])
    p.add_argument('--revision')
    args=p.parse_args()
    rows=list(totals(args.folder,args.site,args.revision))
    out=csv.DictWriter(sys.stdout,fieldnames=rows[0].keys(),lineterminator='\n')
    out.writeheader()
    out.writerows(rows)
