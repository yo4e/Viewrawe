import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {anchor,pivot,swing,lensRadius} from '../swing.js';
import {survey} from '../survey.js';
let seed=13579;
const next=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)*2**-32;
let error=0,total=0;
const c=new T.PerspectiveCamera(50,1,.0055,32),ray=new T.Raycaster();
for(let i=0;i<12000;i++){
  c.fov=14+66*next();c.aspect=.41+1.77*next();c.updateProjectionMatrix();
  const x=next()*2-1,y=next()*2-1;
  c.rotation.set(next()*1.7-.85,next()*6.28,0,'YXZ');c.updateMatrixWorld();
  ray.setFromCamera({x,y},c);
  const v=ray.ray.direction;
  c.fov/=1+next()*3;c.updateProjectionMatrix();
  const aim=anchor(v,x,y,c.fov,c.aspect);
  if(Math.abs(aim.pitch)>1.55)continue;
  c.rotation.set(aim.pitch,-aim.yaw,0,'YXZ');c.updateMatrixWorld();
  const p=v.clone().project(c);
  total++;error=Math.max(error,Math.hypot(p.x-x,p.y-y));
}
console.log({total,error});
assert.ok(total>11000&&error<1e-8);

const wall=new T.PlaneGeometry(.36,.22);
wall.rotateY(Math.PI/2);wall.translate(-.097,0,.18);
const g=survey([new T.Mesh(wall)]);
c.position.set(0,0,.22);c.rotation.set(0,0,0,'YXZ');c.updateMatrixWorld();
const point=new T.Vector3(.008,.012,0),orbit=pivot(c,point);
const init=point.clone().project(c);
const move=swing(c,g,orbit,0,0,1.49,.032);
assert.ok(move.progress>.19&&move.progress<.42);
assert.ok(!g.close(move.position,lensRadius(c)));
c.position.copy(move.position);c.rotation.set(move.pitch,-move.yaw,0,'YXZ');c.updateMatrixWorld();
assert.ok(init.distanceTo(point.clone().project(c))<1e-10);
const away=swing(c,g,orbit,move.yaw,move.pitch,-move.yaw,-move.pitch);
console.log({stop:move.progress,reverse:away.progress,x:move.position.x});
assert.ok(away.progress>.999);
