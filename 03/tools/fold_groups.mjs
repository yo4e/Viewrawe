// Only the reading glasses, with the exact world transforms from scene.js.
// Identify the four changed batches and their five opaque neighbours.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {group} from '../forms.js';
import {flora} from '../objects/flora.js';
import {mat} from './model.mjs';
function batches(fold){
  const root=new T.Group(),top=group(root,'Desktop',0,770,0);
  flora(group(top,'Alpine flora',-831,0,-1136,.158),mat,fold);
  const glasses=root.getObjectByName('Reading glasses'),names=new Map();
  for(const id of ['optical','pad','Plaquette','Pad socket','Pad arm','Temple core','Tongue','Ferrule','acetate']){
    const o=glasses.getObjectByName(id);
    assert(!names.has(o.material));
    names.set(o.material,id.replace(' ','_').toLowerCase());
  }
  const list=[];
  for(const {geometry:g,material:m} of compile(root)){
    if(!names.has(m))continue;
    const data=m.userData;
    assert(data.fine&&!m.transparent&&typeof data.albedo==='number');
    const n=g.attributes.position.count,triangles=g.index.count/3;
    const C=new T.Color(data.albedo);
    if(data.kind==='metal')C.multiplyScalar(.36);
    const h=createHash('sha256');
    for(const a of [new Uint32Array([n,triangles,6]),new Float32Array(C.toArray()),
      g.attributes.position.array,g.attributes.normal.array,new Uint32Array(g.index.array)])h.update(a);
    list.push({object:'glasses',material:names.get(m),n,triangles,sha256:h.digest('hex')});
  }
  assert.equal(list.length,9);
  return list;
}
const before=batches(false),after=batches(true),same=(q,i)=>before[i].sha256===after[i].sha256;
const removed=before.filter((q,i)=>!same(q,i)),inserted=after.filter((q,i)=>!same(q,i)),relit=before.filter(same);
assert.deepEqual(removed.map(v=>v.material),['temple_core','tongue','ferrule','acetate']);
for(let j=0;j<before.length;j++){
  const {sha256:a,...left}=before[j],{sha256:b,...right}=after[j];
  assert.deepEqual(left,right);
}
const path=new URL('./fold_groups.json',import.meta.url),record={removed,inserted,relit};
if(process.argv.includes('--record'))writeFileSync(path,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
else assert.deepEqual(record,JSON.parse(readFileSync(path,'utf8')));
console.table(before.map(({material,n,triangles},i)=>({material,n,triangles,change:same(null,i)?'light':'shape + light'})));
