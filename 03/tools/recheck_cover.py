"""Retest the specific 512-cover field whose probe grid had one repeated pixel.

Run only with the obsolete full set of 91 strips. For all new bakes use
cover.py directly. No checkpoint name, header or solver ID is changed.
"""
import argparse
import csv
import json
import os
from pathlib import Path
import subprocess

from cover import (build, check_input, digest, exclusive, fingerprint, proof, repo,
                   require, save_record, verified, vertex_job)

prior='48054916d642a37cce3fc0ff969d31e7867dac69b21b02170a2a906d36809b92'
corrected='5e8db77462d1747ea9ccac625eb6ac819e8b3a9f70c111dc88a07bbd0d4b4438'


def replay(base,scene,local,old,out,jobs):
    check_input(base)
    current=vertex_job(scene,local)
    require(out!=repo and repo not in out.parents and not out.exists(),'Use a new work folder')
    original=json.loads((old/'job.json').read_text())
    replay_id=fingerprint(original)
    require(original['code']['cover.cpp']==prior and current['code']['cover.cpp']==corrected,
            'Unexpected sampling revisions')
    # Only the pick() lines inside score() changed between these two
    # cover.cpp revisions. All other job inputs must match exactly.
    expected={**original,'code':{**original['code'],'cover.cpp':corrected}}
    require(expected==current and digest(base/'cover.rgba')==original['control'],'Lighting inputs changed')
    with (old/'holdout.csv').open() as f:
        attempts=list(csv.DictReader(f))
    require(len(attempts)==1440 and len({(r['x'],r['y']) for r in attempts})==1439 and
            attempts[1235]==attempts[1283],'Different failure')
    require((old/'cover.rgba').stat().st_size==4*512*672,'Truncated previous field')
    previous=digest(old/'cover.rgba')
    out.mkdir()
    with exclusive(out/'.lock') as lock:
        root=out/'cabinet-blocks'
        root.mkdir()
        for label,n,stride in [('pass',344064,4096),('redo',13142,2048)]:
            for j in range(0,n,stride):
                name=f'{label}-{j}.bin'
                f=old/'cabinet-blocks'/name
                require(f.stat().st_size==104+24*min(stride,n-j),'Missing block '+name)
                os.link(f,root/name)
        build('cover.cpp',out/'solver',jobs)
        with (out/'trace.log').open('w') as log:
            subprocess.run([out/'solver',scene,local/'vertices.bin',out,replay_id,base/'cover.rgba'],
                           check=True,pass_fds=(lock,),cwd=repo,stderr=log)
        lines=(out/'trace.log').read_text()
        require('first 344064/344064 restored 344064 ' in lines and
                'redo 13142/13142 restored 13142 ' in lines,'Expected both full passes to be cached')
        require(digest(out/'cover.rgba')==digest(old/'cover.rgba')==previous,'Restored field changed')
        require(vertex_job(scene,local)==current and digest(base/'cover.rgba')==original['control'],
                'Input changed')
        save_record(out/'replay.json',{'source_blocks':replay_id, 'check_job':fingerprint(current),
                    'cover_sha256':previous,'old_check':digest(old/'holdout.csv'),
                    'new_check':digest(out/'holdout.csv')})
        save_record(out/'job.json',current)
        save_record(out/'verified.json',proof(current,out))
        print(json.dumps(verified(scene,local,out)[1],indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    keys=['base','scene','local','old','out']
    for key in keys:
        parser.add_argument(key,type=Path)
    parser.add_argument('--jobs',type=int,choices=(1,2),default=1)
    args=parser.parse_args()
    replay(*(getattr(args,key).resolve() for key in keys),jobs=args.jobs)
