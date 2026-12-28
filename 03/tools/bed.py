"""Solve potting-soil irradiance, then test it at new visible locations.

The packed map only carries incoming diffuse RGB. It is not an albedo,
a photograph of soil, or a replacement for the three-dimensional grains.
"""
from collections import defaultdict
import argparse
import csv
import json
import math
from pathlib import Path
import re
import subprocess

from PIL import Image
from graft import build, require, exclusive, fingerprint, digest, repo, save_record, here
from reconstruction import input_record, proof as reconstruction_proof


def study_record(scene, local, study):
    record = input_record(scene, local)
    verified = reconstruction_proof(record, study)
    require(verified == json.loads((study/'result.json').read_text()), 'Vertex trial changed')
    return verified


def job_record(study):
    return {
        'trial':study,
        'files':{name:digest(here/name) for name in ['bed.cpp','bed.py','resume.cpp','limited.py']},
        'dimensions':[512,1024], 'samples':512, 'validation':[2048,2048]
    }


def inputs(verified, study):
    data = (study/'candidate.bin').read_bytes()
    pos, found, rows = 0, [], []
    result = {}
    for a, b, name in verified['input']['ranges']:
        n = (b-a)*3
        if name.endswith('-soil'):
            rows.append(f'{a} {b}\n')
            result[f'grit{len(found)}.bin'] = data[pos:pos+n]
            found.append(name)
        pos += n
    require(found == ['pothos-soil','pilea-soil'] and pos == len(data), 'Unexpected vertex selection')
    return {**result, 'ranges.txt':''.join(rows).encode()}


def scores(path, target):
    fields = ('base','point','half','full','a','b')
    bins = defaultdict(list)
    seen = set()
    with path.open() as stream:
        for row in csv.DictReader(stream):
            view, part, pot = [row[k] for k in ('view','part','pot')]
            key = view, int(row['pixel'])
            require(key not in seen and 0 <= key[1] < 640, 'Invalid ray')
            seen.add(key)
            require(part in ('soil','grit') and pot in ('pothos','pilea'), 'Invalid receiver')
            for c in 'rgb':
                values = [float(row[k+'_'+c]) for k in fields]
                require(all(math.isfinite(x) and x >= 0 for x in values), 'Invalid irradiance')
                if part == 'grit':
                    require(values[0] == values[2] == values[3], 'Grit must not sample soil')
                for scope in ('all',pot,view):
                    bins[part,scope].append(values)
    require(len({x[0] for x in seen}) == 6, 'Missing camera')
    def rms(series):
        return math.sqrt(sum(v*v for v in series)/len(series))
    def code(x):
        return 127.5*math.sqrt(x)
    total = {}
    with target.open('w') as stream:
        write = csv.writer(stream, lineterminator='\n').writerow
        write(['part','camera_or_pot','points','prediction','rms_linear','rms_codes','p95_codes',
               'ref_ab_rms_codes'])
        for (part,scope), seq in sorted(bins.items()):
            ab = rms([code(r[-1])-code(r[-2]) for r in seq])
            for k, name in enumerate(fields[:4 if part == 'soil' else 2]):
                pairs = [(r[k], (r[-1]+r[-2])*.5) for r in seq]
                linear = rms([x-y for x,y in pairs])
                diff = sorted(abs(code(x)-code(y)) for x,y in pairs)
                result = [round(x,7) for x in (linear,rms(diff),diff[math.ceil(.95*len(diff))-1],ab)]
                write([part,scope,len(seq)//3,name,*result])
                if scope == 'all':
                    total[part+'_'+name] = dict(zip(['points','linear','rms','p95','ab'],
                                                   [len(seq)//3,*result]))
    require(len(total) == 6, 'Missing aggregate')
    return total


def proof(job, out):
    trace = (out/'trace.log').read_text().splitlines()
    found = [re.fullmatch(r'Integrated (\d+) texel centres in 2 patches', s) for s in trace]
    valid = [int(m.group(1)) for m in found if m]
    require(len(valid) == 1 and 380000 < valid[0] < 390000 and trace[-1].startswith('Audited '),
            'Incomplete soil solve')
    pixels = (out/'bed.rgb').read_bytes()
    with Image.open(out/'bed.webp') as im:
        require(im.mode == 'RGB' and list(im.size) == job['dimensions'] and
                im.format == 'WEBP' and im.tobytes() == pixels, 'Pixel verification failed')
    names = ['bed.rgb','bed.webp','validation.csv','scores.csv','grit0.bin','grit1.bin','ranges.txt']
    return {'id':fingerprint(job), 'centres':valid[0], 'sha256':{n:digest(out/n) for n in names}}


def verified(trial, out):
    job = job_record(trial)
    require(job == json.loads((out/'job.json').read_text()), 'Soil job changed')
    result = proof(job, out)
    require(result == json.loads((out/'verified.json').read_text()), 'Soil result changed')
    return result


def solve(scene, local, study, out, jobs):
    for folder in (repo, local, study):
        require(out != folder and folder not in out.parents, 'Use a separate work folder')
    trial = study_record(scene, local, study)
    job = job_record(trial)
    out.mkdir(exist_ok=True)
    with exclusive(out/'.lock') as lock:
        info = out/'job.json'
        if info.exists():
            require(job == json.loads(info.read_text()), 'Different job at target')
        else:
            require(not any(p.name != '.lock' for p in out.iterdir()), 'Nonempty target')
            save_record(info,job)
        for name, data in inputs(trial,study).items():
            p = out/name
            if not p.exists():
                p.write_bytes(data)
            require(p.read_bytes() == data, 'Corrupt input '+name)
        if not (out/'verified.json').exists():
            if (out/'PAUSE').exists():
                raise SystemExit('PAUSE is set')
            build('bed.cpp',out/'solver',jobs)
            with (out/'trace.log').open('w') as log:
                status = subprocess.call([out/'solver',scene,local/'vertices.bin',out,fingerprint(job)],
                                         cwd=repo, pass_fds=(lock,), stderr=log)
            if status:
                raise SystemExit(status)
            pixels = (out/'bed.rgb').read_bytes()
            im = Image.frombytes('RGB',tuple(job['dimensions']),pixels)
            im.save(out/'bed.webp',lossless=True,method=6)
            print(json.dumps(scores(out/'validation.csv',out/'scores.csv'),indent=2))
            require(job == job_record(study_record(scene, local, study)), 'Input changed')
            save_record(out/'verified.json',proof(job,out))
        print(json.dumps(verified(trial, out),indent=2))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    for key in ('scene','local','study','out'):
        parser.add_argument(key, type=Path)
    parser.add_argument('--jobs', type=int, choices=(1,2), default=1)
    args = parser.parse_args()
    solve(args.scene.resolve(),args.local.resolve(),args.study.resolve(),args.out.resolve(),args.jobs)
