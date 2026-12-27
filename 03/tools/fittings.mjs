import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {casements} from '../objects/sash.js';
import {cremone,hinges} from '../objects/ironwork.js';
import {alloys} from '../objects/brasses.js';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
const raw=(kind,color,params)=>new T.MeshStandardMaterial({color,...params});
const root=new T.Group(),a=alloys(raw);
for(const {g,size} of casements(root,raw)){
  const fixtures=[],newParts=[];
  g.traverse(o=>{if(o.isMesh)fixtures.push(o)});
  const handle=cremone(g,a,size);
  const {l,guides}=handle;
  for(const item of [l,...hinges(g,a,size)])item.traverse(o=>{if(o.isMesh)newParts.push(o)});
  assert.equal(guides.length,5);
  let count=0;
  for(const [i,o] of newParts.entries()){
    try{check(o.geometry,guides.includes(o)||o.name==="Knuckle"?0:2,true)}
    catch(e){console.log(g.name,i,o.name);throw e}
    for(const b of [...newParts.slice(i+1),...fixtures]){
      if(hits(o,b)){
        console.log(i,o.name,'against',newParts.indexOf(b),b.name);count++;
      }
    }
  }
  console.log(g.name,'handle',newParts.length,'checks',count);
  assert.equal(count,0);
}
