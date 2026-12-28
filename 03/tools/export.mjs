import {writeCharts,charts} from '../keylight.js';
import {writePatches} from '../receivers.js';
// Scene interchange in metres, linear sRGB, 32-bit little-endian components.
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {model as assembled} from './model.mjs';
import fs from 'node:fs';
import {createHash} from 'node:crypto';
const args=process.argv.slice(2);
const modes=['--base','--roots','--revised'];
const flags=args.filter(a=>modes.includes(a)),output=args.filter(a=>!modes.includes(a));
if(flags.length>1||output.length!==1)throw Error('export.mjs PATH|--hash [--base|--roots|--revised]');
const model=flags.length?assembled(flags[0]!=='--base',flags[0]==='--revised',false):assembled();
model.traverse(o=>{
  if(!o.isMesh)return;
  for(const k of ['position','normal','uv']){
    const data=o.geometry.attributes[k];
    if(data&&!data.array.every(Number.isFinite))throw Error('Invalid '+k+' in '+o.name+' under '+o.parent.name);
  }
});
const groups=compile(model);
const file=output[0]==='--hash'?null:fs.openSync(output[0],'wx');
const hash=createHash('sha256');
let count=0,tri=0;
function put(a){
  hash.update(a);
  if(file!==null){
    const b=Buffer.from(a.buffer,a.byteOffset,a.byteLength);
    let written=0;
    while(written<b.length){
      const n=fs.writeSync(file,b,written,b.length-written);
      if(!n)throw Error('Short write');
      written+=n;
    }
  }
}
put(new Uint32Array([groups.length]));
const labels={};
for(const {geometry:g,material:m} of groups){
  const n=g.attributes.position.count,t=g.index.count/3;
  count+=n;tri+=t;
  const f=m.userData;
  const deck=charts[f.finish]?.tag;
  const bright=f.probe==='lamp'||f.probe==='jade';
  const tag=m.transparent?0:f.finish==='seal'?19:f.finish==='brew'?15:f.finish==='vinyl'?14:f.finish==='engraving'||f.finish==='matBoard'?12:f.pileBed?11:f.finish==='oak'?10:deck?deck:f.bulb?8:bright?13:f.screen?7:f.writingSurface?2:f.nib?3:f.desk?4:f.journal?5:f.fine?6:1;
  labels[tag]=(labels[tag]||0)+n;
  const C=typeof f.albedo==='number'?new T.Color(f.albedo):m.color.clone();
  if(m.map&&C.getHex()===0xffffff)C.set(f.writingSurface?0xede9de:f.journal?0xe6d9c4:0xada395);
  if(f.kind==='metal')C.multiplyScalar(.36);
  put(new Uint32Array([n,t,tag]));
  put(new Float32Array(C.toArray()));
  put(g.attributes.position.array);put(g.attributes.normal.array);
  put(new Uint32Array(g.index.array));
}
writePatches(put);writeCharts(put);
if(file!==null)fs.closeSync(file);
console.log({sha256:hash.digest('hex'),batches:groups.length,vertices:count,triangles:tri,labels});
