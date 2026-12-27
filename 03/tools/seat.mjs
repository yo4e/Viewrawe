import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {writer} from '../objects/writer.js';
import {seam} from '../objects/saddle.js';
import {hits,inside,soup} from './overlap.mjs';
const g=new T.Group();
writer(g,(type,color,o)=>new T.MeshStandardMaterial({color,...o}));
const ch=g.children;
function joint(i,j,value=true){
  const found=hits(ch[i],ch[j]);
  if(found!==value)console.log('Failure',i,ch[i].name,j,ch[j].name,found);
  return found===value;
}
const ok=[];
for(let i=0;i<2;i++){
  const side=i*10,f=2+side,b=f+1;
  for(const a of [b,f]){
    for(const k of [9+side,10+side,30])ok.push(joint(a,k));
    ok.push(joint(a,31,false));
  }
  ok.push(joint(f,11),joint(b,21),joint(b,0),joint(b,1),joint(9+side,22));
  for(const k of [4,6]){
    // The brass/wood and felt/metal interfaces used to intersect.
    // These faces now meet in a recessed seat. See footings.mjs for gaps.
    ok.push(joint(k+side,k+1+side,false),joint(k+1+side,k===4?f:b,false));
  }
  const ends=soup(ch[1]).vertices.filter(p=>p.x*(i?1:-1)>.18948);
  const exposed=ends.filter(p=>!inside(p,ch[b]));
  console.log('Rail face',exposed.length,'outside of',ends.length);
  ok.push(!exposed.length);
  for(const j of [0,1]){
    const part=ch[j?b:f],points=soup(part).vertices;
    const top=Math.max(...points.map(p=>p.y));
    const tips=points.filter(p=>p.y>top-.0001);
    const misses=tips.filter(p=>!inside(p,ch[j?0:30]));
    console.log(part.name,'exposed top vertices',misses.length,'of',tips.length);
    ok.push(misses.length===0);
  }
}
for(let j=23;j<=29;j++)ok.push(joint(j,0),joint(j,1),joint(j,31,false));
for(const j of [10,11,20,21])ok.push(joint(j,30));
const all=soup(ch[33]).vertices;
const stride=all.length/seam.stitches;
let inlets=0,bad=0;
for(let i=0;i<seam.stitches;i++){
  for(const j of [stride-2,stride-1])inlets+=Number(inside(all[i*stride+j],ch[31]));
  if(inside(all[i*stride+7*5+1],ch[31]))bad++;
}
console.log({tests:ok.length,misses:ok.filter(v=>!v).length,inlets,bad});
assert.equal(inlets,2*seam.stitches);
assert.equal(bad,0);assert.ok(ok.every(Boolean));
