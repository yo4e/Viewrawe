"""Update the front pair and a feathered neighbourhood of the north gable.

Use two distinct, deterministic exports (--revised and current). Read the
previous display field from git, including its post-reconstruction edits.
Write exclusively to a fresh directory away from the site. A PAUSE file
stops the worker between blocks. The scene in the browser is not patched.
"""
from argparse import ArgumentParser
from collections import Counter
import csv
from hashlib import sha256
import json
from pathlib import Path
import struct
import subprocess

from graft import (build, digest, exclusive, fingerprint, here, identity,
                   parts, repo, require, save_record, unroll)
from scene_id import describe

edition='b27630b49b330644a5dee081a0885e569cf8a189'
before='b5d2e8e259b926e52b12097624f8efd3e0147d3cdbd64d4ac487373fbb1aa2cc'
after='64fa8802bb675c724d90a8e09d67636de5492de824e9dfc226b121c5ea90503b'
lamps={'vertices.bin':'0cc2c91d7cfc92178c4809eec4e51b7fc73029dd2c2900fced51d26629a3d7c6',
       'sun.bin':'30c33d56c0864959248a9d9aecdbf8d8b9570bd0885f88e264efe12b8f84ae91'}
prints=range(446,466)
nearby=(300,302,303,304,305,309,325,326,327,383,387,492)


def falloff(x,y,z):
    # Distance from the union of the two swept boxes. Full replacement
    # within 75 mm, fading to the old field between 75 and 135 mm.
    lo,hi=(-1.244,-.903) if x<0 else (.668,1.031)
    d=max(lo-x,x-hi,1.128-y,y-1.578,-1.942-z,z+1.906,0)
    t=min(1,max(0,(.135-d)/.06))
    return round(255*t*t*(3-2*t))


def selection(old,new):
    a,A=parts(old)
    b,B=parts(new)
    require(A==B and len(a)==len(b)==538,'Receiver or group layout changed')
    mask=bytearray(sum(p.n for p in b))
    counts=Counter()
    with old.open('rb') as f, new.open('rb') as g:
        for i,(p,q) in enumerate(zip(a,b)):
            require((p.n,p.tag,p.triangles,p.base,p.position)==
                    (q.n,q.tag,q.triangles,q.base,q.position),'Changed layout')
            if i in prints:
                require(q.signature!=p.signature,'Missing revision')
                pos=q.position+24*q.n
                f.seek(pos);g.seek(pos)
                require(f.read(q.triangles*12)==g.read(q.triangles*12),'Different index order')
                if q.tag==0:  # thin reflective pane, no diffuse receiver
                    counts['transparent']+=q.n
                    continue
                require(q.tag in (6,12),'Unidentified material')
                mask[q.base:q.base+q.n]=bytes([255])*q.n
                counts['prints']+=q.n
            else:
                require(p.signature==q.signature,'Changed unrelated group '+str(i))
                if i not in nearby:
                    continue
                g.seek(q.position)
                positions=struct.iter_unpack('<fff',g.read(12*q.n))
                for j,v in enumerate(positions):
                    w=falloff(*v)
                    if w:
                        require(q.tag in (1,6),'Unexpected neighbour')
                        mask[q.base+j]=w
                        counts['gable' if i==387 else 'neighbours']+=1
    require(counts['prints']==21368 and counts['gable']>600,'Not the expected hanging')
    counts['fixed']=mask.count(0)
    return mask,dict(counts)


def stage(file,data):
    if file.exists():
        require(file.read_bytes()==data,'Changed staged data '+file.name)
    else:
        with file.open('xb') as f:
            f.write(data)


def verify(out,mask,source,sky):
    dst=(out/'vertices.bin').read_bytes()
    total=len(mask)
    require(len(dst)==len(source)==4*total,'Incorrect light addresses')
    head,solar,tail=unroll(out/'sun.bin',total)
    require(sky[0]==head and sky[2]==tail,'Changed weather')
    # Test the bytes on BOTH sides of every interval in the new field.
    start=0
    for i,v in enumerate(mask):
        if v:
            if start<i:
                require(dst[4*start:4*i]==source[4*start:4*i] and
                        solar[start:i]==sky[1][start:i],'Change outside selection')
            start=i+1
    require(dst[4*start:]==source[4*start:] and solar[start:]==sky[1][start:],'Tail differs')
    with (out/'residual.csv').open() as f:
        residual=list(csv.DictReader(f))
    require(len(residual)>=3 and float(residual[-1]['rms_codes'])<.02 and
            float(residual[-1]['max_codes'])<.5,'Iteration limit reached without convergence')
    return {name:digest(out/name) for name in [*lamps,'residual.csv']}


def run(old,new,out,jobs,check):
    require(out!=repo and repo not in out.parents and out not in (old.parent,new.parent),
            'Use a separate work folder')
    out.mkdir(exist_ok=True)
    with exclusive(out/'.lock') as lock:
        require(digest(old)==before,'Expected b27630b scene (--revised)')
        scene=describe(new,0)
        require(scene['sha256']==after,'Wrong current scene')
        weights,counts=selection(old,new)
        info=dict(source=edition,prior=before,lamps=lamps,scene=scene,counts=counts,base=identity(),
                  mask=sha256(weights).hexdigest(),
                  files={f:digest(here/f) for f in ['rehang.cpp','resume.cpp','retake.cpp','light.cpp',
                         'balance.h','seams.h','sky.h','alps.bin','filter.h','polymer.h','revisit.h']})
        record=out/'plan.json'
        if record.exists():
            require(json.loads(record.read_text())==info,'Checkpoint fingerprint differs')
        else:
            require(not check and not any(p.name!='.lock' for p in out.iterdir()),'Destination in use')
            save_record(record,info)
        print(counts,flush=True)
        for name,key in lamps.items():
            data=subprocess.check_output(['git','show',edition+':03/light/'+name],cwd=repo)
            require(sha256(data).hexdigest()==key,'Invalid prior light field')
            stage(out/('original.bin' if name=='vertices.bin' else 'prior-sun.bin'),data)
        source=(out/'original.bin').read_bytes()
        sky=unroll(out/'prior-sun.bin',len(weights))
        stage(out/'sky.raw',sky[1])
        stage(out/'weights.raw',weights)
        if not check and not (out/'verified.json').exists():
            build('rehang.cpp',out/'solver',jobs)
            subprocess.run([str(out/'solver'),str(new),str(out),fingerprint(info)],
                           cwd=repo,check=True,pass_fds=(lock,))
        sums=verify(out,weights,source,sky)
        meta={'job':fingerprint(info),'counts':counts,'sha256':sums}
        if check or (out/'verified.json').exists():
            require(meta==json.loads((out/'verified.json').read_text()),'Output changed')
        else:
            save_record(out/'verified.json',meta)
        print(meta)


if __name__=='__main__':
    cli=ArgumentParser(description=__doc__)
    for k in ['old','new','out']:
        cli.add_argument(k,type=Path)
    cli.add_argument('--jobs',type=int,choices=[1,2],default=1)
    cli.add_argument('--check',action='store_true')
    args=cli.parse_args()
    run(args.old.resolve(),args.new.resolve(),args.out.resolve(),args.jobs,args.check)
