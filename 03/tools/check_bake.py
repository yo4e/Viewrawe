"""Read-only checks for the 512-A lighting run. Does not start a solver."""
import argparse
import hashlib
import json
from pathlib import Path
import re
import struct
import time

repo = Path(__file__).resolve().parents[2]
pin = json.loads((repo/'03/tools/bake-512.json').read_text(encoding='utf-8'))


def check(path, spec, label, bad):
    if not path.is_file() or path.stat().st_size != spec["bytes"]:
        bad.append(label + " missing or wrong size")
        return False
    digest = hashlib.sha256()
    with path.open("rb") as f:
        for block in iter(lambda: f.read(128*1024), b""):
            digest.update(block)
            if len(block) >= 65536:
                time.sleep(len(block)/16777216)
    if digest.hexdigest() != spec["sha256"]:
        bad.append(label + " differs from the reference SHA-256")
    return True


def confirm_run(log):
    """Reject a partial job even if all nine output filenames already exist."""
    info = pin["jobs"][0]
    expected = ["BVH", "windows", "one bounce", "two bounces", "vertices",
                "floor", "rug", "desk", "paper", "contact", "full top", "cover",
                "cabinet", "keyboard"]
    counts = (f'{pin["ray_triangles"]} tris, {pin["scene"]["vertices"]} vertices, '
              f'base samples {info["base_samples"]}')
    if log.splitlines().count(counts) != 1:
        raise ValueError("Unexpected scene or sample count in light log")
    stages = re.findall(r"^([a-zA-Z ]+) ([0-9]+\.[0-9]+) s$", log, flags=re.M)
    if [name for name, _ in stages] != expected:
        raise ValueError("Incomplete or unexpected stages: " + ", ".join(s for s, _ in stages))
    times = [float(t) for _, t in stages]
    if times != sorted(times):
        raise ValueError("Non-monotone stage times")
    stats = re.findall(r"^receiver (\d+): (\d+) / (\d+) points revisited at (\d+)$", log, flags=re.M)
    if len(stats) != len(pin["receivers"]):
        raise ValueError("Incomplete receiver summaries")
    for line, item in zip(stats, pin["receivers"]):
        level, changed, pixels, budget = map(int, line)
        w, h = item["size"]
        if (level != item["level"] or pixels != w*h or changed > pixels or
                budget != info["receiver_revisit_budget"]):
            raise ValueError("Unexpected receiver summary for " + item["raw"])


def inspect(raw, lighting, packed, log=None):
    bad = []
    if log:
        try:
            confirm_run(log.read_text(encoding="utf-8"))
        except (ValueError, OSError) as error:
            bad.append(str(error))
    for filename, spec in pin["sources"].items():
        check(repo/filename, spec, filename, bad)
    if raw:
        for item in pin["receivers"]:
            name = item["raw"]
            if not item["complete_in_log"]:
                w, h = item["size"]
                if log and (not (raw/name).is_file() or (raw/name).stat().st_size != w*h*4):
                    bad.append(name + " missing or wrong size in replay")
                continue
            if not check(raw/name, item, name, bad):
                continue
            width, _ = item["size"]
            with (raw/name).open("rb") as f:
                for x, y, *rgba in pin["raw_xy_rgba8"].get(Path(name).stem, []):
                    f.seek(4*(y*width+x))
                    value = list(f.read(4))
                    print(name, x, y, value, "reference", rgba)
                    if value != rgba:
                        bad.append(f"{name} differs at ({x}, {y})")
    if lighting:
        for name, spec in pin["completed_vertices"].items():
            if not check(lighting/name, spec, name, bad):
                continue
            if name == "sun.bin":
                with (lighting/name).open("rb") as f:
                    n, *fields = struct.unpack("<I8f", f.read(36))
                h = pin["sun_header"]
                expected = [h["rotation"], *h["direction"], *h["energy"], h["radius"]]
                print("sun.bin", n, fields)
                if n != h["vertices"] or fields != expected:
                    bad.append("Incompatible sun header")
    if packed:
        from PIL import Image
        expected = {i["raw"].replace(".rgba", ".webp"):tuple(i["size"])
                    for i in pin["receivers"]}
        expected.update({"slots.webp":(512,37), "envelope.webp":(3072,2688)})
        for name, dims in expected.items():
            path = lighting/name
            try:
                with Image.open(path) as im:
                    if im.format != "WEBP" or im.size != dims:
                        bad.append(name + " wrong format or size")
            except OSError:
                bad.append(name + " unreadable")
    if bad:
        raise SystemExit("\n".join(bad)+"\nInspect the differences before pairing any output with the scene.")
    print("Source fingerprints match. Raw baseline checked:", bool(raw),
          "Vertex files checked:", bool(lighting), "Packed headers checked:", packed)
    print("Packed headers alone do not certify a complete run or matching geometry.")


if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("--raw", type=Path, help="Folder with seven completed .rgba references")
    cli.add_argument("--lighting", type=Path, help="Folder containing vertices.bin and sun.bin")
    cli.add_argument("--log", type=Path, help="Require a full nine-receiver replay log")
    cli.add_argument("--packed", action="store_true", help="Also check the 11 packed WebP headers")
    args = cli.parse_args()
    if args.packed and args.lighting is None:
        cli.error("--packed requires --lighting")
    inspect(args.raw, args.lighting, args.packed, args.log)
