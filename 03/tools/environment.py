"""Develop Poly Haven's CC0 Alps Field into a small directional lighting table.
Run from the repository root with a Radiance RGBE image as the argument.
"""
import hashlib
import sys
from math import atan2, cos, sin, pi, ldexp, hypot
from pathlib import Path

def decode(path):
    data = Path(path).read_bytes()
    if hashlib.md5(data).hexdigest() != "5abfeb43c4d60566973da21483e8cfbd":
        raise ValueError("Expected alps_field_2k.hdr from Poly Haven")
    header = b"#?RADIANCE\nFORMAT=32-bit_rle_rgbe\n\n-Y 1024 +X 2048\n"
    if not data.startswith(header):
        raise ValueError("Unexpected Radiance header")
    start = len(header)
    width = 2048
    for _ in range(1024):
        if data[start:start+4] != bytes((2, 2, 8, 0)):
            raise ValueError("Bad RGBE scanline")
        start += 4
        channels = []
        for _ in range(4):
            result = bytearray()
            while len(result) < width:
                tag = data[start]
                start += 1
                if tag > 128:
                    result.extend(data[start:start+1] * (tag - 128))
                    start += 1
                elif tag:
                    result.extend(data[start:start+tag])
                    start += tag
                else:
                    raise ValueError("Bad RGBE run")
            if len(result) != width:
                raise ValueError("RGBE width mismatch")
            channels.append(result)
        yield channels
    if start != len(data):
        raise ValueError("Trailing bytes")

def pixels(path):
    gain = [0.] + [ldexp(1., e-136) for e in range(1,256)]
    for y, channels in enumerate(decode(path)):
        for x,(r,g,b,e) in enumerate(zip(*channels)):
            k = gain[e]
            yield x,y, (r+.5)*k,(g+.5)*k,(b+.5)*k


def integrate(path):
    # Average RGBE in linear space. Preserve the integral of L dω at
    # each elevation. Split the over-bright core and its photographic
    # halo from diffuse light *before* downsampling.
    w, h = 128, 64
    step = pi/1024
    total = [0.,0.,0.]
    direct = [0.,0.,0.]
    centre = [0.,0.,0.]
    sky = [[0.,0.,0.,0.] for _ in range(w*h)]
    angles = [(cos((x+.5)*step-pi),sin((x+.5)*step-pi)) for x in range(2048)]
    height = [(cos((511.5-y)*step),sin((511.5-y)*step)) for y in range(1024)]
    for x,y,r,g,b in pixels(path):
        k,m = height[y]
        omega = k*step*step
        keep = min(1.,4./g) if g else 1.
        u,v = angles[x]
        weight = g * (1.-keep) * omega
        centre[0] += k*u*weight
        centre[1] += m*weight
        centre[2] += k*v*weight
        dest = sky[(y//16)*w+x//16]
        dest[3] += omega
        for i,L in enumerate((r,g,b)):
            total[i] += omega*L
            direct[i] += omega*L*(1.-keep)
            dest[i] += omega*L*keep
    table = [x[axis]/x[3] for x in sky for axis in range(3)]
    lon = atan2(centre[2],centre[0])
    lat = atan2(centre[1],hypot(centre[0],centre[2]))
    for i in range(3):
        assert abs(sum(x[i] for x in sky)+direct[i]-total[i]) < 2e-8
    return lon,lat,direct,table

def develop(path,dest):
    from struct import pack
    lon,lat,sun,table = integrate(path)
    print("azimuth",lon,"elevation",lat,"direct RGB integral",sun)
    data = pack('<5f',lon,lat,*sun) + pack('<%df'%len(table),*table)
    Path(dest).write_bytes(data)

if __name__ == '__main__':
    develop(*sys.argv[1:])
