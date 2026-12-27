import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {survey} from '../survey.js';
import {views,sections} from '../views.js';
import {model} from './model.mjs';
import {pivot,swing,lensRadius} from '../swing.js';
const guide=survey(compile(model()));
let count=0,obstructed=0,minMove=1,checks=0,blocked=0;
const stops=[];
for(const [key,[,wide,phone]] of Object.entries(views)){
  for(const pose of [wide,phone]){
    const aspect=pose===wide?1.6:390/844,cam=new T.PerspectiveCamera(pose[6],aspect,.0055,32);
    cam.position.fromArray(pose);
    const [x,y,z,a,b,c]=pose;
    const yaw=Math.atan2(a-x,z-c),pitch=Math.atan2(b-y,Math.hypot(a-x,c-z));
    cam.rotation.set(pitch,-yaw,0,'YXZ');cam.updateMatrixWorld();
    const v=cam.getWorldDirection(new T.Vector3()),o=cam.position;
    const h=guide.hit(o,v,cam.near,cam.far);
    if(!h||guide.close(o,lensRadius(cam))){
      console.log(key,aspect,h?'too close':'no hit');
      obstructed++;
    }
    if(!h)continue;
    const orbit=pivot(cam,h.point);
    const original=h.point.clone().project(cam);
    for(const [dx,dy] of [[.26,0],[-.26,0],[0,.15],[0,-.15],[.34,-.075]]){
      const move=swing(cam,guide,orbit,yaw,pitch,dx,dy);
      if(move.progress<.99)blocked++;
      if(move.progress<.08)stops.push([key,aspect,dx,dy,move.progress]);
      minMove=Math.min(minMove,move.progress);
      const dest=cam.clone();dest.position.copy(move.position);
      dest.rotation.set(move.pitch,-move.yaw,0,'YXZ');
      dest.updateMatrixWorld();
      const error=original.distanceTo(h.point.clone().project(dest));
      assert.ok(error<1.e-6);
      if(move.progress>0)assert.ok(!guide.close(dest.position,lensRadius(dest)));
      checks++;
    }
    count++;
  }
}
console.log({count,obstructed,checks,blocked,minMove},stops.slice(0,10));
assert.ok(!obstructed&&count>=80&&checks>=400);
assert.equal(new Set(Object.values(sections).flat()).size,Object.values(sections).flat().length);
