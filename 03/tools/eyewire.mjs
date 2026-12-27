import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {spectacles} from '../objects/optic.js';
import {segments,outline,front,back} from '../objects/panto.js';
import {tau} from '../forms.js';
import {mat} from './model.mjs';
import {check} from './solid.mjs';
import {hits,soup,inside,selfCross} from './overlap.mjs';

const frames=new T.Group();
spectacles(frames,mat);
frames.updateMatrixWorld(true);
const parts=[],pads=[],reading=[];
let count=0,examined=0;
frames.traverse(o=>{
  if(!o.isMesh)return;
  const box=new T.Box3().setFromObject(o,true),id=o.name;
  const chi=id==='optical'?-2:o.userData.annular?0:2;
  count+=check(o.geometry,chi,true).faces;
  assert.ok(!selfCross(o),id+' self intersection');
  if(id==='reader')reading.push(o);
  if(id==='pad'||id==='acetate')pads.push(1000*box.min.y);
  else assert.ok(1000*box.min.y>.5,id+' too close to book');
  for(const q of parts){
    if(!q.box.intersectsBox(box))continue;
    examined++;
    assert.ok(!hits(o,q.o),id+' through '+q.o.name);
    for(const [a,b] of [[o,q.o],[q.o,o]])assert.ok(!inside(soup(a).vertices[0],b),a.name+' embedded in '+b.name);
  }
  parts.push({o,box});
});
assert.equal(reading.length,2);
assert.equal(pads.length,4);
for(const y of pads)assert.ok(Math.abs(y-.006)<.0002);
function first(obj,line){
  let t=Infinity;
  const {tree}=soup(obj),temp=new T.Vector3();
  function visit(c){
    if(!line.intersectsBox(c.box))return;
    if(c.children){c.children.forEach(visit);return}
    for(const f of c.tris){
      if(line.intersectTriangle(f.a,f.b,f.c,false,temp))t=Math.min(t,temp.distanceTo(line.origin));
    }
  }
  visit(tree);
  return t;
}
const channel=frames.getObjectByName('optical');
const gap=[];
for(const glass of reading)for(let i=0;i<segments*4;i++){
  const [x,z]=outline((i+.125)*tau/(segments*4)),r=Math.hypot(x,z);
  const p=new T.Vector3(x,(front(r)+back(r))*.5,z).multiplyScalar(.001).applyMatrix4(glass.matrixWorld);
  const d=new T.Vector3(x,0,z).transformDirection(glass.matrixWorld);
  const line=new T.Ray(p.addScaledVector(d,-.00024),d);
  const lens=first(glass,line),rim=first(channel,line);
  assert.ok(lens>.00024&&lens<.0003);
  const clearance=1000*(rim-lens);
  assert.ok(clearance>.029&&clearance<.056,'clearance '+clearance);
  gap.push(clearance);
}
const depth=[];
for(const {o} of parts){
  const tip=o.userData.tip;
  if(!tip)continue;
  const geom=new T.Ray(tip.at.clone().multiplyScalar(.001),tip.d);
  const shellDepth=first(o,geom);
  const axis=parts.find(q=>q.o.name==='Temple core'&&q.o.userData.wire.end.x*tip.at.x>0).o;
  const rod=axis.userData.wire.end.clone().sub(tip.at);
  const seated=tip.d.dot(rod);
  assert.ok(rod.clone().cross(tip.d).length()<1e-8);
  const rest=1000*shellDepth-seated;
  assert.ok(seated>3&&rest>.36&&rest<.41);
  depth.push({seated,rest});
}
const mm=v=>+v.toFixed(5);
console.log({parts:parts.length,triangles:count,candidates:examined,contacts:pads.map(mm),
  radialSamples:gap.length,gap:[Math.min(...gap),Math.max(...gap)].map(mm),depth});
