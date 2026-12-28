"""Small independent check of the two completed 512-R receiver images."""
import argparse
import csv
from pathlib import Path
import math
import subprocess

def require(test, message):
    if not test:
        raise ValueError(message)


def summary(report):
    with report.open() as f:
        rows=list(csv.DictReader(f))
    planes='coaster spunFoot deskCorner cordBend sill slide pedestal pigeonEast pigeonWest letterShelf letterLo letterHi tags bookcase1 bookcase2 bookcase3'.split()
    charts='chassis keytop well touchpad envelope flap'.split()
    expected={k:'6' for k in planes}
    expected.update({k:'5' for k in charts})
    require(len(rows)==22 and {r['patch']:r['level'] for r in rows}==expected,'incomplete patch set')
    for r in rows:
        for k,x in r.items():
            if k in ('n','level','patch'):
                continue
            require(math.isfinite(float(x)) and ('_bias_' in k or float(x)>=0),'invalid value '+k)
        for prefix in ('s22','s512','final'):
            require(float(r[prefix+'_peak_codes'])>=float(r[prefix+'_p95_codes']),'invalid percentile')
    for level,names in [('6',16),('5',6),('all',22)]:
        samples=[r for r in rows if level in (r['level'],'all')]
        require(len(samples)==names,'missing chart')
        n=sum(int(row['n']) for row in samples)
        require(all(0<int(r['n'])<=121 for r in samples),'missing grid')
        def rms(field):
            x=math.sqrt(sum(float(r[field])**2*int(r['n']) for r in samples)/n)
            require(math.isfinite(x),'invalid RMS')
            return round(x,6)
        print(level,n,'reference A/B',rms('reference_ab_rms_codes'))
        for m in ['s22','s512','final']:
            print(m,'linear',rms(m+'_rms_linear'),'codes',rms(m+'_rms_codes'),'aux',rms(m+'_aux_rms_codes'))
        print('Highest RMS by field',sorted([(float(r['final_rms_codes']),r['patch']) for r in samples],reverse=True)[:3])


if __name__=='__main__':
    cli=argparse.ArgumentParser(description=__doc__)
    cli.add_argument('base',type=Path,help='input directory or CSV file with --summary')
    cli.add_argument('restored',type=Path,nargs='?')
    cli.add_argument('out',type=Path,nargs='?')
    cli.add_argument('--summary',action='store_true',help='recompute a summary from the published CSV only')
    cli.add_argument('--jobs',type=int,choices=(1,2),default=1)
    args=cli.parse_args()
    if args.summary:
        if args.restored or args.out:cli.error('expected one CSV file')
        summary(args.base)
        raise SystemExit(0)
    if not args.restored or not args.out:cli.error('expected base, restored, out')
    from pack_recovery import build,check_input,inputs,repo
    base=args.base.resolve()
    restored=args.restored.resolve()
    dest=args.out.resolve()
    require(dest!=repo and repo not in dest.parents and dest not in (base,base/'hi',restored),'output folder')
    check_input(base)
    files=inputs(base,restored)
    dest.mkdir()
    build('receiver-test.cpp',dest/'receiver-test',args.jobs)
    tmp=dest/'report.partial'
    subprocess.run([dest/'receiver-test',base/'scene.dat',base/'hi/vertices.bin',restored,tmp],check=True,cwd=repo)
    require(files==inputs(base,restored),'modified light source')
    summary(tmp)
    tmp.rename(dest/'heldout.csv')
