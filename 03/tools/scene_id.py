"""Identify a Viewrawe 03 static lighting export without building its BVH.

Python 3, standard library only. A bounded read buffer and optional I/O cap
allow inspection independently of the solver. Never modifies the scene.
"""
import argparse
import hashlib
import json
from pathlib import Path
import struct
import time


def describe(scene, mib=16):
    initial = scene.stat()
    total = initial.st_size
    digest = hashlib.sha256()
    order = hashlib.sha256()
    vertices = triangles = consumed = 0
    totals = {}
    start = time.monotonic()
    with scene.open("rb") as f:
        def take(n, component=None):
            nonlocal consumed
            if n < 0 or n > total-consumed:
                raise ValueError(f"Truncated scene at byte {consumed}")
            block = b""
            while n:
                block = f.read(min(n, 128*1024))
                if not block:
                    raise ValueError("Short read")
                digest.update(block)
                if component is not None:
                    component.update(block)
                consumed += len(block)
                n -= len(block)
                if mib > 0 and len(block) >= 16384:
                    # A throughput limit for shared disks. No busy-wait.
                    delay = consumed/(mib*1048576) - (time.monotonic()-start)
                    if delay > 0:
                        time.sleep(delay)
            return block

        def header(size, component=None):
            return struct.unpack("<"+"I"*size, take(4*size, component))

        groups, = header(1, order)
        for _ in range(groups):
            n, t, tag = header(3, order)
            take(12)                       # material reflectance
            take(n*24 + t*12, order)       # positions, normals, triangle indices
            vertices += n
            triangles += t
            totals[str(tag)] = totals.get(str(tag), 0) + n
        patch = header(3)
        take(patch[2]*64)
        deck = header(3)
        take(deck[2]*56)
        if consumed != total or f.read(1):
            raise ValueError(f"Trailing data at {consumed} of {total}")
    final = scene.stat()
    if (initial.st_size,initial.st_mtime_ns)!=(final.st_size,final.st_mtime_ns):
        raise ValueError("Input changed while reading")
    return dict(bytes=total,sha256=digest.hexdigest(),ordered_geometry_sha256=order.hexdigest(),
                groups=groups,vertices=vertices,triangles=triangles,
                vertices_by_tag=totals,patch_table=list(patch),deck_table=list(deck))


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("scene", type=Path)
    cli.add_argument("--mib", type=float, default=16, help="MiB/s read cap; 0 disables")
    cli.add_argument("--expect", type=Path, help="JSON manifest containing a scene object")
    args = cli.parse_args()
    info = describe(args.scene, args.mib)
    print(json.dumps(info, indent=2))
    if args.expect:
        expected = json.loads(args.expect.read_text(encoding="utf-8"))["scene"]
        differences = [k for k in info if expected.get(k) != info[k]]
        if differences:
            raise SystemExit("Scene mismatch: " + ", ".join(differences))
