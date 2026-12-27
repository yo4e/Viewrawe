import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {plaster,skirting,lights} from '../objects/shell.js';
import {roof,timbers} from '../objects/timber.js';
import {hits} from './overlap.mjs';
import {check} from './solid.mjs';
const g=new T.Group(),raw=(kind,color,params)=>new T.MeshStandardMaterial({color,...params});
const walls=plaster(g,raw),trim=skirting(g,raw);
const {products}=timbers(g,raw);
const map=new Map(),coords=[],edge=new Map();
let faces=0;
function point(p,i){
  const x=new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000);
  const k=x.toArray().map(v=>Math.round(v*1000)).join();
  if(!map.has(k)){map.set(k,coords.length);coords.push(x)}
  return map.get(k);
}
function register(i,j){
  const a=Math.min(i,j),b=Math.max(i,j);
  const k=a*100000+b;
  if(edge.has(k)){
    const e=edge.get(k);
    assert.equal(e.count,1);assert.equal(e.i,j);e.count++;
  }else edge.set(k,{i,j,count:1});
}
for(const o of walls){
  const {index,attributes:{position:p,normal:n}}=o.geometry;
  for(let i=0;i<p.count;i++){
    const a=new T.Vector3().fromBufferAttribute(n,i);
    const d=new T.Vector3(0,1,0).sub(new T.Vector3().fromBufferAttribute(p,i));
    assert(a.dot(d)>.5);
  }
  for(let q=0;q<index.count;q+=3){
    const v=[0,1,2].map(j=>point(p,index.array[q+j]));
    for(let j=0;j<3;j++)register(v[j],v[(j+1)%3]);
    faces++;
  }
}
// Remove only the floor opening and the two window loops. The remaining
// room envelope must meet at every edge, including where it slopes.
const border=Array.from(edge.values()).filter(t=>t.count===1);
const on=(x,y)=>Math.abs(x-y)<.001;
const perimeter=[0,0,0];
for(const k of border){
  const a=coords[k.i],b=coords[k.j],q=a.clone().lerp(b,.5);
  if(on(q.y,0))perimeter[0]+=a.distanceTo(b);
  else{
    const i=lights.findIndex(l=>on(q.z,l.z)&&(on(q.x,l.x0)||on(q.x,l.x1)||on(q.y,l.y0)||on(q.y,l.y1)));
    assert(i>=0,'Unsealed at '+q.toArray().join());perimeter[1+i]+=a.distanceTo(b);
  }
}
const expected=[2*(roof.width*2+roof.back-roof.front),...lights.map(l=>2*(l.x1-l.x0+l.y1-l.y0))];
assert.deepEqual(perimeter.map(Math.round),expected);
assert.equal(coords.length-edge.size+faces,-1);
for(const [i,a] of trim.entries()){
  check(a.geometry,2,true);
  for(const b of trim.slice(i+1))assert(!hits(a,b),a.name+' and '+b.name);
  for(const {body} of products)assert(!hits(a,body),a.name+' and '+body.name);
}
console.log({faces,vertices:coords.length,boundaries:perimeter.map(Math.round),lengths:trim.length});
