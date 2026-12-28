"""Relight two revised planters and optionally the glasses against a fixed 512-A boundary.

Run from the repository root. This does not overwrite or regenerate the
nine receiver images. Plan by exact per-group identities rather than by
dimensions, vertex counts, or similarity of bounding boxes.
"""
import argparse
from collections import Counter
from dataclasses import dataclass
from hashlib import sha256
import json
import math
from pathlib import Path
import struct
import subprocess

from recover import build, check_input, digest, exclusive, fingerprint, here, identity, pin, repo, save_record
from scene_id import describe

roots=json.loads((here/'roots.json').read_text())


def require(test,message):
    if not test:
        raise ValueError(message)


def read(file,n):
    data=file.read(n)
    require(len(data)==n,'truncated scene')
    return data


@dataclass(frozen=True)
class Part:
    base:int
    position:int
    n:int
    triangles:int
    tag:int
    signature:str


def parts(path,only=None):
    """Hash the full binary record, including the exact material reflectance.

    'only' is a quick, sparse read for testing a proposed list against an
    existing export. Never pass this subset to the actual light transfer.
    """
    groups=[]
    with path.open('rb') as f:
        base=0
        for _ in range(struct.unpack('<I',read(f,4))[0]):
            header=read(f,24)
            n,t,tag=struct.unpack('<III',header[:12])
            offset=f.tell()
            left=24*n+12*t
            if only is not None and (n,t) not in only:
                f.seek(left,1)
                base+=n
                continue
            h=sha256(header)
            while left:
                block=read(f,min(left,131072))
                h.update(block)
                left-=len(block)
            groups.append(Part(base,offset,n,t,tag,h.hexdigest()))
            base+=n
        charts=f.read()
    return groups,sha256(charts).hexdigest()


def label(a):
    return (a['object'] if 'object' in a else a['pot'])+'-'+a['material']


def regions(revised):
    if not revised:
        return roots
    frames=json.loads((here/'fold_groups.json').read_text())
    # Verify the unchanged metal and pad groups on both sides too. They
    # can be shadowed by the new arms, so recompute their vertex fields.
    return {k:roots[k]+frames[k]+frames['relit'] for k in ('removed','inserted')}


def match(groups,records):
    keys={}
    for expected in records:
        found=[i for i,g in enumerate(groups) if g.signature==expected['sha256']]
        require(len(found)==1,'not a unique group: '+label(expected))
        k,=found
        g=groups[k]
        require((g.n,g.triangles,g.tag)==(expected['n'],expected['triangles'],6),'group shape')
        require(k not in keys,'duplicate entry')
        keys[k]=label(expected)
    return keys


def plan(old,new,allowed=roots):
    before,tables=old
    after,new_tables=new
    require(tables==new_tables,'receiver charts changed')
    require(len(after)==len(before)+2,'expected two appended groups')
    removed=match(before,allowed['removed'])
    inserted=match(after,allowed['inserted'])
    result=[]
    for j,g in enumerate(after):
        name=inserted.get(j,'fixed')
        if j<len(before):
            prev=before[j]
            if name=='fixed':
                require(j not in removed and prev.signature==g.signature,
                        'unexpected change at group '+str(j))
            else:
                require(removed.get(j)==name,'wrong replacement at group '+str(j))
        else:
            require(name in ('pilea-loam','pothos-loam'),'append must be one of the litter groups')
        result.append((g.n,before[j].base if name=='fixed' else -1,name))
    return result


def unroll(path,expected):
    b=path.read_bytes()
    n,=struct.unpack('<I',b[:4])
    require(n==expected,'sun count')
    header=b[4:36]
    samples=bytearray(n)
    q=0
    k=36
    while q<n:
        zeros,count=struct.unpack_from('<HH',b,k)
        require(0<zeros+count<=n-q,'bad sun RLE')
        k+=4
        q+=zeros
        require(k+count<=len(b),'sun truncated')
        samples[q:q+count]=b[k:k+count]
        k+=count
        q+=count
    require(len(b)-k==128*64*3,'sky table')
    return header,samples,b[k:]


def near_pot(position):
    x,y,z=[v*1000 for v in position]
    for X,Y,Z,scale in [(376,1155,-1809,1),(-1592,825.5,-117,1.294)]:
        if 87.99<(y-Y)/scale<119.01 and math.hypot(x-X,z-Z)/scale<54.01:
            return True
    return False


def verify(base,scene,after,rows,out):
    n=sum(p.n for p in after)
    h1,old_sun,t1=unroll(base/'hi/sun.bin',pin['scene']['vertices'])
    h2,new_sun,t2=unroll(out/'sun.bin',n)
    require(h1==h2 and t1==t2,'sky illumination changed')
    original=(base/'hi/vertices.bin').read_bytes()
    new=(out/'vertices.bin').read_bytes()
    mask=(out/'mask.bin').read_bytes()
    require(len(new)==n*4 and len(mask)==n,'invalid light field length')
    counts=Counter()
    with scene.open('rb') as f:
        for row,g in zip(rows,after):
            size,old,material=row
            a,b=g.base,g.base+g.n
            require(size==g.n,'different plan')
            if old<0:
                require(mask[a:b].count(255)==size,'new vertex not lit')
                counts[material]+=size
                continue
            if mask[a:b].count(0)==size:
                require(original[4*old:4*(old+size)]==new[4*a:4*b],'changed fixed irradiance')
                require(old_sun[old:old+size]==new_sun[a:b],'changed fixed sun')
                counts['unchanged']+=size
                continue
            require(g.tag==6,'lighting changed beyond the local regions')
            f.seek(g.position)
            p=read(f,12*size)
            for j in range(size):
                if mask[a+j]:
                    require(near_pot(struct.unpack_from('<fff',p,j*12)),'light escaped local volume')
                    counts['halo']+=1
                    continue
                require(original[4*(old+j):4*(old+j+1)]==new[4*(a+j):4*(a+j+1)] and
                        old_sun[old+j]==new_sun[a+j],'changed light beyond plant collar')
                counts['unchanged']+=1
    require(sum(counts.values())==n and counts['halo']>0 and counts['unchanged']>.9*n,'incomplete transfer')
    return dict(counts)


def run(base,scene,out,jobs,revised=False):
    require(out!=repo and repo not in out.parents and out not in [base,base/'hi']
            and base/'hi' not in out.parents,'use a new folder outside inputs and website')
    out.mkdir(exist_ok=True)
    with exclusive(out/'.lock') as lock:
        check_input(base)
        info=describe(scene,48)
        old=parts(base/'scene.dat')
        new=parts(scene)
        rows=plan(old,new,regions(revised))
        names=['roots.json','graft.py','graft.cpp']
        if revised:
            names.append('fold_groups.json')
        record={'base':identity(),'new_scene':info,'scheme':'fixed incident exterior',
                'revised_glasses':revised,
                'sources':{n:digest(here/n) for n in names},
                'groups':len(rows),'changed':[
                    dict(group=i,name=name,vertices=n,sha256=new[0][i].signature)
                    for i,(n,offset,name) in enumerate(rows) if offset<0]}
        job=fingerprint(record)
        manifest=out/'plan.json'
        if manifest.is_file():
            require(record==json.loads(manifest.read_text()),'local solve signature changed')
        else:
            require(not any(f.name!='.lock' for f in out.iterdir()),'not an empty work directory')
            save_record(manifest,record)
        if (out/'PAUSE').exists():
            raise SystemExit('PAUSE is set')
        if not (out/'verified.json').exists():
            (out/'plan.txt').write_text(''.join(f'{n} {offset} {name}\n' for n,offset,name in rows))
            offsets={name:old[0][i].base for i,name in match(old[0],roots['removed']).items()}
            (out/'tops.txt').write_text(f"{offsets['pothos-soil']} {offsets['pilea-soil']}\n")
            _,sun,_=unroll(base/'hi/sun.bin',pin['scene']['vertices'])
            (out/'source-sun.raw').write_bytes(sun)
            build('graft.cpp',out/'solver',jobs)
            status=subprocess.call([out/'solver',scene,base/'hi/vertices.bin',out,job],
                                   cwd=repo,pass_fds=(lock,))
            if status:
                raise SystemExit(status)
        require(digest(scene)==info['sha256'],'changed scene')
        counts=verify(base,scene,new[0],rows,out)
        checks={name:digest(out/name) for name in ['mask.bin','vertices.bin','sun.bin','residual.csv','audit.csv']}
        result={'job':job,'counts':counts,'sha256':checks}
        print(json.dumps(result,indent=2))
        if (out/'verified.json').exists():
            require(result==json.loads((out/'verified.json').read_text()),'verified files changed')
        else:
            save_record(out/'verified.json',result)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('scene',type=Path,help='export.mjs file generated with --roots or --revised')
    cli.add_argument('out',type=Path)
    cli.add_argument('--jobs',type=int,choices=[1,2],default=1)
    cli.add_argument('--revised',action='store_true',help='include the new folded arms and their local shadows')
    args=cli.parse_args()
    run(args.source.resolve(),args.scene.resolve(),args.out.resolve(),args.jobs,args.revised)
