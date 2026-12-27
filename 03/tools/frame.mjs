import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {check} from './solid.mjs';
import {hits} from './overlap.mjs';
import {timbers,roof} from '../objects/timber.js';

const raw=(kind,color,options)=>new T.MeshStandardMaterial({color,...options});
const root=new T.Group();
const {products}=timbers(root,raw);
const timber=[],embedded=[];
let count=0;
for(const {body,pins,expected} of products){
  try{
    check(body.geometry,2,true);
    timber.push(body);
    if(expected){
      check(pins.geometry,2*expected,true);count+=expected;embedded.push(pins);
    }else assert(!pins);
  }catch(e){console.log(body.name);throw e}
}
const all=[...timber,...embedded];
let pairs=0;
for(let i=0;i<all.length;i++)for(let j=i+1;j<all.length;j++){
  if(hits(all[i],all[j])){
    console.error(all[i].name,'intersects',all[j].name);pairs++;
  }
}
assert.equal(pairs,0);
const p=new T.Vector3();
const principal=timber.filter(o=>o.name.includes('principal'));
let bearing=0;
for(const o of principal){
  const a=o.geometry.attributes.position;
  let width=0,smallest=1;
  for(let i=0;i<a.count;i++){
    p.fromBufferAttribute(a,i).applyMatrix4(o.matrixWorld).multiplyScalar(1000);
    assert(p.y<=roof.ridge-Math.abs(p.x)*roof.slope);
    assert(p.y>roof.bearing);
    if(p.y-roof.bearing<.25){
      smallest=Math.min(smallest,p.y-roof.bearing);width++;
    }
  }
  assert(width>=6);bearing=Math.max(bearing,smallest);
}
console.log({timbers:timber.length,pegs:count,principal:principal.length,largestSeatGap:+bearing.toFixed(3),pairs});
