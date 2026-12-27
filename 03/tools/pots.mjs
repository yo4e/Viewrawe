import * as T from '../../vendor/three.module.js';
import {containers} from '../objects/pots.js';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
import assert from 'node:assert/strict';
const root=new T.Group(),mat=(kind,color,params)=>new T.MeshStandardMaterial({color,...params});
for(const g of containers(root,mat)){
  const [dish,pot,bed,bits]=g.children;
  const grains=bits.userData.grains.length;
  for(const [i,o] of g.children.entries()){
    check(o.geometry,[2,0,2,2*grains][i],true);
    for(const q of g.children.slice(i+1))if(o!==bed)assert.ok(!hits(o,q),o.name+' bumps into '+q.name);
  }
  const seen=new Set(hits(bits,bed,true).map(i=>bits.userData.grains.findIndex(q=>q[3]>i)));
  assert.equal(seen.size,grains);
  const foot=new T.Box3().setFromObject(dish,true).min.y;
  assert.ok(Math.abs(foot-g.position.y)<.00008);
  console.log(g.name,'floor clearance (µm)',(1e6*(foot-g.position.y)).toFixed(2),grains,'inclusions');
}
