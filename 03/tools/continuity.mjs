// Run actual render targets through motion, discontinuities and two
// independent stationary exposures. Tolerate half float reassociation.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';
const phone=process.argv.includes('--touch');
await studio(async page=>{
  const result=await page.evaluate(async()=>{
    const {readout}=await import('./03/tools/readout.js');
    const {world,nav,film}=lab,{camera:c}=world,r=film.r,gl=r.getContext();
    const w=385,h=255,n=14,load=readout(r,w,h);
    const checks=[];
    function move(what,expect,ms=23,W=w,H=h){
      film.expose(W,H,0,false,1,ms);
      const ok=film.U.continuous.value;
      if(!!ok!==!!expect)throw Error(what+' expects '+expect+' got '+ok);
      if(!!film.U.lastPlate.value!==!!expect)throw Error('Mismatched history source');
      checks.push(what);
    }
    function stationary(){
      nav.select('tip');
      for(let k=0;k<n;k++){
        film.expose(w,h,k,true,n);
        if(film.image.samples||film.U.walking.value||film.U.continuous.value)
          throw Error('Contaminated still');
      }
      return load(film.sum).slice();
    }
    const old=film.motion;
    if(!film.hdr)throw Error('Test needs HDR');
    const out=[];
    for(const mode of [0,1,2]) {
      film.precision=mode;
      const ref=stationary();
      nav.select('tip');move('post-still',false);
      const count=film.image.samples;
      c.translateX(.001);move('pan',true);
      nav.select('tip');move('same pose cut',false);
      c.rotateY(.013);move('turn',true);
      c.rotateY(.18);move('jump',false);
      c.translateX(-.14);move('stride',false);
      c.fov*=1.04;move('small zoom',true);
      c.fov*=.8;move('big zoom',false);
      move('pause',false,180);
      move('resume',true);
      move('resize',false,18,w+10,h+5);
      move('return',false);
      move('renewal',true);
      move('manual',false,0);
      move('post-manual',false);
      nav.select('attic');move('door',false);
      nav.select('eye');move('lens',false);
      c.translateX(.002);move('orbit',true);
      const trial=stationary();
      let peak=0,sq=0;
      for(let i=0;i<ref.length;i++)if(i%4!==3){
        const d=Math.abs(ref[i]-trial[i])/n;
        peak=Math.max(peak,d);sq+=d*d;
      }
      out.push({mode,count,n,checks:checks.length,peak,rms:Math.sqrt(sq/(w*h*3))});
    }
    return {old,out,error:gl.getError(),lost:gl.isContextLost()};
  });
  console.log(JSON.stringify(result));assert.equal(result.error,0);assert.ok(!result.lost);
  for(const x of result.out)assert.ok(x.rms<1e-5&&x.peak<.002);
},phone?390:960,phone?844:600,{touch:phone,dpr:phone?2:1,live:process.argv.includes('--live')});
