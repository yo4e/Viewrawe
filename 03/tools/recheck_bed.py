"""Replay the first soil result to re-test the one occluded camera.

For new jobs use bed.py. The cache identity below is restricted to two
specific solver revisions. Only pot_rim inside views[] changed. Reuse
must be complete and the five other cameras must reproduce exactly.
"""
import argparse
import csv
import json
import os
from pathlib import Path
import subprocess

from bed import inputs, job_record, proof, scores, study_record, verified
from graft import build, digest, exclusive, fingerprint, repo, require, save_record

prior='211f28ad0648f1906364e30f1bc7e1877113c52e1c039958d5f72607fe3eecb2'
corrected='632eec6dc41c998588af5c97c5f4a31da091f4e7cd1af1d01720db6575cb0785'


def read(path):
    with path.open() as f:
        return list(csv.DictReader(f))


def replay(scene,local,study,old,out,jobs):
    require(not out.exists() and all(p!=out and p not in out.parents
            for p in (repo,local,study,old)), 'Use a separate new work folder')
    trial=study_record(scene,local,study)
    current=job_record(trial)
    original=json.loads((old/'job.json').read_text())
    cache=fingerprint(original)
    expected={**original,'files':{**original['files'],'bed.cpp':corrected}}
    require(original['files']['bed.cpp']==prior and expected==current,'Unexpected solver revisions')
    before=read(old/'validation.csv')
    require(len(before)==2174 and {r['view'] for r in before}==
            {'sunlit','leaf_litter','shelf','under_stem','dark_rim'},'Different incomplete trial')
    previous=digest(old/'bed.rgb')
    require(previous=='27859743cadee9a2c9ca58c4e97ea9ed7d10999070f8f3426b461643caa4a463',
            'Different soil bake')
    out.mkdir()
    with exclusive(out/'.lock') as lock:
        for name,data in inputs(trial,study).items():
            require(data==(old/name).read_bytes(), 'Changed '+name)
            (out/name).write_bytes(data)
        (out/'blocks').mkdir()
        for j in range(0,512*1024,4096):
            path=old/'blocks'/f'{j}.bin'
            require(path.stat().st_size==104+24*4096,'Partial block')
            os.link(path,out/'blocks'/path.name)
        build('bed.cpp',out/'solver',jobs)
        with (out/'trace.log').open('w') as log:
            subprocess.run([out/'solver',scene,local/'vertices.bin',out,cache],
                           check=True,pass_fds=(lock,),cwd=repo,stderr=log)
        require('Bedding 524288/524288 reused 524288 ' in (out/'trace.log').read_text(),
                'Not a full cache hit')
        require(previous==digest(old/'bed.rgb')==digest(out/'bed.rgb'),'Restored field changed')
        (out/'bed.webp').write_bytes((old/'bed.webp').read_bytes())
        after=read(out/'validation.csv')
        require([r for r in after if r['view']!='pot_rim']==before and len(after)>len(before)+100,
                'Unexpected holdouts')
        print(json.dumps(scores(out/'validation.csv',out/'scores.csv'),indent=2))
        require(current==job_record(study_record(scene,local,study)),'Input changed')
        save_record(out/'replay.json',{'source_blocks':cache,'check_job':fingerprint(current),
                    'bed_sha256':previous,'old_check':digest(old/'validation.csv'),
                    'new_check':digest(out/'validation.csv')})
        save_record(out/'job.json',current)
        save_record(out/'verified.json',proof(current,out))
        print(json.dumps(verified(trial,out),indent=2))


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    keys=['scene','local','study','old','out']
    for key in keys:
        parser.add_argument(key,type=Path)
    parser.add_argument('--jobs',type=int,choices=(1,2),default=1)
    args=parser.parse_args()
    replay(*(getattr(args,key).resolve() for key in keys),jobs=args.jobs)
