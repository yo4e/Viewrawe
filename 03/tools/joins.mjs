// Topological checks on the same indexed mesh used to bake and render.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {kiln} from '../objects/kiln.js';
export function check(g,chi){
  const {position:p,normal:n}=g.attributes;
  for(const item of Object.values(g.attributes))assert.ok(item.array.every(Number.isFinite));
  const e=new Map(),dups=[],I=g.index.array;
  let volume=0,area=0,sliver=0,reversed=0;
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),N=a.clone(),d=a.clone();
  for(let k=0;k<I.length;k+=3){
    for(let j=0;j<3;j++){
      const u=I[k+j],v=I[k+(j+1)%3];
      const key=Math.min(u,v)*p.count+Math.max(u,v);
      const list=e.get(key)??[];
      list.push(u<v?1:-1);e.set(key,list);
    }
    a.fromBufferAttribute(p,I[k]);b.fromBufferAttribute(p,I[k+1]);c.fromBufferAttribute(p,I[k+2]);
    volume+=a.dot(d.crossVectors(b,c))/6;
    d.crossVectors(b.sub(a),c.sub(a));
    area+=d.length()/2;
    if(d.lengthSq()<1e-24)sliver++;
    N.fromBufferAttribute(n,I[k]);
    N.add(a.fromBufferAttribute(n,I[k+1])).add(a.fromBufferAttribute(n,I[k+2]));
    if(N.dot(d)<0){reversed++;console.log(k, a.fromBufferAttribute(p,I[k]).multiplyScalar(1000).toArray().map(x=>x.toFixed(2)))}
  }
  for(const [id,l] of e)if(l.length!==2||l[0]+l[1]!==0)dups.push(id);
  const actual=p.count-e.size+I.length/3;
  const result={vertices:p.count,faces:I.length/3,open:dups.length,reversed,sliver,chi:actual,cc:+(volume*1e6).toFixed(2),cm2:+(area*1e4).toFixed(2)};
  console.log(result);
  assert.equal(dups.length,0);assert.equal(sliver,0);assert.equal(reversed,0);
  assert.equal(actual,chi);assert.ok(volume>0);return result;
}
const root=new T.Group();
kiln(root,(kind,color,o)=>new T.MeshStandardMaterial({color,...o}));
check(root.getObjectByName('stoneware').geometry,0);
check(root.getObjectByName('cork').geometry,2);
import {keyboard} from '../objects/keyboard.js';
const laptop=new T.Group();
const raw=(kind,color,o)=>new T.MeshStandardMaterial({color,...o});
keyboard(laptop,raw);
check(laptop.getObjectByName('keytop').geometry,2*78);
check(laptop.getObjectByName('well').geometry,2-2*78);
import {shell} from '../objects/computer.js';
check(shell(),2);
import {glass} from '../objects/lamp.js';
check(glass(),2);
import {lens,rim} from '../objects/optic.js';
check(lens(),2);check(rim(),0);
import {spectacles} from '../objects/optic.js';
const frames=new T.Group();spectacles(frames,raw);frames.updateMatrixWorld(true);
const wires=frames.children.filter(o=>o.geometry?.isTubeGeometry||o.geometry?.type==='TubeGeometry');
const sleeves=frames.children.filter(o=>o.name==='acetate');
const touch=[];
frames.traverse(o=>{
  if(o.isMesh&&['pad','acetate'].includes(o.material.userData.finish)){
    const box=new T.Box3().setFromObject(o,true);
    touch.push(box.min.y*1000);
    assert.ok(Math.abs(box.min.y)<.00001,'contact within ten micrometres');
  }
});
assert.equal(touch.length,4);
assert.equal(wires.length,2);
assert.equal(sleeves.length,2);
for(let k=0;k<2;k++){
  // The wire end must be inside the winding, not just in its bounding box.
  const wire=wires[k],sleeve=sleeves[k];
  const end=wire.geometry.parameters.path.getPoint(1);
  const ray=new T.Ray(end,new T.Vector3(0,1,0));
  const g=sleeve.geometry,p=g.attributes.position;
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),h=a.clone();
  let crossings=0;
  for(let j=0;j<g.index.count;j+=3){
    a.fromBufferAttribute(p,g.index.getX(j));b.fromBufferAttribute(p,g.index.getX(j+1));
    c.fromBufferAttribute(p,g.index.getX(j+2));
    if(ray.intersectTriangle(a,b,c,false,h))crossings++;
  }
  assert.equal(crossings%2,1,'wire seated in earpiece');
  check(g,2);
}
console.log({coverContactMM:touch.map(v=>+v.toFixed(4)),seated:2});
import {panel} from '../objects/joinery.js';
import {drop,escutcheon,pulls,slottedScrew} from '../objects/brasses.js';
check(panel(829,96,true),0);
check(panel(399,153,false),2);
check(escutcheon(),0);
check(drop(),2);
const brass=new T.Group();
const kit=pulls(raw);
for(const r of [2.11,1.51]){
  const screw=slottedScrew(brass,kit.a,0,0,0,.48,r);
  check(screw.children[0].geometry,2);
}
import {noise} from '../matter.js';
import {rnd} from '../forms.js';
const grain=noise(rnd(213),256);
for(const [a,b] of [[8,8],[16,128],[32,32],[128,256],[11,11]]){
  for(const x of [.321,0,-.129])for(const y of [-.3,.42,0]){
    const base=grain(x,y,a,b);
    assert.ok(Math.abs(base-grain(x+a,y,a,b))<1e-12);
    assert.ok(Math.abs(base-grain(x,y+b,a,b))<1e-12);
  }
}
console.log('Wood/foam lattice wrap OK');
import {bindery,bounds,shelve} from '../objects/volumes.js';
const shelf=new T.Group(),volumes=bindery(raw);
for(const near of [false,true]){
  const b=volumes.volume(shelf,5,4,32,243,136,near);
  for(const o of b.children)check(o.geometry,2);
  const xyz=bounds(b);
  assert.ok(Math.abs(xyz[1][1]-243)<.01&&Math.abs(xyz[0][2]+136)<.01);
  for(const z of [0,Math.PI/2,-.23]){
    shelve(b,0,12,-84,z,.073);
    assert.ok(Math.abs(bounds(b)[0][1]-12)<.001);
  }
}
import {packet,wax,face} from '../objects/papers.js';
check(packet(212,111,2.6,11,0,0,.056,1.7),2);
check(wax(),2);
for(const close of [true,false])check(face(187,103,19.4,-2,6,-.029,close),2);
import {surround} from '../objects/labels.js';
check(surround(),0);
import {cradle,cushion,track,circuit,seam,threads,piping} from '../objects/saddle.js';
check(cradle(),2);check(cushion(),2);
assert.deepEqual(track(0),track(circuit));
check(threads(),2*seam.stitches);check(piping(),0);
import {writer} from '../objects/writer.js';
const deskChair=new T.Group();writer(deskChair,raw);
const swept=deskChair.children.filter(o=>o.material?.userData.finish==='bent');
for(const o of swept){
  console.log(o.name);check(o.geometry,2);
}
assert.equal(swept.filter(o=>o.name==='Baluster').length,7);

import {comb} from '../objects/comb.js';
check(comb(),2);
