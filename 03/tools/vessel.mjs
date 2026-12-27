import * as T from '../../vendor/three.module.js';
import {model} from './model.mjs';
import {check} from './solid.mjs';
import {hits,soup,inside} from './overlap.mjs';
import assert from 'node:assert/strict';
const root=model(),g=root.getObjectByName('Harvest');
root.updateMatrixWorld(true);
const bottle=g.getObjectByName('Pear vase');
const vase=check(bottle.geometry,2);
const bounds=new T.Box3().setFromObject(g,true).expandByScalar(.00031);
const crowd=[],set=new Set();
g.traverse(o=>{if(o.isMesh)set.add(o)});
root.traverse(o=>{
  if(o.isMesh&&!set.has(o)&&bounds.intersectsBox(new T.Box3().setFromObject(o,true)))crowd.push(o);
});
let low=1,high=0;
for(let i=0;i<32;i++){
  const a=i*Math.PI/16;
  const p=g.localToWorld(new T.Vector3(.0318*Math.cos(a),.001,.0318*Math.sin(a)));
  const ray=new T.Raycaster(p,new T.Vector3(0,-1,0),0,.003);
  const plane=ray.intersectObjects(crowd,false)[0];
  ray.ray.origin.copy(plane.point).y-=.00048;ray.ray.direction.negate();
  const base=ray.intersectObject(bottle,false)[0];
  const h=base.distance-.00048;
  low=Math.min(low,h);high=Math.max(high,h);
}
console.log('Sill gap, µm',Math.round(low*1e6),Math.round(high*1e6));
assert.ok(low>0&&high<.0001);
const fail=[];
for(const part of set)for(const other of crowd)if(hits(part,other))fail.push(part.name+' vs '+other.name);
console.log(set.size,'parts,',crowd.length,'nearby,',fail.length,'intersections outside vase',fail.slice(0,7));
assert.equal(fail.length,0);
