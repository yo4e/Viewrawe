// Accumulation in isolation. Read back the *same* half-float rays used
// by the integrator, with the contact term disabled. The CPU reference
// sums them in binary64 and applies the identical per-channel ceiling.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {views} from '../views.js';
const keys=process.argv.slice(2);
if(!keys.length)keys.push('tip','seam','coffee','brass','seal','stitched');
const W=448,H=280;
await studio(async page=>{
  for(const key of keys){
    const result=await page.evaluate(async({q,W,H})=>{
      const T=await import('./vendor/three.module.js');
      const {film,world}=lab,r=film.r,c=world.camera;
      c.position.fromArray(q);c.lookAt(...q.slice(3,6));c.fov=q[6];c.updateMatrixWorld();
      world.focusPoint=q[7]?new T.Vector3(...q[7]):null;
      if(!film.hdr)throw Error('Expected FP16 targets');
      film.present.visible=false;film.U.contact.value=0;
      const half=new Float32Array(65536);
      for(let j=0;j<65536;j++)half[j]=T.DataUtils.fromHalfFloat(j);
      const data=new Uint16Array(W*H*4),fp=new Float32Array(data.length);
      const rows=[];
      function draw(mode){
        const total=new Float64Array(data.length);
        film.precision=mode;film.expose(W,H);
        for(let i=0;i<48;i++){
          const n=i+1;
          film.expose(W,H,i,true,48);
          r.readRenderTargetPixels(film.image,0,0,W,H,data);
          for(let j=0;j<data.length;j++)total[j]+=Math.min(14,half[data[j]]);
          if(![2,4,8,14,24,48].includes(n))continue;
          const full=film.sum.texture.type===T.FloatType;
          r.readRenderTargetPixels(film.sum,0,0,W,H,full?fp:data);
          let e=0,y=0,bias=0,mean=0,peak=0;
          const count=W*H*3;
          for(let j=0;j<data.length;j++){
            if(j%4===3)continue;
            const a=total[j]/n,b=(full?fp[j]:half[data[j]])/n;
            e+=(a-b)**2;y+=(Math.sqrt(Math.max(0,a))-Math.sqrt(Math.max(0,b)))**2;
            bias+=b-a;mean+=a;peak=Math.max(peak,Math.abs(b-a));
          }
          const row={mode,n,bias:bias/mean,rmse:Math.sqrt(e/count),sqrt:Math.sqrt(y/count),peak};
          rows.push(Object.fromEntries(Object.entries(row).map(([k,x])=>[k,+x.toPrecision(5)])));
        }
      }
      const modes=film.floatBlend?[0,1,2]:[0,2];
      for(const mode of modes)draw(mode);
      return {floatBlend:film.floatBlend,rows};
    },{q:views[key][1],W,H});
    console.log(JSON.stringify({key,...result}));
    for(const row of result.rows){
      assert.ok(Object.values(row).every(Number.isFinite));
      if(row.mode===1)assert.ok(row.rmse<.00001,key);
      if(row.mode===2&&row.n===48)assert.ok(Math.abs(row.bias)<.0002,key);
    }
  }
},W,H);
