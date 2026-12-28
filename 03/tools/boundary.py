"""How much does the revised scene affect nearby *unchanged* receivers?"""
import argparse
from collections import defaultdict
import csv
import math
from pathlib import Path
import subprocess
from cover import build, check_input, digest, here, repo, require, save_record, vertex_job


def delta(row,series):
    def code(channel,x):
        require(math.isfinite(x),'Invalid radiance')
        return 127.5*(1+x if channel=='a' else math.sqrt(max(0,x)))
    return [code(k,sum(float(row[j+k]) for j in series)/len(series)) for k in 'rgba']


def score(a,b,path):
    trial=defaultdict(list)
    with a.open() as before,b.open() as after:
        old,new=list(csv.DictReader(before)),list(csv.DictReader(after))
    require(len(old)==len(new)==6040,'Missing points')
    for u,v in zip(old,new):
        require(all(u[key]==v[key] for key in ('patch','point','x','y')),'Different rays')
        if '0' in (u['valid'],v['valid']):
            continue
        X,Y=[delta(q,'ab') for q in (u,v)]
        A,B=[delta(v,s) for s in ('a','b')]
        diff=[abs(x-y) for x,y in zip(X,Y)]
        trial[u['patch']].append((diff,[abs(x-y) for x,y in zip(A,B)],u))
    require(set(trial)=={'desk','sill','shelf','cover'},'Missing areas')
    def rms(a):
        return round(math.sqrt(sum(v*v for v in a)/len(a)),6)
    with path.open('x') as f:
        out=csv.writer(f,lineterminator='\n')
        out.writerow(['patch','n','paired_rgb_rms','paired_rgb_p95','paired_rgb_max',
                      'paired_alpha_rms','paired_alpha_max','within_new_rgb_rms','peak_x','peak_y'])
        for name,seq in trial.items():
            require(len(seq)>400,'Insufficient exterior points')
            rgb=sorted(z for x,_,_ in seq for z in x[:3])
            alpha=[x[3] for x,_,_ in seq]
            reference=[z for _,j,_ in seq for z in j[:3]]
            top=max(seq,key=lambda t:max(t[0][:3]))[2]
            row=[name,len(seq),rms(rgb),round(rgb[math.ceil(.95*len(rgb))-1],6),round(rgb[-1],6),
                 rms(alpha),round(max(alpha),6),rms(reference),top['x'],top['y']]
            print(row)
            out.writerow(row)


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    for name in ('base','scene','local','out'):
        cli.add_argument(name,type=Path)
    cli.add_argument('--jobs',type=int,choices=(1,2),default=1)
    args=cli.parse_args()
    base,scene,local,out=[getattr(args,k).resolve() for k in ('base','scene','local','out')]
    require(out!=repo and repo not in out.parents and base/'hi' not in out.parents
            and local not in out.parents,'separate output required')
    check_input(base)
    vertex=vertex_job(scene,local)
    out.mkdir()
    build('boundary.cpp',out/'sample',args.jobs)
    for geometry,light,key in [(base/'scene.dat',base/'hi','before'),(scene,local,'after')]:
        subprocess.run([out/'sample',geometry,light/'vertices.bin',out/(key+'.csv')],check=True,cwd=repo)
    require(vertex==vertex_job(scene,local),'Input changed')
    score(out/'before.csv',out/'after.csv',out/'boundary.csv')
    save_record(out/'run.json',{'source':digest(here/'boundary.cpp'),'scene':vertex['scene'],
                'base':vertex['vertices']['job'],'sha256':digest(out/'boundary.csv')})
