import * as T from '../../vendor/three.module.js';
import {check} from './solid.mjs';
import {inside,hits,soup} from './overlap.mjs';
import assert from 'node:assert/strict';
import {cushions} from '../objects/cushions.js';

const g=new T.Group(),m=new T.MeshStandardMaterial();
cushions(g,{face:m,side:m,button:m,cord:m});
const errors=[];
for(const o of g.children){
  console.log(o.name);
  const n=o.name==='Seat cushion | welt'||o.name==='Back cushion | welt'?0:o.name.endsWith(' | welt')?0:2;
  try{check(o.geometry,n)}
  catch(e){errors.push(o.name+': '+e.message)}
}
const seat=g.getObjectByName('Seat cushion'),back=g.getObjectByName('Back cushion');
for(const o of g.children.filter(o=>o.name==='Covered button')){
  const {vertices}=soup(o),uv=o.geometry.attributes.uv;
  const crown=vertices.filter((v,i)=>uv.getY(i)>=7);
  const intrusions=crown.filter(v=>inside(v,back));
  const shaft=vertices.filter((v,i)=>uv.getY(i)<-3.);
  const missed=shaft.filter(v=>!inside(v,back));
  console.log('crown and shank',crown.length,shaft.length,'wrong',intrusions.length,missed.length);
  if(intrusions.length||missed.length||!hits(o,back))errors.push('button');
}
for(const target of [seat,back]){
  for(const p of ['Left arm','Right arm',target===seat?'Foot boxing':'Frame back']){
    if(!hits(target,g.getObjectByName(p)))errors.push(target.name+' loose from '+p);
  }
}
if(!hits(seat,back))errors.push('back not supported');
for(const o of g.children.filter(o=>o.name==='Arm welt')){
  const a=soup(o).vertices,side=a[0].x<0?'Left arm':'Right arm';
  const arm=g.getObjectByName(side);
  const rolled=g.getObjectByName(side+' | welt');
  const end=inside(a.at(-1),rolled),start=inside(a.at(-2),arm);
  console.log('Bury both ends',side,start,end);
  if(!end||!start)errors.push(side+' exposed cord');
}
const eave=new T.Box3();
g.position.set(1.16,0,-.26);g.rotation.y=-.62;g.updateMatrixWorld(true);
g.traverse(o=>{
  if(!o.geometry)return;
  const p=o.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    if(v.y>.851)eave.expandByPoint(v);
  }
});
console.log('Wall plate margin',1751-eave.max.x*1000);
if(eave.max.x>1.751)errors.push('conflict with eave');
assert.deepEqual(errors,[]);
