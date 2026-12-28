"""Sub-kilobyte scene and synthetic log tests. No renderer or actual bake."""
import hashlib
import struct
import tempfile
import unittest
from pathlib import Path

from scene_id import describe
from check_bake import confirm_run, pin


def group(x, rgb=1, order=(0, 1, 2)):
    return (struct.pack("<III3f", 3, 1, 4, rgb, 1, 1) +
            struct.pack("<9f", x, 0, 0, x+1, 0, 0, x, 1, 0) +
            struct.pack("<9f", *([0, 0, 1]*3)) +
            struct.pack("<3I", *order))


class Tests(unittest.TestCase):
    def test_scene(self):
        base = struct.pack("<I", 2)
        tables = struct.pack("<III64xIII56x", 10, 20, 1, 30, 40, 1)
        block = base + group(0) + group(2) + tables
        with tempfile.TemporaryDirectory() as root:
            path = Path(root)/"stub.dat"

            def read(b):
                path.write_bytes(b)
                return describe(path)

            spec = read(block)
            self.assertEqual(spec["sha256"], hashlib.sha256(block).hexdigest())
            self.assertEqual((spec["vertices"], spec["triangles"]), (6, 2))
            self.assertEqual(spec["vertices_by_tag"], {"4":6})
            for changed, same_order in [
                (base + group(2) + group(0) + tables, False),
                (base + group(0, order=(1, 0, 2)) + group(2) + tables, False),
                (base + group(0, rgb=0) + group(2) + tables, True),
                (block[:-1] + b"X", True)
            ]:
                other = read(changed)
                self.assertEqual(spec["bytes"], other["bytes"])
                self.assertNotEqual(spec["sha256"], other["sha256"])
                key = "ordered_geometry_sha256"
                self.assertEqual(spec[key] == other[key], same_order)
            for invalid in [b"", block[0:27], block[:-1], block+b"X"]:
                with self.assertRaises(ValueError):
                    read(invalid)

    def test_log(self):
        job = pin["jobs"][0]
        lines = ["BVH 1.80 s", "6126450 tris, 3188406 vertices, base samples 512",
                 "windows 2.00 s", "one bounce 3.00 s", "two bounces 4.00 s", "vertices 5.00 s"]
        labels = ["floor", "rug", "desk", "paper", "contact", "full top", "cover", "cabinet", "keyboard"]
        for i, (label, item) in enumerate(zip(labels, pin["receivers"])):
            level = job["receiver_execution_order"][i]
            w, h = item["size"]
            lines += [f"receiver {level}: 0 / {w*h} points revisited at 1536", f"{label} {i+6}.00 s"]
        log = "\n".join(lines)
        confirm_run(log)
        for invalid in ["\n".join(lines[:-4]), log.replace("base samples 512", "base samples 16"),
                        log.replace("1536", "999"), log.replace("desk 8.00", "desk 2.00"),
                        log.replace("receiver 6:", "receiver 5:"), log+"\n"+log]:
            with self.assertRaises(ValueError):
                confirm_run(invalid)


if __name__ == "__main__":
    unittest.main()
