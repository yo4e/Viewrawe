// Translate one physical pixel over eight equal intervals. Compare moving
// samples to the 24-sample render at *each* position with the lens closed.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
const reference=process.argv.includes('--integrate');
const poses={
  title:[.123,.934,-1.516,.151,.942,-1.57,27],
  press:[.149,.89,-1.494,.152,.872,-1.569,27],
  row:[.233,.88,-1.416,.169,.872,-1.568,29],
  stack:[.24,.91,-1.352,.198,.916,-1.57,37],
  far:[.21,1.035,-1.049,.182,.91,-1.57,26]
};
await studio(async page=>{
  const report=await page.evaluate(async ({poses,reference})=>{
    const T=await import('./vendor/three.module.js');
    const {film,world}=lab;
    const r=film.r,c=world.camera,W=368,H=230;
    film.lens=false;film.U.contact.value=0;film.U.horizon.value=0;film.U.autoEV.value=0;
    if(!film.hdr)throw Error('Expected half float');
    const bits=new Uint16Array(W*H*4),half=new Float32Array(65536);
    for(let i=0;i<31744;i++)half[i]=T.DataUtils.fromHalfFloat(i);
    const map=world.scene.children.find(o=>o.material?.userData.finish==='binding').material.map;
    const raw=map.clone();raw.minFilter=T.LinearFilter;
    raw.generateMipmaps=false;raw.anisotropy=1;raw.needsUpdate=true;
    const bindings=world.scene.children.filter(o=>o.material?.userData.finish==='binding');
    const select=t=>{for(const {material} of bindings)material.map=t};
    const data=[];
    const measure=count=>{
      for(let j=0;j<count;j++)film.expose(W,H,j,count>1,count);
      r.readRenderTargetPixels(film.sum,0,0,W,H,bits);
      const v=new Float32Array(W*H);
      for(let i=0;i<v.length;i++){
        const k=4*i;
        const l=(.2126*half[bits[k]]+.7152*half[bits[k+1]]+.0722*half[bits[k+2]])/count;
        v[i]=Math.sqrt(l);
      }
      return v;
    };
    for(const [key,p]of Object.entries(poses)){
      c.position.fromArray(p);c.lookAt(...p.slice(3,6));c.fov=p[6];c.updateMatrixWorld();
      const trial=[0,1].map(()=>({error:0,change:0,n:0,m:0,worst:0}));
      for(let step=0;step<=8;step++){
        c.setViewOffset(W,H,step/8,0,W,H);
        // Compare to normal settling, or integrate 96 unfiltered rays
        // when --integrate is set. Temporal comparisons
        // remove the motion of the reference, not the camera motion.
        select(reference?raw:map);
        const ref=measure(reference?96:24);
        for(const [index,test] of trial.entries()){
          select(index?map:raw);
          const v=measure(1);
          const e=new Float32Array(W*H);
          for(let j=35;j<H-35;j++)for(let i=63;i<W-63;i++){
            const k=i+W*j;
            e[k]=v[k]-ref[k];
            test.error+=e[k]*e[k];test.n++;
            if(step){
              test.change+=(e[k]-test.previous[k])**2;test.m++;
              test.worst=Math.max(test.worst,Math.abs(e[k]-test.previous[k]));
            }
          }
          test.previous=e;
        }
      }
      c.clearViewOffset();
      data.push({key,n:trial[0].n,tests:trial.map(q=>[
        Math.sqrt(q.error/q.n),Math.sqrt(q.change/q.m),q.worst
      ].map(k=>+k.toFixed(7)))});
    }
    select(map);raw.dispose();return data;
  },{poses,reference});
  for(const {key,n,tests} of report){
    console.log(key,n,...tests);
    assert.ok(tests.flat().every(Number.isFinite));
  }
},368,230);
