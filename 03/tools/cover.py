"""Solve only the illustrated book's shadow map on the approved revision.

The old cover is a control. All generated strips belong in a new folder
beside (not inside) either the vertex solve or the receiver recovery.
"""
import argparse
import csv
import json
import math
from pathlib import Path
import re
import subprocess

from graft import (build, check_input, digest, exclusive, fingerprint, here, identity,
                   pin, repo, require, save_record, unroll)


def vertex_job(scene,local):
    plan=json.loads((local/'plan.json').read_text())
    result=json.loads((local/'verified.json').read_text())
    require(plan['base']==identity() and plan['revised_glasses'],'unexpected revision')
    require(fingerprint(plan)==result['job'],'local job mismatch')
    require(digest(scene)==plan['new_scene']['sha256'],'scene mismatch')
    for name,sig in plan['sources'].items():
        require(digest(here/name)==sig,'source changed '+name)
    for name,sig in result['sha256'].items():
        require(digest(local/name)==sig,'light data changed '+name)
    count=plan['new_scene']['vertices']
    require((local/'vertices.bin').stat().st_size==count*4,'wrong field size')
    unroll(local/'sun.bin',count)
    require(sum(n for k,n in result['counts'].items() if k.startswith('glasses-'))==43350,
            'expected every opaque spectacles vertex')
    return {'scene':plan['new_scene'],'vertices':result,'level':4,'size':[512,672],
            'control':next(p['sha256'] for p in pin['receivers'] if p['level']==4),
            'code':{n:digest(here/n) for n in ('cover.cpp','cover.py')}}


def summary(path):
    with path.open() as f:
        rows=list(csv.DictReader(f))
    require(len(rows)==len(set((r['x'],r['y']) for r in rows))==1440,'bad sample list')
    def rms(values):
        return math.sqrt(sum(x*x for x in values)/len(values))
    result={}
    for name,fields in [('rgb','rgb'),('fixture','a')]:
        residual={k:[] for k in ['old','new','ref_ab']}
        for r in rows:
            for c in fields:
                a,b=[float(r[k+'_'+c]) for k in ('ref1','ref2')]
                def code(x):
                    return 127.5*(1+x if c=='a' else math.sqrt(max(0,x)))
                require(math.isfinite(a) and math.isfinite(b),'nonfinite sample')
                for k in ['old','new']:
                    residual[k].append(float(r[k+'_'+c])-code((a+b)/2))
                residual['ref_ab'].append(code(a)-code(b))
        result[name]={k:round(rms(seq),6) for k,seq in residual.items()}
    return result


def proof(record,out):
    reports=(out/'trace.log').read_text().splitlines()
    hits=[r for r in reports if re.fullmatch(r'receiver 4: \d+ / 344064 points revisited at 1536',r)]
    require(len(hits)==1 and reports[-1].startswith('Cover validated against independent sequences at '),
            'level 4 solve not complete')
    require((out/'cover.rgba').stat().st_size==512*672*4,'cover shape')
    return {'job':fingerprint(record),'level':4,'summary':hits[0],'rms_codes':summary(out/'holdout.csv'),
            'sha256':{n:digest(out/n) for n in ['cover.rgba','holdout.csv']}}


def verified(scene,local,out):
    record=vertex_job(scene,local)
    require(record==json.loads((out/'job.json').read_text()),'cover job changed')
    outcome=proof(record,out)
    require(outcome==json.loads((out/'verified.json').read_text()),'cover data changed')
    return record,outcome


def solve(base,scene,local,out,jobs):
    require(out!=repo and repo not in out.parents and out not in (base,base/'hi',local)
            and base/'hi' not in out.parents and local not in out.parents,'separate output required')
    check_input(base)
    record=vertex_job(scene,local)
    require(digest(base/'cover.rgba')==record['control'],'control changed')
    out.mkdir(exist_ok=True)
    with exclusive(out/'.lock') as lock:
        info=out/'job.json'
        if info.is_file():
            require(json.loads(info.read_text())==record,'job changed')
        else:
            require(not any(p.name!='.lock' for p in out.iterdir()),'nonempty cover folder')
            save_record(info,record)
        if not (out/'verified.json').exists():
            if (out/'PAUSE').exists():
                raise SystemExit('PAUSE is set')
            build('cover.cpp',out/'solver',jobs)
            with (out/'trace.log').open('w') as log:
                status=subprocess.call([out/'solver',scene,local/'vertices.bin',out,fingerprint(record),
                                        base/'cover.rgba'],pass_fds=(lock,),cwd=repo,stderr=log)
            if status:
                raise SystemExit(status)
            require(digest(base/'cover.rgba')==record['control'] and record==vertex_job(scene,local),
                    'inputs changed during solve')
            save_record(out/'verified.json',proof(record,out))
        print(json.dumps(verified(scene,local,out)[1],indent=2))


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    for name in ('base','scene','local','out'):
        cli.add_argument(name,type=Path)
    cli.add_argument('--jobs',type=int,choices=(1,2),default=1)
    args=cli.parse_args()
    solve(args.base.resolve(),args.scene.resolve(),args.local.resolve(),args.out.resolve(),args.jobs)
