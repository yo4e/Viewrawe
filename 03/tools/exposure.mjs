// Independent full-pixel reference and translational sample stability.
// Uses only one image at a time; no saved reference renders or UI required.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {targets} from './targets.mjs';

const patterns=[[29,19],[58,38],[128,96],[128,96,1],[192,128,1],[256,160,1]];
const keys=process.argv.length>2?process.argv.slice(2):Object.keys(targets);
const tally=patterns.map(()=>({e:0,d:0,peak:0,change:0}));
let worst=0;
await studio(async page=>{
  for(const key of keys){
    const p=targets[key];assert.ok(p,key);
    const result=await page.evaluate(async({p,patterns,key})=>{
      lab.nav.apply(p,key);
      const t=performance.now();
      while(!lab.stats.done){
        if(performance.now()>t+30000)throw Error('Exposure timed out');
        await new Promise(requestAnimationFrame);
      }
      const {w,h,samples}=lab.stats,{film}=lab;
      if(!film.hdr)throw Error('Use an HDR render target for this test');
      const bits=new Uint16Array(4*w*h),pixels=new Uint8Array(4);
      film.r.readRenderTargetPixels(film.sum,0,0,w,h,bits);
      // Feed the converged render back through the actual exposure shader.
      // The interactive app meters the first ray and freezes the reading.
      film.meter.run();
      film.r.readRenderTargetPixels(film.meter.reading,0,0,1,1,pixels);
      film.r.setRenderTarget(null);
      const measured=6*(pixels[0]+pixels[1]/255)/255-1;
      const Y=new Float32Array(w*h),H=new Float32Array(w*h);
      const {max,min,round,floor,log2,exp}=Math;
      const half=new Float32Array(32768);
      for(let i=0;i<31744;i++){
        const k=i>>10;
        half[i]=((i&1023)+(k?1024:0))*2**(max(k,1)-25);
      }
      for(let i=0;i<Y.length;i++){
        const j=i*4;
        for(let n=0;n<3;n++)if(bits[j+n]>=31744&&bits[j+n]!==32768)throw Error('Out of range '+key+' '+i);
        // The clear value contributes 1 to the alpha of this additive target.
        const l=(.2126*half[bits[j]&32767]+.7152*half[bits[j+1]&32767]+.0722*half[bits[j+2]&32767])/samples;
        Y[i]=log2(.00083+l);
        H[i]=min(1,max(0,(l-.895)/.759));
      }
      function value(x,y,dx,dy,nx=dx,ny=dy,skew=false){
        let a=0,b=0,weight=0;
        for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
          const u=(i+.5+(skew?.5*(j%2)-.25:0))/nx;
          const v=(j+.5+(skew?.5*(i%2)-.25:0))/ny;
          const d=.43+exp(-10*((u-.5)**2+(v-.5)**2));
          const k=floor(x+u*dx)+floor(y+v*dy)*w;
          a+=Y[k]*d;b+=H[k]*d;weight+=d;
        }
        return log2(min(26,max(1.108,2**(.551*(log2(.281)-a/weight))))/(1+.67*(b/weight)**.58));
      }
      const out=patterns.map(()=>({e:0,d:0,peak:0,change:0,prev:0}));
      for(let x=0;x<=30;x++){
        const rect=[x,round(x*.6),w-30,h-18];
        const ref=value(...rect);
        patterns.forEach((pattern,i)=>{
          const gap=value(...rect,...pattern)-ref;
          const s=out[i];
          s.e+=gap*gap;s.peak=max(s.peak,Math.abs(gap));
          if(x){s.d+=(gap-s.prev)**2;s.change=max(s.change,Math.abs(gap-s.prev))}
          s.prev=gap;
        });
      }
      return {out,measured,gap:measured-value(0,0,w,h,192,128,true)};
    },{key,p,patterns});
    console.log(key,result.measured.toFixed(4),result.gap.toFixed(6));
    worst=Math.max(worst,Math.abs(result.gap));
    result.out.forEach(({e,d,peak,change},i)=>{
      const s=tally[i];s.e+=e;s.d+=d;
      s.peak=Math.max(s.peak,peak);s.change=Math.max(s.change,change);
    });
  }
});
console.log('Maximum GPU vs same positions (EV)',worst.toFixed(6));
console.log('grid   RMS   peak   step RMS   peak step (EV)');
tally.forEach(({e,d,peak,change},i)=>{
  console.log(patterns[i].join('x'),[Math.sqrt(e/(31*keys.length)),peak,Math.sqrt(d/(30*keys.length)),change].map(x=>x.toFixed(5)).join(' '));
});
assert.ok(worst<.003);
