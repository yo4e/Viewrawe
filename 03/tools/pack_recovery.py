"""Assemble seven frozen receivers and two checkpointed receivers.

Run from the repository root. The scratch target must be new. It will
contain 13 verified CPU outputs in light/ and their provenance in cpu.json.
No files are installed in the website. Never read the stale cabinet/deck
files from the old work tree. --revised takes an export, the verified
local vertex directory, and the new level 4 cover solve in that order.
"""
from pathlib import Path
import argparse
import json
import re
import shutil
import subprocess
import sys
from PIL import Image

from recover import build, check_input, digest, fingerprint, identity, pin, repo, save_record


def require(test, what):
    if not test:
        raise ValueError(what)


def inputs(src, recovery):
    expected=identity()
    observed=json.loads((recovery/'recovery.json').read_text())
    require(expected==observed,'Recovery input or solver has changed')
    result={}
    for info in pin['receivers']:
        name=info['raw']
        key=Path(name).stem
        if info['complete_in_log']:
            path=src/name
            signature=info
            origin='512-A float'
        else:
            path=recovery/name
            signature=json.loads((recovery/(key+'.json')).read_text())
            require(signature['job']==fingerprint(expected),name+' job mismatch')
            origin='512-R restored'
            log=(recovery/(key+'.log')).read_text().splitlines()
            require(len(log)>=2 and log[-1].startswith(key+' finished '),name+' incomplete log')
            last=log[-2]
            w,h=info['size']
            matches=re.fullmatch(r'receiver (\d+): (\d+) / (\d+) points revisited at 1536',last)
            require(matches is not None,name+' missing sample log')
            level,changed,total=map(int,matches.groups())
            require(level==info['level'] and total==w*h and changed<=total,name+' sample log mismatch')
        w,h=info['size']
        require(path.stat().st_size==4*w*h==signature['bytes'],name+' size mismatch')
        require(digest(path)==signature['sha256'],name+' changed')
        result[key]=(path,(w,h),origin,signature['sha256'])
    return result


def check_pixels(image,source,size,mode):
    with Image.open(image) as im:
        require(im.size==size and im.mode==mode and im.format=='WEBP',str(image)+' header')
        if mode=='RGB':
            with Image.open(source) as raw:
                require(raw.size==size and raw.mode==mode and raw.format=='PPM','slot track size')
                require(im.tobytes()==raw.tobytes(),'slot round trip')
        else:
            require(im.getextrema()[3][0]>=128,'premultiplication risk '+image.name)
            require(im.tobytes()==source.read_bytes(),'pixel mismatch '+image.name)
    print('Verified every byte',image.name,size,flush=True)


def pack(src,r,out,jobs,revised=None):
    require(out!=repo and repo not in out.parents and out not in [src,src/'hi',r] and
            r not in out.parents and src/'hi' not in out.parents,'Use a new directory outside the inputs and website')
    check_input(src)
    frames=inputs(src,r)
    require(shutil.disk_usage(out.parent).free>512*1024**2,'Insufficient room')
    out.mkdir()
    target=out/'light'
    target.mkdir()
    record={'input':identity(),'job':fingerprint(identity()),'workers':jobs,'fields':{},'outputs':{}}
    scene,local,vertices=src/'scene.dat',src/'hi',{k:v['sha256'] for k,v in pin['completed_vertices'].items()}
    if revised:
        from cover import verified
        scene,local,shade=revised
        details,proof=verified(scene,local,shade)
        record['details']=details
        record['level4']=proof
        vertices={k:details['vertices']['sha256'][k] for k in vertices}
        frames['cover']=(shade/'cover.rgba',(512,672),'512 local cover',proof['sha256']['cover.rgba'])
    for name,sig in vertices.items():
        shutil.copyfile(local/name,target/name)
        require(digest(target/name)==sig,'vertex copy')
    for key,(path,dims,origin,sha) in frames.items():
        subprocess.run([sys.executable,'-B','03/tools/fields.py',path.parent,target,key],
                       cwd=repo,check=True)
        check_pixels(target/(key+'.webp'),path,dims,'RGBA')
        record['fields'][key]={'origin':origin,'raw_sha256':sha,'size':dims}
    def launch(name,*args):
        build(name+'.cpp',out/name,jobs)
        subprocess.run([out/name,*args],cwd=repo,check=True)
    launch('slots',scene,target/'vertices.bin',out/'slots.ppm','1536','check')
    with Image.open(out/'slots.ppm') as im:
        im.save(target/'slots.webp',lossless=True,method=6)
    check_pixels(target/'slots.webp',out/'slots.ppm',(512,37),'RGB')
    launch('envelope',scene,out/'envelope.rgba','2')
    launch('distance',out/'envelope.rgba',out/'volume.rgba')
    subprocess.run([sys.executable,'-B','03/tools/section.py',out/'volume.rgba',target/'envelope.webp'],
                   cwd=repo,check=True)
    check_pixels(target/'envelope.webp',out/'volume.rgba',(3072,2688),'RGBA')
    require(sorted(p.name for p in target.iterdir())==sorted(pin['outputs']),'CPU file set')
    check_input(src)
    if revised:
        require(verified(scene,local,shade)==(details,proof),'Local field changed while packing')
        require(frames['cover'][3]==digest(shade/'cover.rgba'),'Changed level 4')
        frames['cover']=inputs(src,r)['cover']
    require(frames==inputs(src,r),'Inputs changed while packing')
    for name in pin['outputs']:
        path=target/name
        record['outputs'][name]={'bytes':path.stat().st_size,'sha256':digest(path)}
    save_record(out/'cpu.json',record)
    print('CPU bundle verified',len(record['outputs']),'files. Reflection captures still required.')


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path)
    cli.add_argument('recovered',type=Path)
    cli.add_argument('destination',type=Path)
    cli.add_argument('--jobs',type=int,choices=(1,2),default=1)
    cli.add_argument('--revised',type=Path,nargs=3,metavar=('SCENE','LOCAL','COVER'))
    args=cli.parse_args()
    pack(args.source.resolve(),args.recovered.resolve(),args.destination.resolve(),args.jobs,
         tuple(p.resolve() for p in args.revised) if args.revised else None)
