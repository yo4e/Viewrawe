// Independent nearest-triangle check. Ray queries use immutable source
// triangles, including sheets of glass for one of the two tests. Requiring
// retention of both hits catches a proxy accidentally standing in for glass.
import * as T from '../../vendor/three.module.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {model} from './model.mjs';
import {compile} from '../../src/cluster.js';
import {views,sections} from '../views.js';
import {survey} from '../survey.js';
import {screening} from '../screening.js';
const groups=compile(model()),guide=survey(groups);
const bytes=fs.readFileSync(new URL('../shields.bin',import.meta.url));
const cut=screening(guide,bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
const c=new T.PerspectiveCamera(48,1.6,.0055,32),P=new T.Matrix4(),f=new T.Frustum();
let seed=18870943,tests=0,rays=0,hits=0,near=0,inside=0,glass=0,skipped=0,corner=0;
const range=(a,b)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)*2**-32);
const view=new T.Vector3(),d=new T.Vector3();
function check(x,y,pane){
  rays++;
  d.set(x,y,.25).unproject(c).sub(c.position).normalize();
  const t=view.dot(d);
  const hit=guide.hit(c.position,d,c.near/t,c.far/t,pane);
  if(!hit)return;
  hits++;
  if(Math.abs(x)===1&&Math.abs(y)===1)corner++;
  if(hit.object.material.transparent)glass++;
  const {object:o,faceIndex:j}=hit;
  const g=o.geometry,a=g.userData.fullIndex,b=g.index.array;
  const end=Math.min(b.length,g.drawRange.start+g.drawRange.count);
  const miss='view '+tests+' ray '+rays+' '+(o.material.userData.finish||o.name)+' triangle '+j;
  assert.ok(o.visible,miss);
  let i=g.drawRange.start;
  while((i=b.indexOf(a[3*j],i))>=0&&i<end){
    if(!(i%3)&&a[3*j+1]===b[i+1]&&a[3*j+2]===b[i+2])return;
    i++;
  }
  assert.fail(miss);
}
function examine(aspect,close=false){
  c.aspect=aspect;c.updateProjectionMatrix();c.updateMatrixWorld();
  c.getWorldDirection(view);
  f.setFromProjectionMatrix(P.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
  cut(f,true,c.position);
  skipped+=cut.stats.occluded;
  tests++;
  for(const x of [-1,0,1])for(const y of [-1,0,1]){
    check(x,y,true);check(x,y,false);
  }
  for(let k=0;k<(close?4:10);k++)check(range(-1,1),range(-1,1),!!(k%2));
}
for(const key of Object.values(sections).flat())for(const mobile of [false,true]){
  const q=views[key][mobile?2:1];
  c.position.fromArray(q);c.lookAt(...q.slice(3,6));c.fov=q[6];
  examine(mobile?191/349:1.6);
}
// Cameras very close to and within a potential occluder. The whole source
// solid must be clear of the near plane, or its panels are ineligible.
for(const [i,q] of cut.shield.all.entries()){
  const offset=[0,.003,.019,.054][i%4];
  c.position.copy(q.p).addScaledVector(q.normal,offset);
  c.fov=range(22,89);c.lookAt(q.p.clone().addScaledVector(q.normal,-1));
  examine(range(.35,2.1),true);
  if(offset===0)inside++;
  if(offset<c.near){near++;assert.ok(!cut.shield.chosen.includes(q))}
}
console.log({tests,near,inside,rays,hits,corner,glass,skipped});
