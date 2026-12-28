import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {views} from '../views.js';
// Compare linear-light integrations before tone mapping and JPEG. The
// reference uses a separate, offset four-base Halton sequence. Read
// short blocks to avoid summing hundreds of samples into one FP16 value.
const get=(name,alt)=>process.argv.find(s=>s.startsWith('--'+name+'='))?.split('=')[1]??alt;
const ref=+get('reference',192),W=+get('width',544),H=Math.round(W/1.6);
const budget=+get('rays',24),stop=+get('stop',.327);
const keys=get('views','tip,seam,rubber,eye,brass,coffee,ear,hinge,seal,loops,tassels,stitched,bookbright,fray').split(',');
const type=get('refresh','both');
assert.ok(ref>=96&&ref%16===0);
const cases=type==='both'?[[0,0],[1,0],[0,1],[1,1]]:
  type==='all'?[[0,1],[1,1]]:type==='policy'?[[0,0],[1,0],[1,2],[1,1]]:[[0,0],[1,0]];
await studio(async page=>{
  const totals=[];
  for(const key of keys){
    const q=views[key][1];
    const report=await page.evaluate(async({q,cases,W,H,ref,budget,stop})=>{
      const T=await import('./vendor/three.module.js');
      const {film,world}=lab,r=film.r,c=world.camera;
      c.position.fromArray(q);c.lookAt(...q.slice(3,6));c.fov=q[6];c.updateMatrixWorld();
      world.focusPoint=q[7]?new T.Vector3(...q[7]):null;
      world.state.aperture.value=film.aperture=stop;
      if(!film.hdr)throw Error('Expected FP16');
      film.present.visible=false;
      const source=new Uint16Array(4*W*H),table=new Float32Array(65536);
      for(let i=0;i<31744;i++)table[i]=T.DataUtils.fromHalfFloat(i);
      const light=()=>new Float64Array(W*H);
      function read(v){
        r.readRenderTargetPixels(film.sum,0,0,W,H,source);
        for(let i=0,k=0;i<v.length;i++,k+=4){
          v[i]+=.2126*table[source[k]]+.7152*table[source[k+1]]+.0722*table[source[k+2]];
        }
      }
      function delta(signal,n,expected){
        let error=0,peak=0;
        for(let k=0;k<signal.length;k++){
          const d=Math.sqrt(Math.max(0,signal[k]/n))-Math.sqrt(Math.max(0,expected[k]/ref));
          error+=d*d;peak=Math.max(peak,Math.abs(d));
        }
        return [+Math.sqrt(error/signal.length).toFixed(7),+peak.toFixed(6)];
      }
      const integrated=light(),split=light(),refTime=performance.now();
      film.quadrature=2;world.state.freshEye.value=1;
      for(let i=0;i<ref;i++){
        if(i&&i%8===0){r.setRenderTarget(film.sum);r.clear();r.setRenderTarget(null)}
        film.expose(W,H,i,true,ref);
        if(i%8===7){
          const v=light();read(v);
          for(let j=0;j<v.length;j++){
            integrated[j]+=v[j];
            if(i%16===7)split[j]+=v[j];
          }
        }
      }
      const referenceMs=Math.round(performance.now()-refTime);
      const trials=[];
      for(const [variant,policy] of cases){
        film.quadrature=variant;
        world.state.freshEye.value=1;
        film.expose(W,H,0,false);
        world.state.freshEye.value=policy;
        let s;const values={},start=performance.now();
        for(let i=0;i<budget;i++){
          s=film.expose(W,H,i,true,budget);
          if([2,4,8,14,budget].includes(i+1)){
            const v=light();read(v);values[i+1]=delta(v,i+1,integrated);
          }
        }
        trials.push({variant,policy,values,passes:s.sequence.passes,ms:Math.round(performance.now()-start)});
      }
      film.present.visible=true;
      return {focal:film.distance,referenceMs,split:delta(split,ref/2,integrated),trials};
    },{q,cases,W,H,ref,budget,stop});
    console.log(JSON.stringify({key,W,H,ref,budget,stop,...report}));totals.push(report);
  }
  for(const {trials} of totals)for(const t of trials){
    assert.ok(Object.values(t.values).flat().every(Number.isFinite));
  }
},W,H);
