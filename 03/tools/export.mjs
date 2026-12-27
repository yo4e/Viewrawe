import {writePatches} from '../receivers.js';
// Scene interchange in metres, linear sRGB, 32-bit little-endian components.
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {room} from '../scene.js';
import fs from 'node:fs';
const mat=(kind,color,options={})=>{
  const m=new T.MeshStandardMaterial({color,...options});
  m.userData.kind=kind;
  return m;
};
function data(name){
  const b=fs.readFileSync(new URL('../'+name+'.bin',import.meta.url));
  return new Int16Array(b.buffer,b.byteOffset,b.byteLength/2);
}
const model=room(mat,data('loom'),data('warp'));
model.traverse(o=>{
  if(!o.isMesh)return;
  for(const k of ['position','normal','uv']){
    const data=o.geometry.attributes[k];
    if(data&&!data.array.every(Number.isFinite))throw Error('Invalid '+k+' in '+o.name+' under '+o.parent.name);
  }
});
const groups=compile(model);
const file=fs.openSync(process.argv[2],'w');
let count=0,tri=0;
function put(a){fs.writeSync(file,a)}
put(new Uint32Array([groups.length]));
const labels={};
for(const {geometry:g,material:m} of groups){
  const n=g.attributes.position.count,t=g.index.count/3;
  count+=n;tri+=t;
  const f=m.userData;
  const deck=['chassis','well','keytop','touchpad'].includes(f.finish);
  const tag=m.transparent?0:f.finish==='engraving'||f.finish==='matBoard'?12:f.pileBed?11:f.finish==='oak'?10:deck?9:f.bulb?8:f.screen?7:f.writingSurface?2:f.nib?3:f.desk?4:f.journal?5:f.fine?6:1;
  labels[tag]=(labels[tag]||0)+n;
  const C=typeof f.albedo==='number'?new T.Color(f.albedo):m.color.clone();
  if(m.map&&C.getHex()===0xffffff)C.set(f.writingSurface?0xede9de:f.journal?0xe6d9c4:0xada395);
  if(f.kind==='metal')C.multiplyScalar(.36);
  put(new Uint32Array([n,t,tag]));
  put(new Float32Array(C.toArray()));
  put(g.attributes.position.array);put(g.attributes.normal.array);
  put(new Uint32Array(g.index.array));
}
writePatches(put);fs.closeSync(file);
console.log({batches:groups.length,vertices:count,triangles:tri,labels});
