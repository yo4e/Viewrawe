"""Build one serial or two-worker 03 job without altering the 512-A sources.

Use from the repository root. The compiler reads a generated source stream.
Only worker limits change. Make the exact substitution count a precondition.
"""
import argparse
from pathlib import Path
import subprocess
from check_bake import pin, repo
from hashlib import sha256

here = Path(__file__).resolve().parent


def program(name, jobs):
    assert jobs in (1, 2)
    data = (here/name).read_bytes()
    ref = pin['sources'].get('03/tools/'+name)
    if ref and sha256(data).hexdigest() != ref['sha256']:
        raise ValueError(name+' is not the frozen revision')
    code = data.decode()
    if name == 'light.cpp':
        key = 'min(4u,max(1u,thread::hardware_concurrency()))'
        assert code.count(key) == 1
        code = code.replace(key, key.replace('4u', str(jobs)+'u'))
    if name == 'distance.cpp':
        for key in ('array<thread,4>', 'i=0;i<4;', 'n<97;n+=4'):
            assert code.count(key) == 1
            code = code.replace(key, key.replace('4', str(jobs)))
    for included in ['resume.cpp','retake.cpp','light.cpp']:
        key = '#include "'+included+'"'
        if key in code:
            assert code.count(key) == 1
            code = code.replace(key, program(included, jobs)+'\n')
    return code


def build(name, target, jobs):
    if Path(name).name != name or not name.endswith('.cpp'):
        raise ValueError('Specify the .cpp filename in 03/tools')
    code = f'#define VW_WORKERS {jobs}\n'+program(name, jobs)
    if (name != 'distance.cpp' and
        f'min({jobs}u,max(1u,thread::hardware_concurrency()))' not in code):
        raise ValueError('Missing worker cap')
    command = pin['toolchain']['compiler'] + ['-iquote', '03/tools', '-x', 'c++', '-', '-o', str(target.resolve())]
    subprocess.run(command, input=code, text=True, check=True, cwd=repo)
    print('Built', name, 'workers', jobs, 'source stream', sha256(code.encode()).hexdigest(), flush=True)


if __name__ == '__main__':
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('source')
    cli.add_argument('output', type=Path)
    cli.add_argument('--jobs', type=int, choices=[1, 2], default=1)
    args = cli.parse_args()
    build(args.source, args.output, args.jobs)
