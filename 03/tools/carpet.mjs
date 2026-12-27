import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {readFileSync} from 'node:fs';
import {strandNodes as N,arc} from '../objects/warp.js';
import {heights} from './sole.mjs';
import {boards} from '../objects/boards.js';
import {carpet} from '../objects/medallion.js';
import {check} from './solid.mjs';

const raw=(kind,color,options={})=>new T.MeshStandardMaterial({color,...options});
const root=new T.Group();
boards(root,raw);
const floor=heights(root.getObjectByName('Waxed oak').children.filter(o=>o.name.startsWith('Floorboard')));
const file=readFileSync(new URL('../warp.bin',import.meta.url));
const {g}=carpet(root,raw,{},new Int16Array(file.buffer,file.byteOffset,file.length/2));
const tail=g.getObjectByName('flax');
const p=tail.geometry.attributes.position;
const deltas=[],ends=[];
const B=arc*N+2;
for(let k=0;k<p.count;k+=B){
  let lowest=Infinity,tip;
  for(let h=0;h<N;h++){
    let y=Infinity;
    for(let i=k+arc*h;i<k+arc*h+arc;i++){
      const x=1000*p.getX(i),z=1000*p.getZ(i);
      y=Math.min(y,1000*p.getY(i)-floor(x,z));
    }
    lowest=Math.min(lowest,y);tip=y;
  }
  deltas.push(lowest);ends.push(tip);
}
function summary(a){
  a=a.slice().sort((x,y)=>x-y);
  return [0,.05,.5,.95,1].map(t=>+a[Math.round((a.length-1)*t)].toFixed(3));
}
console.log({strands:deltas.length,closest:summary(deltas),tips:summary(ends.filter(Number.isFinite)),tipsAtSeams:ends.filter(d=>!isFinite(d)).length,clear:deltas.filter(x=>x>.032).length,
  entered:deltas.filter(x=>x<-.1).length});
const over=heights([tail],3);
const airborne=[];
for(const [j,d] of deltas.entries())if(d>.032){
  let min=Infinity;
  const k=j*B;
  for(let i=k;i<k+B-2;i++){
    const x=1000*p.getX(i),z=1000*p.getZ(i);
    const y=over(x,z,id=>id<k||id>=k+B,p.getY(i)*1000+.153);
    min=Math.min(min,1000*p.getY(i)-y);
  }
  airborne.push([j,+d.toFixed(3),+min.toFixed(3)]);
}
const supported=airborne.filter(([,d])=>d>.05);
assert(supported.every(([,d,gap])=>Math.abs(gap)<.15));
assert(Math.min(...deltas)>-.023);
console.log({atFloor:deltas.filter(d=>d<=.05).length,overAnother:supported.length});
check(tail.geometry,2*deltas.length);

check(g.getObjectByName('sideBraid').geometry,4);

// A constant encoded radiance of 0.25 also catches reading RGBA as RGB.
const {splitRoots}=await import('../fray.js');
const test=new Uint8Array(p.count*4);test.fill(64);for(let i=3;i<test.length;i+=4)test[i]=231;
const rgba=new T.InterleavedBuffer(test,4);
tail.geometry.setAttribute('bounce',new T.InterleavedBufferAttribute(rgba,3,0,true));
const roots=splitRoots(tail);
assert.equal(roots.length,deltas.length);
for(const {values:v} of roots){
  const tangent=new T.Vector3().fromArray(v,4),up=new T.Vector3().fromArray(v,8);
  assert(Math.abs(tangent.dot(up))<.0006);
  assert(Math.abs(v[12]-(64/255)**2*4*tail.material.color.r*2.89)<.00001);
}
