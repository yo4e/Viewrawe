import * as T from '../../vendor/three.module.js';
import {check} from './solid.mjs';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {cushions} from '../objects/cushions.js';
import {weft} from '../objects/weft.js';
import {knit} from '../objects/stitch.js';
import {hits} from './overlap.mjs';

const m=new T.MeshStandardMaterial(),sofa=new T.Group();
cushions(sofa,{face:m,side:m,cord:m,button:m});
const bytes=readFileSync(new URL('../loom.bin',import.meta.url));
const fabric=new T.Group();
const {cols,rows,surface,sample}=weft(fabric,(_,color,options)=>new T.MeshStandardMaterial({color,...options}),
  new Int16Array(bytes.buffer,bytes.byteOffset,bytes.length/2));
const errors=[];
const get=(i,j)=>sample(i,j).p;
let minArea=1,minAltitude=1000;
for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
  const p=get(i,j);
  minAltitude=Math.min(p.y,minAltitude);
  const a=i+1<cols&&get(i+1,j).sub(p);
  const b=j+1<rows&&get(i,j+1).sub(p);
  if(a)errors.push(Math.abs(a.length()/knit.w-1));
  if(b)errors.push(Math.abs(b.length()/knit.c-1));
  if(a&&b)minArea=Math.min(minArea,a.cross(b).length()/(knit.c*knit.w));
}
errors.sort((a,b)=>a-b);
console.log({edges:errors.length,median:errors[Math.floor(errors.length/2)],p95:errors[Math.floor(.95*errors.length)],
  peak:errors.at(-1),minArea,minAltitude});
assert(errors.at(-1)<.069&&minArea>.721);
let count=0;
for(const [i,o] of [new T.Mesh(surface,m),...fabric.children].entries()){
  for(const cushion of sofa.children){
    const a=hits(o,cushion,true);
    if(a.length)console.log(i,o.name,cushion.name,a.length,a.slice(0,7));
    count+=a.length;
  }
}
console.log({intersectionCount:count});
assert.equal(count,0);
for(const [i,chi] of [[2,8],[3,2632],[4,2064]]){
  check(fabric.children[i].geometry,chi);
}
