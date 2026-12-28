"""Small fixtures for geometry identity, not scene similarity."""
from pathlib import Path
import struct
from tempfile import TemporaryDirectory
import unittest

from graft import Part, label, match, near_pot, parts, plan, regions, unroll
from cover import summary


class LocalTest(unittest.TestCase):
    def setUp(self):
        tmp=TemporaryDirectory()
        self.addCleanup(tmp.cleanup)
        self.file=Path(tmp.name)/'sample'
        self.table={'removed':[self.info('old','pothos','soil',3)],
                    'inserted':[self.info('new','pothos','soil',5),
                                self.info('x','pothos','loam',3),self.info('y','pilea','loam',3)]}
        a=Part(0,0,3,1,6,'first')
        self.old=[a,Part(3,0,3,1,6,'old'),Part(6,0,3,1,6,'tail')]
        self.new=[a,Part(3,0,5,1,6,'new'),Part(8,0,3,1,6,'tail'),
                  Part(11,0,3,1,6,'x'),Part(14,0,3,1,6,'y')]

    def info(self,key,pot,material,n):
        return dict(sha256=key,pot=pot,material=material,n=n,triangles=1)

    def test_shift(self):
        rows=plan((self.old,'charts'),(self.new,'charts'),self.table)
        self.assertEqual(rows[2],(3,6,'fixed'))
        self.assertEqual(rows[3],(3,-1,'pothos-loam'))

    def test_bad_layout(self):
        with self.assertRaises(ValueError):
            plan((self.old,'charts'),(self.new,'edited'),self.table)
        wrong=self.new[:]
        wrong[0],wrong[2]=wrong[2],wrong[0]
        with self.assertRaises(ValueError):
            plan((self.old,'charts'),(wrong,'charts'),self.table)
        with self.assertRaises(ValueError):
            match(self.old+self.old,self.table['removed'])

    def test_fingerprint(self):
        header=struct.pack('<IIIIfff',1,3,1,6,.5,.7,.2)
        points=struct.pack('<9f',0,1,0,0,0,0,1,0,0)
        normals=struct.pack('<9f',0,0,1,0,0,1,0,0,1)
        tri=struct.pack('<III',0,1,2)
        source=header+points+normals+tri+b'chart'
        self.file.write_bytes(source)
        baseline,charts=parts(self.file)
        for offset in [16,len(header),len(header)+len(points),len(header)+len(points)+len(normals)]:
            altered=bytearray(source)
            altered[offset]^=1
            self.file.write_bytes(altered)
            groups,tables=parts(self.file)
            self.assertNotEqual(baseline,groups)
            self.assertEqual(tables,charts)

    def test_compressed_sky(self):
        samples=[0,0,5,6,0,0,0]
        runs=struct.pack('<HHBBHH',2,2,5,6,3,0)
        sky=bytes(128*64*3)
        header=struct.pack('<I',len(samples))+bytes(32)
        self.file.write_bytes(header+runs+sky)
        _,raw,_=unroll(self.file,len(samples))
        self.assertEqual(list(raw),samples)
        for bad in [bytes(4),struct.pack('<HH',0,8),runs[:-1]]:
            self.file.write_bytes(header+bad+sky)
            with self.assertRaises(ValueError):
                unroll(self.file,len(samples))

    def test_glasses(self):
        table=regions(True)
        a,b=({label(k):k for k in table[key] if k.get('object')=='glasses'}
             for key in ('removed','inserted'))
        self.assertEqual(a.keys(),b.keys())
        self.assertEqual(len(b),9)
        self.assertEqual(sum(row['n'] for row in b.values()),43350)
        self.assertEqual(sum(a[key]!=b[key] for key in b),4)
        for key in a:
            for field in ['n','triangles']:
                self.assertEqual(a[key][field],b[key][field])
        self.assertFalse(any(label(k).startswith('glasses-') for k in regions(False)['inserted']))

    def test_score(self):
        header='x,y,old_r,old_g,old_b,old_a,new_r,new_g,new_b,new_a,ref1_r,ref1_g,ref1_b,ref1_a,ref2_r,ref2_g,ref2_b,ref2_a\n'
        samples=''.join(f'{j%48},{j//48},0,0,0,128,255,255,255,255,4,4,4,1,4,4,4,1\n' for j in range(1440))
        self.file.write_text(header+samples)
        scores=summary(self.file)
        self.assertEqual(scores['rgb']['old'],255.)
        self.assertEqual(scores['fixture']['old'],127.)
        self.assertEqual(scores['rgb']['new'],0.)
        self.assertEqual(scores['fixture']['new'],0.)
        self.file.write_text(header+samples+samples)
        with self.assertRaises(ValueError):
            summary(self.file)

    def test_limits(self):
        self.assertTrue(near_pot((.376,1.256,-1.809)))
        self.assertTrue(near_pot((-1.592,.957,-.117)))
        self.assertFalse(near_pot((.376,1.256,-1.700)))
        self.assertFalse(near_pot((.376,.870,-1.809)))


if __name__=='__main__':
    unittest.main()
