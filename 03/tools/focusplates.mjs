// Optional PNG captures for inspecting convergence at native scale.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {views} from '../views.js';
const out=process.argv[2];
assert.ok(out,'Supply an existing output directory');
const keys=process.argv.slice(3);
const W=1280,H=800;
await studio(async page=>{
  for(const key of keys)for(const [name,variant,policy]of [['spiral',0,0],['joint',1,2],['each',1,1]]){
    const result=await page.evaluate(async({pose,variant,policy,W,H})=>{
      const T=await import('./vendor/three.module.js');
      const {world,film}=lab,c=world.camera,r=film.r;
      c.position.fromArray(pose);c.lookAt(...pose.slice(3,6));c.fov=pose[6];c.updateMatrixWorld();
      world.focusPoint=pose[7]?new T.Vector3(...pose[7]):null;
      film.precision=0;film.quadrature=variant;world.state.freshEye.value=1;
      film.expose(W,H,0,false);
      world.state.freshEye.value=policy;
      const crops=[];
      let stat;
      for(let i=0;i<24;i++){
        stat=film.expose(W,H,i,true,24);
        if(i===3||i===23)crops.push([i+1,r.domElement.toDataURL()]);
      }
      return {crops,passes:stat.sequence.passes};
    },{pose:views[key][1],variant,policy,W,H});
    for(const [n,u] of result.crops){
      await fs.writeFile(out+'/iris-'+key+'-'+name+'-'+n+'.png',Buffer.from(u.split(',')[1],'base64'));
    }
    console.log(key,name,result.passes);
  }
},W,H);
