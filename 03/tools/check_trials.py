"""Recompute each moving-window FPS from the recorded submission times.

Read the anonymous files written by benchmark.mjs. No browser, graphics
hardware or network needed. Print one CSV row per pose and quality mode.
"""
import argparse
import csv
import json
import math
from pathlib import Path
from statistics import median
import sys


def require(test, message):
    if not test:
        raise ValueError(message)


def pixels(size):
    a, b = map(int, size.split('x'))
    return a*b


def check(root):
    def read(name):
        return json.loads((root/(name+'.json')).read_text(encoding='utf-8'))

    def rows(name):
        with (root/(name+'.csv')).open(newline='', encoding='utf-8') as stream:
            yield from csv.DictReader(stream)

    def key(row):
        return int(row['repeat']), row['pose'], row['mode']

    spec, warm, route = read('cold'), read('reload'), read('route')
    for k in ('viewport', 'dpr', 'browser', 'webgl2', 'gpu', 'live', 'route', 'touchEmulation'):
        require(spec[k] == warm[k], 'Environment changed at reload: '+k)
    require(spec['webgl2'], 'Expected WebGL 2')
    # Historical trials predate the individual startup marks.
    if 'marksMs' in spec or 'marksMs' in warm:
        names=['boot','materialsReady','modellingReady','geometryReady','lightingReady',
               'transportReady','firstDraw','firstSubmit','previewReady']
        for trial in (spec,warm):
            require(list(trial['marksMs'])==names, 'Incomplete sequence of startup marks')
            times=[0,*trial['marksMs'].values(),trial['observedReadyByMs']]
            require(all(a<=b for a,b in zip(times,times[1:])), 'Startup order')
            require(times[-2]==trial['firstPreviewMs'], 'Inconsistent preview time')
    sequential = [spec['data']]+[route[k]['data'] for k in ('paths', 'atlas', 'pane', 'zoom')]
    for d in sequential+[warm['data']]:
        require(not d['overflow'], 'Resource timing overflow')
        for k in ('transfer', 'encoded', 'decoded', 'requests'):
            require(sum(item[k] for item in d['groups'].values()) == d[k], 'Resource groups: '+k)
    for a, b in zip(sequential, sequential[1:]):
        for k in ('transfer', 'encoded', 'decoded', 'requests'):
            require(b[k] >= a[k], 'Timing entries lost: '+k)
    require(sequential[2]['groups']['art']['requests']-sequential[1]['groups']['art']['requests'] == 1,
            'No gallery request')
    if (root/'requests.csv').exists():
        records = list(rows('requests'))
        for label, totals in [('cold',spec['data']),('zoom',route['zoom']['data']),('reload',warm['data'])]:
            phase = [r for r in records if r['phase']==label]
            require(len(phase)==totals['requests'],'Wrong size list '+label)
            require(all(int(r['file_bytes'])>0 and '?' not in r['path'] and
                        not r['path'].startswith('/') for r in phase),'Missing file size')
            for k in ('transfer','encoded','decoded'):
                require(sum(int(r[k]) for r in phase)==totals[k],'File sum '+label+' '+k)
            require(sum(int(r['transfer'])==0 for r in phase)==totals['zero'],'Cache count '+label)
    expected = {(i, p, m) for i in range(1, spec['repeats']+1) for p in spec['poses'] for m in spec['modes']}
    frames = {trial: [] for trial in expected}
    for f in rows('frames'):
        frames[key(f)].append(f)
    results = []
    n = spec['steps']
    for row in rows('render'):
        trial = key(row)
        trace = frames.pop(trial)
        require(int(row['frames']) == n and [int(f['frame']) for f in trace] == list(range(n)), str(trial))
        ts = [float(f['t_ms']) for f in trace]
        dt = sorted(b-a for a, b in zip(ts, ts[1:]))
        require(ts[0] == 0 and dt[0] > 0, 'Expected increasing relative times')
        h = int(row['meter_intervals'])
        require(2 <= h < n and (h == n-1 or ts[-1]-ts[-1-h] >= 1499.998), 'Short meter window')
        require(h == 2 or ts[-1]-ts[-h] <= 1500.002, 'Excess meter window')
        elapsed = ts[-1]-ts[-1-h]

        def match(k, value, tolerance=.002):
            # Each CSV timestamp and reported rate is rounded to .001.
            require(abs(float(row[k])-value) <= tolerance, f'{trial} {k}: expected {value}, got {row[k]}')

        match('motion_ms', ts[-1])
        match('fps', 1000*(n-1)/ts[-1], .00051+1.01*(n-1)/ts[-1]**2)
        match('meter_ms', elapsed)
        match('meter_fps', 1000*h/elapsed, .00051+1.01*h/elapsed**2)
        match('interval_p50_ms', median(dt))
        match('interval_p90_ms', dt[math.ceil(.90*(n-1))-1])
        for field, k in [('motion_triangles_median', 'triangles'), ('motion_calls_median', 'calls'),
                         ('motion_secondary_median', 'secondary_triangles')]:
            match(field, median(int(f[k]) for f in trace), 0)
        sizes = [f['width']+'x'+f['height'] for f in trace]
        require(min(sizes, key=pixels) == row['motion_min'] and max(sizes, key=pixels) == row['motion_max'],
                'Inconsistent moving resolution')
        require(float(row['stop_ms']) >= float(row['still_ms']) > 0 and
                int(row['still_primary_sum']) >= int(row['still_last_triangles']) > 0, 'Incomplete still')
        results.append(row)
    require(not frames, 'Missing trial summaries')
    for mode in spec['modes']:
        for pose in spec['poses']:
            group = [r for r in results if r['pose'] == pose and r['mode'] == mode]
            def values(k):
                return [float(r[k]) for r in group]
            def med(k):
                return round(median(values(k)), 3)
            for k in ('still_pixels', 'still_samples'):
                require(len({r[k] for r in group}) == 1, 'Varying still configuration')
            yield dict(pose=pose, mode=mode, runs=len(group),
                       fps_median=med('fps'), fps_min=min(values('fps')), fps_max=max(values('fps')),
                       p90_ms_median=med('interval_p90_ms'),
                       smallest=min((r['motion_min'] for r in group), key=pixels),
                       largest=max((r['motion_max'] for r in group), key=pixels),
                       main_triangles_median=med('motion_triangles_median'),
                       second_triangles_median=med('motion_secondary_median'),
                       calls_median=med('motion_calls_median'),
                       still_pixels=group[0]['still_pixels'], samples=group[0]['still_samples'],
                       stop_ms_median=med('stop_ms'), still_ms_median=med('still_ms'),
                       accumulated_triangles_median=median([int(r['still_primary_sum'])+
                                                          int(r['still_secondary_sum']) for r in group]))


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('root', type=Path)
    records = list(check(parser.parse_args().root))
    writer = csv.DictWriter(sys.stdout, fieldnames=records[0].keys(), lineterminator='\n')
    writer.writeheader()
    writer.writerows(records)
