"""Pool the non-overlapping test regions output by mouth.cpp."""
from pathlib import Path
from sys import argv
import math

entries = {}
for line in Path(argv[1]).read_text().splitlines():
    name, size, rate, mode, visited, n, rmse, code, peak, count, bias, edges, error, *_ = line.split()
    samples = entries.setdefault((name, int(size)), {})
    samples[int(rate), int(mode)] = (int(visited), int(n), float(rmse), float(code),
                                     float(peak), int(count), int(edges), float(error) if int(edges) else 0)


def guide(name):
    if name in ['anodized', 'keys', 'hinge', 'liner']:
        return 30
    return 0 if name in ['plank', 'pile'] else 10


print('spp guide second n rmse edge_n edge_rmse code_rmse peak_code code_ge_6 extra')
for size in (22, 128, 256):
    for guided, second in [(0, 1), (1, 1), (0, 2), (1, 2)]:
        rows = [s[guide(k[0]) if guided else 0, second] for k, s in entries.items() if k[1] == size]

        def rms(value, weight):
            return math.sqrt(sum(row[value] ** 2 * row[weight] for row in rows) / sum(row[weight] for row in rows))

        print(size, guided, second - 1, sum(r[1] for r in rows), round(rms(2, 1), 6),
              sum(r[6] for r in rows), round(rms(7, 6), 6), round(rms(3, 1), 3),
              max(r[4] for r in rows), sum(r[5] for r in rows), sum(r[0] for r in rows))
