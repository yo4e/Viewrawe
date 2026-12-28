import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {containers} from '../objects/pots.js';
import {pilea} from '../objects/pilea.js';
import {pothos} from '../objects/pothos.js';
import {margin} from '../margin.js';
import {check} from './solid.mjs';
import {selfCross} from './overlap.mjs';
import assert from 'node:assert/strict';
let failed=0;
for(const plant of [pothos,pilea]){
  const root=new T.Group(),g=containers(root,mat)[plant===pothos?0:1],{joints}=plant(g,mat);
  root.updateMatrixWorld(true);
  const sums={bound:0,limited:0,edges:0,split:0,extra:0,initial:0,residual:0,deviation:0};
  for(const {blade} of joints){
    blade.geometry.applyMatrix4(blade.matrixWorld);
    blade.matrix.identity();blade.matrixAutoUpdate=false;blade.removeFromParent();blade.updateMatrixWorld(true);
    const stats=margin(blade.geometry);
    for(const key of ['limited','edges','split','extra'])sums[key]+=stats[key];
    for(const key of ['initial','residual','deviation','bound'])sums[key]=Math.max(sums[key],stats[key]*1000);
    try{
      check(blade.geometry,2,true);
      assert.equal(selfCross(blade),false);
    }catch(e){console.log(blade.name,e.message);failed++}
  }
  assert.ok(sums.bound<.0160001);
  console.log(plant.name,joints.length,JSON.stringify(sums));
}
assert.equal(failed,0);
