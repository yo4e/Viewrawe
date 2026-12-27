// Check each post against all floor components in assembled coordinates.
import * as T from '../../vendor/three.module.js';
import {boards} from '../objects/boards.js';
import {timbers} from '../objects/timber.js';
import {hits} from './overlap.mjs';
import {mat} from './model.mjs';
import assert from 'node:assert/strict';
const root=new T.Group(),{products}=timbers(root,mat);
boards(root,mat);root.updateMatrixWorld(true);
const oak=root.getObjectByName('Waxed oak'),sub=oak.children[0];
const box=o=>new T.Box3().setFromObject(o,true);
const panes=oak.children.slice(1).map(o=>[o,box(o)]);
const bearing=[],clear=[],covered=[];
let posts=0,cut=0,tests=0;
for(const {body:o,group:g} of products){
  if(!g.name.endsWith(' post'))continue;
  const b=box(o),at=b.getCenter(new T.Vector3());
  const base=(b.min.y-box(sub).max.y)*1000;
  assert.ok(base>0&&base<.02);
  bearing.push(base);posts++;
  for(const [plank,bounds] of panes)if(b.intersectsBox(bounds)){
    tests++;
    if(hits(plank,o))cut++;
  }
  const origin=at.clone();origin.y=-.005;
  const ray=new T.Raycaster(origin.clone(),new T.Vector3(),0,.155);
  let landed=0;
  for(let i=0;i<80;i++){
    const t=(i+.237)*Math.PI*.025;
    ray.ray.direction.set(Math.cos(t),0,Math.sin(t));
    const wall=ray.intersectObject(o,false);
    assert.equal(wall.length,0);
    const end=ray.intersectObjects(oak.children,false)[0];
    if(!end)continue;
    ray.ray.origin.copy(end.point);ray.ray.direction.negate();
    const contact=ray.intersectObject(o,false)[0];
    ray.ray.origin.copy(origin);
    assert.ok(contact);
    clear.push(1000*contact.distance);
    landed++;
  }
  covered.push(landed);
}
clear.sort((a,b)=>a-b);
console.log({posts,tests,cut,covered,bearingMM:Math.max(...bearing),
  gaps:clear.length,q:[0,.25,.5,.75,.95,1].map(k=>clear[Math.round(k*(clear.length-1))])});
assert.equal(posts,8);
assert.ok(covered.every(x=>x>=76));
assert.equal(cut,0);
assert.ok(clear.every(x=>x>.61&&x<12));
