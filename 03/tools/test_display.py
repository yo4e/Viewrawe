"""Small RGB-selection, independent-control and installation tests."""
import csv
from pathlib import Path
from tempfile import TemporaryDirectory
import unittest

import bed
from display_light import apply, selection


class Display(unittest.TestCase):
    def setUp(self):
        self.ranges = [[1,3,'glasses-optical'], [4,3256,'pilea-soil'], [3257,3259,'pothos-loam']]
        self.chosen = {'glasses':True, 'pilea-grit':True, 'loam':False}
        self.base = bytes([13,15,24,170])*3261
        self.other = b''.join(bytes([i%256,17,21]) for i in range(3256))

    def test_mask(self):
        data, counts = apply(self.base,self.other,self.ranges,self.chosen)
        self.assertEqual(data[3::4],self.base[3::4])
        self.assertEqual(len(data),len(self.base))
        self.assertEqual({k:c['changed'] for k,c in counts.items()},
                         {'glasses-optical':2,'pilea-soil':2,'pothos-loam':0})
        for k in range(3261):
            rgb = data[4*k:4*k+3]
            chosen = k in (1,2,3254,3255)
            j = k-(1 if k<3 else 2)
            self.assertEqual(rgb,self.other[3*j:3*j+3] if chosen else self.base[:3])

    def test_wrong_sizes(self):
        for buf in (self.other[:-1],self.other[:-3],self.other+b'123'):
            with self.assertRaises(ValueError):
                apply(self.base,buf,self.ranges,self.chosen)

    def test_overlapping_or_reordered_groups(self):
        self.ranges[1][0]=2
        with self.assertRaises(ValueError):
            apply(self.base,self.other,self.ranges,self.chosen)
        with self.assertRaises(ValueError):
            apply(self.base,self.other,self.ranges[::-1],self.chosen)

    def test_grit_cannot_stand_in_for_soil(self):
        with TemporaryDirectory() as folder:
            path = Path(folder)/'validation.csv'
            with path.open('w') as f:
                w=csv.writer(f)
                w.writerow(['view','pot','part','pixel']+
                           [f'{kind}_{c}' for kind in ('base','point','half','full','a','b') for c in 'rgb'])
                w.writerow(['x','pilea','grit',30]+[.5]*6+[.4]*12)
            with self.assertRaisesRegex(ValueError,'Grit'):
                bed.scores(path,Path(folder)/'scores.csv')

    def test_withhold_noisy_refinement(self):
        recon, controls = [], []
        for name in ('glasses','rib','loam'):
            row = {'scope':'family','group':name,'points':400}
            for k in ('rms_linear','rms_codes','p95'):
                row['point_'+k] = 1
                row['smooth_'+k] = 2
            recon.append(row)
        recon[-1]['point_p95'] = 3
        for pot in ('pothos','pilea'):
            for part in ('grit','soil'):
                for kind,value in [('base',4),('point',3),('half',2),('full',1)]:
                    controls.append(dict(camera_or_pot=pot,part=part,prediction=kind,
                                         points=70 if pot=='pilea' and part=='grit' else 301,
                                         rms_linear=value,rms_codes=value,p95_codes=value))
        answer = selection(recon,controls)
        self.assertEqual(answer,dict(glasses=True,rib=True,loam=False,
                                     **{'pothos-grit':True,'pilea-grit':False}))
        controls[-1]['rms_linear'] = 3
        with self.assertRaisesRegex(ValueError,'unproven'):
            selection(recon,controls)


if __name__ == '__main__':
    unittest.main()
