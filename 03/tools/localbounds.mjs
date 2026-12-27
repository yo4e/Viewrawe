import * as T from '../../vendor/three.module.js';
import {glossyArea} from '../local.js';
import {rnd} from '../forms.js';
import assert from 'node:assert/strict';
const random=rnd(4431),camera=new T.PerspectiveCamera(),clip=new T.Matrix4(),frustum=new T.Frustum();
const p=new T.Vector3(),h=new T.Vector3(),d=new T.Vector3();
let visible=0,blank=0,max=0,test=0;
for(let i=0;i<240;i++){
  camera.fov=9+random()*81;camera.aspect=.413+random()*1.983;
  const H=.006+1.6*random()**2;
  camera.position.set(-1.39+random()*2.8,.77+H,random()*2.12-1.65);
  camera.lookAt(-1.22+random()*2.42,.38+random()*.94,-1.742+random()*.912);
  camera.updateMatrixWorld();camera.updateProjectionMatrix();
  frustum.setFromProjectionMatrix(clip.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse));
  const window=glossyArea(frustum,camera,1100,770);
  if(!window){blank++;continue}
  const {left,bottom,w,h:height}=window;
  for(let k=0;k<2000;k++){
    p.set(-1.02+1.46*random(),.77,-1.74+random()*.8);
    if(!frustum.containsPoint(p))continue;
    visible++;
    assert.ok(p.x>=left&&p.x<=left+w&&p.z>=bottom&&p.z<=bottom+height);
    d.set(random()-.5,.14+random(),random()-.5).normalize();
    const band=.438,y=random()*band;
    h.copy(p).addScaledVector(d,y/d.y);
    const z=y*(H+band)/(band*(H+y));
    const reach=H*band/(H+band);
    for(const t of ['x','z']){
      const eye=camera.position[t];
      const full=eye+(h[t]-eye)*H/(H+y);
      const slide=p[t]+z*reach*(d[t]/d.y-(p[t]-eye)/H);
      max=Math.max(max,Math.abs(full-slide));test++;
    }
  }
}
console.log({visible,test,blank,max});
assert.ok(max<1e-12&&visible>30000&&blank>10);
