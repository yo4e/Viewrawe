"""Resume only 512-A's missing receivers from verified, quantized vertex light.

The original frozen directory remains read-only. Computed strips are bound
to both source and input hashes. Change the cap between runs if necessary.
Creating PAUSE inside the new work area stops after the current batch.
"""
import argparse
from contextlib import contextmanager
import hashlib
import json
import platform
from pathlib import Path
import shutil
import subprocess
import time

from check_bake import inspect, pin, repo
from limited import build, here
from scene_id import describe

def digest(path):
    h=hashlib.sha256()
    with path.open('rb') as f:
        for buf in iter(lambda:f.read(131072),b''):
            h.update(buf)
    return h.hexdigest()


def identity():
    compiler=subprocess.check_output([pin['toolchain']['compiler'][0],'--version'],text=True)
    return dict(architecture=platform.machine(),system=platform.system(),
                compiler=compiler.splitlines()[0],source=pin['id'],scene=pin['scene']['sha256'],
                order=pin['scene']['ordered_geometry_sha256'],
                vertices=pin['completed_vertices']['vertices.bin']['sha256'],
                sun=pin['completed_vertices']['sun.bin']['sha256'],
                files={f:digest(here/f) for f in ['resume.cpp','limited.py','bake-512.json']},
                field='quantized RGBA8 + display emission',base=512,revisit=1536,
                rows_per_strip=8,redo=2048)


def fingerprint(data):
    return hashlib.sha256(json.dumps(data, sort_keys=True).encode()).hexdigest()


def check_input(root):
    scene=describe(root/'scene.dat', 48)
    if scene != pin['scene']:
        raise SystemExit('Wrong scene or geometry order')
    inspect(root,root/'hi',False)


def save_record(path,data):
    tmp=path.with_suffix('.partial')
    tmp.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
    tmp.replace(path)


@contextmanager
def exclusive(path):
    # flock releases automatically even if the wrapper is interrupted.
    import fcntl
    with path.open('a') as guard:
        try:
            fcntl.flock(guard,fcntl.LOCK_EX|fcntl.LOCK_NB)
        except BlockingIOError as e:
            raise SystemExit('A job already owns this destination') from e
        yield guard.fileno()


def run(root,out,jobs,which):
    if out==root or out==root/'hi' or out==repo or repo in out.parents:
        raise SystemExit('Use a new work directory outside the site')
    out.mkdir(exist_ok=True,parents=True)
    with exclusive(out/'.lock') as lock:
        data=identity()
        job=fingerprint(data)
        path=out/'recovery.json'
        if path.exists():
            if json.loads(path.read_text())!=data:
                raise SystemExit('Input or code changed since these strips were started')
        elif any(p.name!='.lock' for p in out.iterdir()):
            raise SystemExit('Expected an empty destination')
        else:
            save_record(path,data)
        if (out/'PAUSE').exists():
            raise SystemExit('PAUSE is set')
        check_input(root)
        if shutil.disk_usage(out).free<1024*1024**2:
            raise SystemExit('Insufficient workspace for checkpoints')
        binary=out/'resume'
        build('resume.cpp',binary,jobs)
        for item in pin['receivers']:
            name=Path(item['raw']).stem
            if item['complete_in_log'] or which not in ('both',name):
                continue
            raw=out/item['raw']
            done=out/(name+'.json')
            if done.is_file():
                old=json.loads(done.read_text())
                if old['job']!=job or old['sha256']!=digest(raw):
                    raise SystemExit('Completed file has changed')
                print(name,'verified and reused')
                continue
            start=time.monotonic()
            log=out/(name+'.log')
            with log.open('a',buffering=1) as f:
                print('job',job,'workers',jobs,'UTC',time.strftime('%FT%TZ',time.gmtime()),file=f)
                code=subprocess.call([str(binary),str(root/'scene.dat'),str(root/'hi/vertices.bin'),
                                     str(out),job,name],cwd=repo,stderr=f,pass_fds=(lock,))
            if code:
                raise SystemExit(code)
            w,h=item['size']
            if raw.stat().st_size!=4*w*h or not log.read_text().splitlines()[-1].startswith(name+' finished '):
                raise SystemExit('Inconsistent output '+name)
            save_record(done,dict(job=job,bytes=raw.stat().st_size,sha256=digest(raw),workers=jobs,
                                   final_invocation_s=round(time.monotonic()-start,3)))
            print(name,'verified',digest(raw),flush=True)
        check_input(root)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source',type=Path,help='read-only source containing scene.dat, seven raw maps and hi/')
    cli.add_argument('out',type=Path)
    cli.add_argument('--jobs',type=int,choices=[1,2],default=1)
    cli.add_argument('--receiver',choices=['both','cabinet','deck'],default='both')
    args=cli.parse_args()
    run(args.source.resolve(),args.out.resolve(),args.jobs,args.receiver)
