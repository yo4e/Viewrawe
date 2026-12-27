"""Errors of reflected near-field coverage against the 3D integral."""
import math,statistics,sys
def table(path):
    return [list(map(float,row.split())) for row in open(path) if row.strip()]
reference=table(sys.argv[1])
def report(name,groups):
    rows=[r for r in data if groups(r) and r[-1]>=0]
    if not rows:return
    n=len(rows)
    re=[r[-1] for r in rows]
    obs=[r[-2] for r in rows]
    err=[a-b for a,b in zip(obs,re)]
    print(f"{name:10s} {n:4d} {statistics.mean(re):.5f} {statistics.mean(obs):.5f} {statistics.mean(err):+.5f} {math.sqrt(statistics.mean(e*e for e in err)):.5f} {max(map(abs,err)):.5f}")
for file in sys.argv[2:] or [None]:
    data=[r[:] for r in reference]
    if file:
        raw=table(file)
        assert len(raw)==len(data)
        for row,s in zip(data,raw):
            assert all(abs(x-y)<1e-5 for x,y in zip(row[:4],s[:1]+s[4:7]))
            row[-2]=s[-1]
    print(file or 'initial','n     ref     test    bias     RMSE    peak')
    for i,name in enumerate(['coffee','lamp','laptop','journal','eraser','coffeeB','lampB','ports','journalB','eraserB']):
        report(name,lambda s:s[0]==i)
    for rough in (.218,.362,.495):report(str(rough),lambda s:abs(s[3]-rough)<.0001)
    report("all",lambda s:True)
