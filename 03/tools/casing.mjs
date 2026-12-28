// Small fixture, no browser. Identify the exact isolated cased mesh in
// the supplied room export. Read just its transport bytes. For an
// independent wall measurement, intersect the normal with inner triangles.
import assert from 'node:assert/strict';
import {openSync,readSync,closeSync} from 'node:fs';
import {createHash} from 'node:crypto';
import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {lamp} from '../objects/lamp.js';
import {group} from '../forms.js';
import {casing} from '../casing.js';

const room=new T.Group();
lamp(group(room,'Banker',-830,770,-1420),mat);
room.updateMatrixWorld(true);
const opal=room.getObjectByName('cased');
const shell=opal.geometry.clone().applyMatrix4(opal.matrixWorld);
const {position:p,normal:n,uv}=shell.attributes;
const hash=createHash('sha256'),I=shell.index.array;
const field=new Uint8Array(p.count*4);
for(const a of [new Uint32Array([p.count,I.length/3,13]),new Float32Array(new T.Color(opal.material.userData.albedo).toArray()),
               p.array,n.array,new Uint32Array(I)])hash.update(a);
const signature=hash.digest('hex');
const read=(fd,len,offset)=>{
  const b=Buffer.alloc(len);
  assert.equal(readSync(fd,b,0,len,offset),len);
  return b;
};
const [scene,light]=process.argv.slice(2);
if(scene&&light){
  const fd=openSync(scene,'r');
  let n=read(fd,4,0).readUInt32LE(0),head=4,base=0,found=0;
  while(n-->0){
    const h=read(fd,12,head);
    const count=h.readUInt32LE(0),tris=h.readUInt32LE(4),length=24+count*24+tris*12;
    if(count===p.count&&tris*3===I.length&&createHash('sha256').update(read(fd,length,head)).digest('hex')===signature){
      const q=openSync(light,'r');
      field.set(read(q,4*count,4*base));closeSync(q);found++;console.log({base});
    }
    base+=count;head+=length;
  }
  closeSync(fd);assert.equal(found,1);
}else if(scene||light)throw Error('Provide both scene and vertex lighting or neither');
else field.fill(140);
shell.setAttribute('bounce',new T.InterleavedBufferAttribute(new T.InterleavedBuffer(field,4),3,0,true));
function report(name,list){
  const m=list.length;
  assert(m&&list.every(Number.isFinite));
  list.sort((a,b)=>a-b);
  const q=t=>list[Math.floor((m-1)*t)].toFixed(4);
  console.log(name,m,[0,.05,.25,.5,.75,.95,1].map(q).join(' '));
}
console.time('opal');const stats=casing(shell);console.timeEnd('opal');
console.log({signature,vertices:p.count,...stats});
const {diffuser:f,diffuserSlope:s}=shell.attributes;
assert(f.array.every(Number.isFinite)&&s.array.every(Number.isFinite));
const indices=Array.from({length:p.count},(_,i)=>i);
const outer=indices.filter(i=>uv.getX(i)===1&&uv.getY(i)>-39);
const inner=indices.filter(i=>uv.getX(i)===0);
const front=outer.filter(i=>n.getZ(i)>.85&&Math.abs(1000*p.getX(i)+830)<85);
const rim=indices.filter(i=>uv.getX(i)>.5&&uv.getY(i)<-42);
for(const [name,set] of Object.entries({inner,front,outer,rim})){
  report(name+' green irradiance',set.map(i=>f.getY(i)));
  if(set!==inner)report(name+' thickness mm',set.map(i=>f.getW(i)));
}
if(!light){
  const v=.5*(2**(7*(140/255)**2)-1);
  const err=indices.map(i=>Math.abs(f.getY(i)-v));
  assert(Math.max(...err)<1e-5,'constant illumination changed');
}
const v=indices.map(i=>new T.Vector3().fromBufferAttribute(p,i));
const sample=new T.Vector3(),ray=new T.Ray();
const innerFaces=[];
for(let k=0;k<I.length;k+=3){
  if(Math.max(uv.getX(I[k]),uv.getX(I[k+1]),uv.getX(I[k+2]))>.15)continue;
  innerFaces.push([v[I[k]],v[I[k+1]],v[I[k+2]]]);
}
let missing=0;
const deviation=[];
for(let j=3;j<outer.length;j+=19){
  const i=outer[j];let mm=Infinity;
  ray.origin.copy(v[i]);ray.direction.fromBufferAttribute(n,i).normalize().negate();
  for(const [a,b,c] of innerFaces){
    if(ray.intersectTriangle(a,b,c,false,sample))mm=Math.min(mm,1000*sample.distanceTo(v[i]));
  }
  if(mm>15){missing++;continue}
  deviation.push(Math.abs(f.getW(i)-mm));
}
report('absolute error mm',deviation);console.log({missing});
assert(deviation.length>150);
assert(deviation[Math.floor(.95*deviation.length)]<.55);
console.time('finer');casing(shell,2.75);console.timeEnd('finer');
const diff=outer.map(i=>Math.abs(shell.attributes.diffuser.getY(i)-f.getY(i))/Math.max(.25,f.getY(i)));
report('relative green vs finer quadrature',diff);
assert(diff[Math.floor(.95*diff.length)]<.035);
