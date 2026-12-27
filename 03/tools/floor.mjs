// Regression for physical gaps and counterbores. Work board-by-board;
// no need to keep the BVH of every pin in memory simultaneously.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {schedule,millBlank,limits} from '../objects/boards.js';
import {cutout} from '../objects/infill.js';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
const planks=schedule(),{joists}=limits;
let omitted=0,pins=0,minimum=Infinity,most=-Infinity,least=Infinity;
const list=[];
for(const stock of planks){
  const {geometry,nails,heads}=millBlank(stock);
  const notch=cutout(stock);
  for(let k=0;k<=stock.bays;k++){
    const z=k===0?23.46:k===stock.bays?stock.length-23.46:stock.length*k/stock.bays;
    for(const x of [28.32,stock.width-28.32])if(notch?.distance(x,z)<0)omitted++;
  }
  check(geometry,2,true);check(nails,2*heads.length,true);
  const oak=new T.Mesh(geometry),metal=new T.Mesh(nails);
  assert.equal(hits(metal,oak),false);
  geometry.computeBoundingBox();list.push(geometry.boundingBox);
  pins+=heads.length;
  for(const {x,y,z} of heads){
    assert(x>stock.x&&x<stock.x+stock.width&&z>stock.z&&z<stock.z+stock.length);
    if(notch)assert.ok(notch.distance(x-stock.x,z-stock.z)>10);
    most=Math.max(y,most);least=Math.min(y,least);
  }
}
for(let i=0;i<list.length;i++){
  const a=list[i];
  for(const b of list.slice(i+1)){
    assert(!a.intersectsBox(b));
    const dx=Math.max(0,a.min.x-b.max.x,b.min.x-a.max.x);
    const dz=Math.max(0,a.min.z-b.max.z,b.min.z-a.max.z);
    minimum=Math.min(minimum,Math.hypot(dx,dz));
  }
}
for(const i of new Set(planks.map(s=>s.band))){
  const row=planks.filter(x=>x.band===i);
  assert.equal(row.reduce((n,r)=>n+r.bays,0),joists);
}
console.log({boards:planks.length,pins,minimumGapMM:1000*minimum,most,least});
assert.equal(omitted,10);assert.equal(pins+omitted,622);
assert(minimum>.000321);
