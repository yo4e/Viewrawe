"""Compare the two existing vertex reconstructions on visible surfaces."""
from collections import defaultdict
import argparse
import csv
import json
import math
from pathlib import Path
import subprocess

from cover import vertex_job
from graft import build, digest, fingerprint, here, parts, repo, require, save_record


def input_record(scene, local):
    job = vertex_job(scene, local)
    plan = json.loads((local/'plan.json').read_text())
    groups = parts(scene)[0]
    ranges = []
    for row in plan['changed']:
        g = groups[row['group']]
        require(g.signature == row['sha256'] and g.n == row['vertices'], 'Vertex order')
        ranges.append([g.base, g.base+g.n, row['name']])
    require(len(ranges) == len({q[2] for q in ranges}) == 14, 'Regions')
    require(all(a[1] <= b[0] for a, b in zip(ranges, ranges[1:])), 'Overlapping groups')
    with (local/'residual.csv').open() as f:
        rows = list(csv.DictReader(f))
    last = int(rows[-1]['iteration'])
    require(last == len(rows) and 3 <= last <= 6, 'Invalid iteration count')
    return {'scene': job['scene']['sha256'], 'vertices': job['vertices']['job'], 'last': last,
            'sources': {name: digest(here/name) for name in ['reconstruction.cpp','reconstruction.py']},
            'mask': job['vertices']['sha256']['mask.bin'], 'ranges': ranges}


def score(path, target):
    # Each ray contributes three channels. Test both linear interpolation
    # (as in the player) and the square-root transfer used for the bake.
    bins = defaultdict(list)
    seen = set()
    with path.open() as stream:
        for row in csv.DictReader(stream):
            key = row['camera'], row['pixel']
            require(key not in seen, 'Duplicate ray')
            seen.add(key)
            g = row['group']
            family = 'glasses' if g.startswith('glasses-') else g.split('-')[1]
            values = []
            for ch in 'rgb':
                v = [float(row[k+'_'+ch]) for k in ('old','point','a','b')]
                require(all(math.isfinite(q) and q >= 0 for q in v), 'Invalid radiance')
                values.append(v)
            for key in [('family',family),('camera',row['camera']),('material',g)]:
                bins[key].extend(values)
    def rms(values):
        return math.sqrt(sum(v*v for v in values)/len(values))
    def code(x):
        return 127.5*math.sqrt(x)
    with target.open('w') as out:
        writer = csv.writer(out, lineterminator='\n')
        writer.writerow(['scope','group','points','ref_ab_rms_codes','smooth_rms_linear','smooth_rms_codes',
                         'smooth_p95','point_rms_linear','point_rms_codes','point_p95'])
        for (kind, name), values in sorted(bins.items()):
            measures = [rms([code(a)-code(b) for _, _, a, b in values])]
            for j in (0, 1):
                pairs = [(row[j], (row[2]+row[3])*.5) for row in values]
                linear = [x-y for x, y in pairs]
                codes = sorted(abs(code(x)-code(y)) for x, y in pairs)
                measures.extend([rms(linear),rms(codes),codes[math.ceil(.95*len(codes))-1]])
            data = [kind,name,len(values)//3]+[round(x,7) for x in measures]
            writer.writerow(data)
            if kind == 'family':
                print(*data)


def proof(record, out):
    total = sum(b-a for a,b,_ in record['ranges'])
    require((out/'candidate.bin').stat().st_size == total*3, 'Candidate size')
    return {'input': record, 'id': fingerprint(record),
            'sha256': {p: digest(out/p) for p in ('ranges.txt','samples.csv','candidate.bin','scores.csv')}}


def run(scene,local,out,jobs):
    require(out != repo and repo not in out.parents and out != local and local not in out.parents,
            'Use a new output folder outside the repository')
    record = input_record(scene,local)
    out.mkdir()
    (out/'ranges.txt').write_text(''.join(f'{a} {b} {name}\n' for a,b,name in record['ranges']))
    build('reconstruction.cpp', out/'probe', jobs)
    subprocess.run([out/'probe', scene, local, out, record['vertices'], str(record['last'])],
                   check=True, cwd=repo)
    score(out/'samples.csv', out/'scores.csv')
    require(record == input_record(scene,local), 'Input changed during trial')
    save_record(out/'result.json', proof(record,out))


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    for name in ('scene','local','out'):
        cli.add_argument(name, type=Path)
    cli.add_argument('--jobs', type=int, choices=(1,2), default=1)
    args = cli.parse_args()
    run(args.scene.resolve(),args.local.resolve(),args.out.resolve(),args.jobs)
