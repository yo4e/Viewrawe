import {model} from './model.mjs';
import {compile} from '../../src/cluster.js';
import {flitches} from '../flitches.js';
const root=model();
const groups=compile(root);
console.log(flitches(root,groups));

import assert from 'node:assert/strict';
import {section,tubes,side} from '../objects/endgrain.js';
let faces=0,errors=0;
for(const {geometry:g} of groups){
  const a=g.attributes.pithCentre;
  if(!a)continue;
  const {array:id}=g.index;
  assert.ok(a.array.every(Number.isFinite));
  for(let i=0;i<id.length;i+=3){
    for(let j=0;j<3;j++){
      const f=a.getComponent(id[i],j);
      if(f!==a.getComponent(id[i+1],j)||f!==a.getComponent(id[i+2],j))errors++;
    }
    faces++;
  }
}
assert.ok(faces>100000);assert.equal(errors,0);
const list=section(),map=tubes().image.data;
const density=list.length/(side*side);
let diameter=0,support=0,ink=0,wrong=0;
for(const {r,h} of list){
  diameter+=2000*r/list.length;
  support+=Math.PI*r*h/(side*side);
}
for(let i=0;i<map.length;i+=4){
  ink+=map[i]*4/(map.length*255);
  if(Math.abs(map[i+1]-128)>125||Math.abs(map[i+2]-128)>125)wrong++;
}
console.log({faces,errors,vessels:list.length,density,diameter,support,ink,clamped:wrong*4/map.length});
assert.ok(density>=3&&density<=14&&diameter>75&&diameter<210);
assert.ok(Math.abs(ink/support-.805)<.042);
