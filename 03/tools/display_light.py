"""Verify the CPU archive and build the per-surface display lighting.

All solver output stays read-only. By default this prints an installation
plan. --install updates generated files in 03/light from a known preview.
--check verifies a completed installation without writing anything.
"""
import argparse
import csv
from hashlib import sha256
import json
from pathlib import Path
import shutil
import subprocess
import tempfile

import bed
import cover
from edition import preview
from graft import digest, fingerprint, identity, pin, repo, require, save_record


def numbers(path):
    with path.open() as f:
        return list(csv.DictReader(f))


def selection(recon, pots):
    # Test the estimated benefit in both linear units and the bake's
    # perceptual code space. In the ground trial compare to the 2x
    # downsample too, to check that the extra samples buy us something.
    tests = {r['group']:r for r in recon if r['scope']=='family'}
    result = {}
    for family in ('glasses','rib','loam'):
        r = tests[family]
        require(int(r['points']) > 300, 'Short sample '+family)
        result[family] = all(float(r['point_'+k]) < float(r['smooth_'+k])
                             for k in ['rms_codes','rms_linear','p95'])
    for name in ['pothos','pilea']:
        soil = {r['prediction']:r for r in pots if r['camera_or_pot']==name and r['part']=='soil'}
        grit = {r['prediction']:r for r in pots if r['camera_or_pot']==name and r['part']=='grit'}
        fields = ['rms_codes','rms_linear','p95_codes']
        require(int(soil['base']['points']) >= 200, 'Short sample of ground in '+name)
        require(all(float(soil['full'][k]) < float(soil[other][k])
                    for other in ('base','point','half') for k in ('rms_linear','rms_codes')),
                'Do not install unproven soil resolution for '+name)
        result[name+'-grit'] = (int(grit['base']['points']) >= 80 and
                               all(float(grit['point'][k]) < float(grit['base'][k]) for k in fields))
    return result


def apply(source, candidate, ranges, chosen):
    """Replace only the selected display RGB. Disallow overlap, bad
    strides and stale candidate offsets even for unselected ranges."""
    require(len(source)%4==0 and len(candidate)%3==0, 'Broken strides')
    dest = bytearray(source)
    last, pos, counts = 0, 0, {}
    for start,end,name in ranges:
        require(last <= start < end <= len(source)//4 and name not in counts, 'Range violation')
        last = end
        skip = 0
        if name.startswith('glasses-'):
            key = 'glasses'
        elif name in ('pothos-soil','pilea-soil'):
            # This material combines the bed and a second, disjoint
            # group with a separate UV type on every particle.
            key, skip = name.split('-')[0]+'-grit', 3250
        elif name in ('pothos-loam','pilea-loam','pilea-rib'):
            key = name.split('-')[1]
        else:
            raise ValueError('Unknown receiver '+name)
        size = end-start
        require(size > skip and pos+size <= len(candidate)//3, 'Candidate length')
        active = chosen[key]
        a = start+skip if active else end
        if active:
            for c in range(3):
                dest[4*a+c:4*end:4] = candidate[3*(pos+skip)+c:3*(pos+size):3]
        pos += size
        count = sum(source[4*i:4*i+3]!=dest[4*i:4*i+3] for i in range(a,end))
        counts[name] = {'region':size, 'selected':end-a, 'changed':count}
    require(pos*3==len(candidate), 'Trailing candidate data')
    require(dest[3::4]==source[3::4] and len(dest)==len(source), 'Changed emitter visibility')
    return bytes(dest),counts


def preflight(folder, outputs):
    # Do not clobber work left by another edit. A partially installed
    # set can be resumed file-by-file using the expected new digests.
    previous = subprocess.check_output(['git','ls-tree',preview,'--','03/light/'],
                                        cwd=repo,text=True)
    known = {}
    for line in previous.splitlines():
        info,path = line.split('\t')
        known[Path(path).name] = info.split()[-1]
    for name,row in outputs.items():
        p = folder/name
        if p.is_file() and digest(p)==row['sha256']:
            continue
        if name not in known:
            require(not p.exists() and not p.is_symlink(), 'Unexpected local file '+name)
        else:
            require(p.is_file() and not p.is_symlink(), 'Missing preview file '+name)
            observed = subprocess.check_output(['git','hash-object','--',str(p)],cwd=repo,text=True).strip()
            require(observed==known[name], 'Unknown local version of '+name)


def assemble(scene, local, shade, trial, planter, packed, install=False, check=False):
    archive = json.loads((packed/'cpu.json').read_text())
    ident = identity()
    require(archive['input']==ident and archive['job']==fingerprint(ident), 'Wrong archive')
    details, proof = cover.verified(scene,local,shade)
    require(details==archive['details'] and proof==archive['level4'], 'Archived scene changed')
    expected = archive['outputs']
    require(set(expected)==set(pin['outputs']) and len(expected)==13, 'Incomplete CPU output')
    sources = {k:packed/'light'/k for k in expected}
    for name,p in sources.items():
        require({'bytes':p.stat().st_size,'sha256':digest(p)}==expected[name], 'Archive changed '+name)
    for k in ['vertices.bin','sun.bin']:
        require(expected[k]['sha256']==details['vertices']['sha256'][k], 'Old vertex file '+k)
    study = bed.study_record(scene,local,trial)
    proof_bed = bed.verified(study,planter)
    chosen = selection(numbers(trial/'scores.csv'),numbers(planter/'scores.csv'))
    rgb,counts = apply(sources['vertices.bin'].read_bytes(),(trial/'candidate.bin').read_bytes(),
                       study['input']['ranges'],chosen)
    require(sum(x['changed'] for x in counts.values())>0, 'No RGB candidate installed')
    sources['bed.webp'] = planter/'bed.webp'
    outputs = {
        **expected,
        'bed.webp':{'bytes':sources['bed.webp'].stat().st_size,'sha256':proof_bed['sha256']['bed.webp']},
        'vertices.bin':{'bytes':len(rgb),'sha256':sha256(rgb).hexdigest()}
    }
    report = {'scene':details['scene'], 'job':archive['job'], 'local':details['vertices']['job'],
              'cover':proof, 'trial':study['id'], 'bed':proof_bed, 'chosen':chosen, 'ranges':counts,
              'archive':expected['vertices.bin'], 'outputs':outputs}
    folder = repo/'03/light'
    if install:
        preflight(folder,outputs)
        for name,p in sources.items():
            target = folder/name
            if target.exists() and digest(target)==outputs[name]['sha256']:
                continue
            with tempfile.TemporaryDirectory(dir=folder) as tmp:
                scratch = Path(tmp)/name
                if name=='vertices.bin':
                    scratch.write_bytes(rgb)
                else:
                    shutil.copyfile(p,scratch)
                require(digest(scratch)==outputs[name]['sha256'], 'Staging mismatch '+name)
                scratch.replace(target)
    if check or install:
        for name,row in outputs.items():
            require(digest(folder/name)==row['sha256'], 'Installed lighting mismatch '+name)
    return report


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    keys = ('scene','local','shade','trial','planter','packed')
    for key in keys:
        cli.add_argument(key,type=Path)
    modes = cli.add_mutually_exclusive_group()
    modes.add_argument('--install',action='store_true')
    modes.add_argument('--check',action='store_true')
    cli.add_argument('--report',type=Path)
    args = cli.parse_args()
    record = assemble(*(getattr(args,k).resolve() for k in keys), install=args.install, check=args.check)
    if args.report:
        if args.report.exists():
            require(json.loads(args.report.read_text())==record,'Different report already on disk')
        else:
            save_record(args.report,record)
    print(json.dumps(record,indent=2))
