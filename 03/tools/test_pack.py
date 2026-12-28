"""Small packaging fixtures. No scene, C++ compiler or renderer is used."""
from pathlib import Path
from tempfile import TemporaryDirectory
import json
import unittest
from unittest.mock import patch

from PIL import Image
import pack_recovery as pack


class Packaging(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.src=Path(tmp.name)
        self.recovered=self.src/'out'
        self.recovered.mkdir()
        job={'id':'small'}
        identity=patch.object(pack,'identity',return_value=job)
        identity.start()
        self.addCleanup(identity.stop)
        (self.recovered/'recovery.json').write_text(json.dumps(job))
        self.frozen=self.src/'desk.rgba'
        self.frozen.write_bytes(b'1234'*4)
        # Old files may have valid dimensions and obsolete contents.
        (self.src/'deck.rgba').write_bytes(b'0000'*4)
        self.raw=self.recovered/'deck.rgba'
        self.raw.write_bytes(b'5678'*4)
        self.log=self.recovered/'deck.log'
        self.log.write_text('receiver 5: 1 / 4 points revisited at 1536\ndeck finished 1.00 s\n')
        self.done=self.recovered/'deck.json'
        self.done.write_text(json.dumps(dict(bytes=16,sha256=pack.digest(self.raw),job=pack.fingerprint(job))))
        self.pin={'receivers':[
            dict(level=0,raw='desk.rgba',complete_in_log=True,bytes=16,sha256=pack.digest(self.frozen),size=[2,2]),
            dict(level=5,raw='deck.rgba',complete_in_log=False,size=[2,2])
        ]}
        pin=patch.object(pack,'pin',self.pin)
        pin.start()
        self.addCleanup(pin.stop)

    def test_source_selection(self):
        selection=pack.inputs(self.src,self.recovered)
        self.assertEqual(selection['desk'][0],self.frozen)
        self.assertEqual(selection['deck'][0],self.raw)
        self.raw.unlink()
        with self.assertRaises(FileNotFoundError):
            pack.inputs(self.src,self.recovered)

    def test_completion(self):
        original=self.log.read_text()
        for broken in ('',original.splitlines()[0],original.replace('1536','96'),
                       original.replace('1 /','5 /'),original.replace('5:','6:')):
            self.log.write_text(broken)
            with self.assertRaises(ValueError):
                pack.inputs(self.src,self.recovered)

    def test_identity(self):
        record=json.loads(self.done.read_text())
        self.done.write_text(json.dumps({**record,'job':'other'}))
        with self.assertRaises(ValueError):
            pack.inputs(self.src,self.recovered)
        self.done.write_text(json.dumps(record))
        for p in (self.frozen,self.raw):
            original=p.read_bytes()
            p.write_bytes(b'x'+original[1:])
            with self.assertRaises(ValueError):
                pack.inputs(self.src,self.recovered)
            p.write_bytes(original)

    def test_round_trip(self):
        webp=self.src/'example.webp'
        raw=self.src/'example.rgba'
        size=(2,2)
        for mode in ('RGBA','RGB'):
            im=Image.new(mode,size,(19,42,161,128) if mode=='RGBA' else (6,7,8))
            im.save(webp,lossless=True)
            if mode=='RGB':
                im.save(raw,format='PPM')
            else:
                raw.write_bytes(im.tobytes())
            pack.check_pixels(webp,raw,size,mode)
            im.putpixel((1,1),(20,42,161,128) if mode=='RGBA' else (6,7,9))
            im.save(webp,lossless=True)
            with self.assertRaises(ValueError):
                pack.check_pixels(webp,raw,size,mode)
        im=Image.new('RGBA',size,(20,42,161,127))
        im.save(webp,lossless=True)
        raw.write_bytes(im.tobytes())
        with self.assertRaises(ValueError):
            pack.check_pixels(webp,raw,size,'RGBA')


if __name__=='__main__':
    unittest.main()
