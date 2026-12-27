// Generate conservative quadrilaterals in the interior of a static
// closed mesh. These are ONLY for rejecting hidden draw ranges. Neither
// the triangle surface nor the light field is ever replaced by a proxy.
import * as T from '../../vendor/three.module.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {model} from './model.mjs';

const allowed=new Set(['crossband','walnut','entry','velour','saddle','bent',
  'buckram','die','cloth','textblock','leaves','anodized','chassis','binding',
  'wood','hewn','packet','matBoard','engraving']);
const V=T.Vector3;
const root=model(),records=[],tally={};
root.updateMatrixWorld(true);
const spare=.00023;
let attempts=0;
const collection=[];
root.traverse(o=>{
  if(!o.isMesh||o.material.transparent||!allowed.has(o.material.userData.finish))return;
  const g=o.geometry;
  if(!g.boundingBox)g.computeBoundingBox();
  const size=g.boundingBox.getSize(new V()).toArray();
  const [u,v,w]=[0,1,2].sort((a,b)=>size[b]-size[a]);
  if(size[u]*size[v]<.018||size[w]<.00085)return;
  collection.push({o,size,u,v,w});
});

// Weld texture seams for the edge test. Verify a coherent signed winding
// at the test point in unrounded coordinates as a separate condition.
function closed(o){
  const vertex=o.geometry.attributes.position,index=o.geometry.index?.array;
  const p=Array.from({length:vertex.count},(_,k)=>new V().fromBufferAttribute(vertex,k));
  const names=new Map(),edges=new Map(),faces=[];
  const key=p.map(v=>{
    const s=v.toArray().map(x=>Math.round(x*1.e7)).join(',');
    if(!names.has(s))names.set(s,names.size);
    return names.get(s);
  });
  const at=i=>index?index[i]:i;
  function add(a,b){
    const q=Math.min(a,b)*names.size+Math.max(a,b);
    edges.set(q,(edges.get(q)||0)+(a<b?1:-1));
  }
  for(let i=0;i<(index?.length||p.length);i+=3){
    const x=at(i),y=at(i+1),z=at(i+2),a=key[x],b=key[y],c=key[z];
    if(a===b||b===c||c===a)continue;
    add(a,b);add(b,c);add(c,a);
    faces.push(new T.Triangle(p[x],p[y],p[z]));
  }
  for(const d of edges.values())if(d!==0)return null;
  return faces;
}
const a=new V(),b=new V(),c=new V(),d=new V();
function winding(faces,x){
  let sum=0;
  for(const t of faces){
    a.subVectors(t.a,x).normalize();
    b.subVectors(t.b,x).normalize();
    c.subVectors(t.c,x).normalize();
    const det=d.crossVectors(b,c).dot(a);
    sum+=Math.atan2(det,1+a.dot(b)+b.dot(c)+c.dot(a));
  }
  return sum/(2*Math.PI);
}

for(const {o,size,u,v,w} of collection){
  const faces=closed(o);
  if(!faces)continue;
  const g=o.geometry,at=g.boundingBox.getCenter(new V());
  if(Math.abs(winding(faces,at)-1)>1.e-5)continue;
  // Triangle-vs-box SAT: reject even one touch of the enlarged slab.
  function tryFit(i,j){
    const h=new V().setComponent(i,.5*size[i]).setComponent(j,.5*size[j]);
    let lo=0,hi=1;
    for(let k=0;k<12;k++){
      const f=k===0?.987:(lo+hi)*.5;
      const r=h.clone().multiplyScalar(f).addScalar(spare);
      const bounds=new T.Box3(at.clone().sub(r),at.clone().add(r));
      attempts++;
      if(faces.some(t=>bounds.intersectsTriangle(t)))hi=f;
      else lo=f;
    }
    if(lo<.41||lo*lo*size[i]*size[j]<.012)return;
    const axis=k=>new V().setComponent(k,lo*.5*size[k]).applyMatrix3(new T.Matrix3().setFromMatrix4(o.matrixWorld));
    const point=at.clone().applyMatrix4(o.matrixWorld);
    const x=axis(i),y=axis(j);
    const box=g.boundingBox.clone().applyMatrix4(o.matrixWorld).expandByScalar(.00003);
    const kind=o.material.userData.finish;
    tally[kind]=(tally[kind]||0)+1;
    records.push([...point.toArray(),...x.toArray(),...y.toArray(),...box.min.toArray(),...box.max.toArray()]);
  }
  tryFit(u,v);
  if(size[w]>.19*size[v]){
    tryFit(u,w);
    if(size[v]*size[w]>.024)tryFit(v,w);
  }
}
const list=new Float32Array(records.flat());
assert.ok(list.every(Number.isFinite));
assert.ok(records.length>18);
console.log({objects:collection.length,planes:records.length,attempts,bytes:list.byteLength,tally});
const path=new URL('../shields.bin',import.meta.url);
if(process.argv.includes('--write'))fs.writeFileSync(path,list);
else assert.deepEqual(fs.readFileSync(path),Buffer.from(list.buffer));
