import {fracture} from './fracture.js';
import {loam} from './objects/loam.js';
import {supports} from './objects/pots.js';

// Generate the additional solids before exporting the final lighting
// geometry. Placement uses conservative footprints BEFORE cutting chips.
export function augment(root,mat){
  const peat=loam(root,mat);
  for(const {kind} of supports){
    const bits=root.getObjectByName(kind).getObjectByName('Perlite and bark');
    fracture(bits.geometry);
    for(const entry of bits.userData.grains)entry[3]*=4;
  }
  root.add(peat);
  root.updateMatrixWorld(true);
  return peat;
}
