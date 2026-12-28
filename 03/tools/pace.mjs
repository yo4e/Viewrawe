// Use the player's real animation-frame scheduler. Device timing here is
// wall clock (including one GPU synchronization per path), not GPU time.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
const arg=(k,other)=>process.argv.find(q=>q.startsWith('--'+k+'='))?.split('=')[1]??other;
const phone=process.argv.includes('--touch');
const width=+arg('width',phone?390:1280),height=+arg('height',phone?844:800);
const modes=arg('methods','0,5').split(',').map(Number);
const names=arg('views','attic,bureau,eye,coffee,loops,tip').split(','),frames=+arg('steps',26);
const setting=arg('setting','auto');
await studio(async page=>{
  const initial=await page.evaluate(()=>{
    const gl=lab.film.r.getContext();
    return {ready:lab.stats.readyMs,settled:performance.now(),precision:lab.film.precision,
      coverage:lab.film.coverage,maxSamples:gl.getParameter(gl.MAX_SAMPLES),
      marks:Object.fromEntries(performance.getEntriesByType('mark').map(v=>[v.name,Math.round(v.startTime)]))};
  });
  console.log(JSON.stringify(initial));
  for(const key of names)for(const mode of modes){
    const result=await page.evaluate(async({key,mode,frames,setting})=>{
      const {nav,film,quality}=lab,r=film.r,g=r.getContext();
      const tick=()=>new Promise(requestAnimationFrame);
      const elapsed=t=>Math.round(performance.now()-t);
      const flush=()=>g.readPixels(0,0,1,1,g.RGBA,g.UNSIGNED_BYTE,new Uint8Array(4));
      quality.mode=setting;quality.scale=1;quality.buffer=[];film.motion=mode;
      await tick();
      const t=performance.now();
      nav.select(key);
      await tick();
      flush();
      const cold=elapsed(t);
      const orbit=['coffee','eye','tip'].includes(key);
      const start=performance.now(),samples=[],sizes=new Set();
      let carry=0,total=0;
      for(let j=0;j<frames;j++){
        const old=lab.stats.run,u=performance.now();
        if(orbit)nav.turn(.006,-.00105);
        else if(key==='bureau')nav.zoom(1.012);
        else nav.look(.0032,.00011);
        await tick();
        if(lab.stats.run===old||lab.stats.still)throw Error('Missing move '+key+' '+j);
        samples.push(performance.now()-u);
        total+=lab.stats.triangles;
        carry+=+film.U.continuous.value;
        sizes.add(lab.stats.w+'x'+lab.stats.h);
      }
      flush();
      const time=elapsed(start),end=performance.now();
      while(!lab.stats.done&&elapsed(end)<30000)await tick();
      if(!lab.stats.done||g.isContextLost()||g.getError()!==g.NO_ERROR)throw Error('No finished exposure');
      samples.sort((a,b)=>a-b);
      return {key,mode,frames,cold,time,hz:+(1000*frames/time).toFixed(2),carry,sizes:[...sizes],triangles:Math.round(total/frames),
        p50:Math.round(samples[Math.floor(.5*frames)]),p90:Math.round(samples[Math.floor(.9*frames)]),
        settle:elapsed(end),still:[lab.stats.w,lab.stats.h,lab.stats.samples]};
    },{key,mode,frames,setting});
    console.log(JSON.stringify(result));
    assert.ok(result.time>0);
  }
},width,height,{touch:phone,dpr:phone?2:1,live:process.argv.includes('--live')});
