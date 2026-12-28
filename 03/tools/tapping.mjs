import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {fingering,strokes} from '../fingering.js';
import {keyboard} from '../objects/keyboard.js';
import {mat} from './model.mjs';
const root=new T.Group();
keyboard(root,mat);
const groups=compile(root);
const keys=strokes(),cells=new Set();
let tris=0,vertices=0;
fingering(groups);
let mis=0,past=0,dist=0;
for(const {geometry:g,material:m} of groups){
  if(m.userData.finish!=='keytop')continue;
  const frame=g.attributes.fingertip;
  const a=g.attributes.position,id=g.index.array;
  for(let i=0;i<id.length;i+=3){
    assert.equal(frame.getZ(id[i]),frame.getZ(id[i+1]));
    assert.equal(frame.getZ(id[i]),frame.getZ(id[i+2]));
    tris++;
  }
  for(let i=0;i<a.count;i++){
    const k=frame.getZ(i)-1;cells.add(k);
    assert.ok(keys[k]);vertices++;
    const {x,z,w,d}=keys[k];
    assert.ok(Math.abs(a.getX(i)*1000-x)<=.5*w+.0001);
    assert.ok(Math.abs(a.getZ(i)*1000-z)<=.5*d+.0001);
    assert.ok(Math.abs(frame.getX(i)*.01-x)<.5*w-2);
    assert.ok(Math.abs(frame.getY(i)*.01-z)<.5*d-1);
  }
}
assert.equal(keys.length,78);assert.equal(cells.size,78);
for(const {x,z,w,d,label} of keys){
  if(!label||w>19||d!==16)continue;
  const oldX=(x+138)%18.4-9.2,oldZ=(z+70.2)%18.2-9.1;
  const a=Math.hypot(oldX,oldZ);
  if(a>3)mis++;
  dist+=a;past++;
}
console.log({tris,vertices,keys:cells.size,aligned:cells.size,standard:past,over3:mis,mean:dist/past});
