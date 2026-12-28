// Deterministic movement compared to a new stationary pinhole exposure
// at EVERY position. No display transform or JPEG. The metric 'change'
// compares successive screen-space residuals, not successive pictures.
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {views} from '../views.js';
const get=(k,f)=>process.argv.find(s=>s.startsWith('--'+k+'='))?.split('=')[1]??f;
const W=+get('width',432),H=Math.round(W/1.6),n=+get('steps',12),ref=+get('reference',24);
const modes=get('methods','0,3,4,5,8').split(',').map(Number);
const poses={attic:'turn',bureau:'pan',tip:'glide',eye:'orbit',coffee:'orbit',hinge:'pan',seal:'glide',
  loops:'pan',tassels:'turn',fray:'pull',window:'pull',bookbright:'glide',shelf:'turn',keys:'pull'};
const keys=get('views',Object.keys(poses).join(',')).split(',');
const folder=get('images','');
const rate=+get('speed',1);
await studio(async page=>{
  for(const name of keys){
    const config={q:views[name][1],path:poses[name]||'pan',n,ref,modes,W,H,rate,save:!!folder};
    const result=await page.evaluate(async({q,path,n,ref,modes,W,H,rate,save})=>{
      const T=await import('./vendor/three.module.js');
      const {readout}=await import('./03/tools/readout.js');
      const {film,world}=lab,{r}=film,c=world.camera,load=readout(r,W,H);
      if(!film.hdr)throw Error('Expected half-float');
      film.lens=false;film.present.visible=save;
      world.state.aperture.value=0;
      const goal=new T.Vector3(...q.slice(3,6));
      const refDistance=goal.distanceTo(new T.Vector3(...q.slice(0,3)));
      const focal=H/(2*Math.tan(q[6]*Math.PI/360));
      const frames=[],out=[],images={};
      function pose(i){
        const t=(i-.5*(n-1))*rate;
        c.position.fromArray(q);c.lookAt(goal);c.fov=q[6];
        if(path==='turn')c.rotateY(t*3.42/focal);
        if(path==='pan'||path==='glide')c.translateX(t*(path==='pan'?2.22:.41)*refDistance/focal);
        if(path==='orbit'){
          c.translateX(t*refDistance*.011);c.translateY(t*refDistance*.0034);c.lookAt(goal);
        }
        if(path==='pull')c.fov*=Math.pow(.9845,t);
        c.updateMatrixWorld();
      }
      function read(count){
        const data=load(film.sum),v=new Float32Array(W*H);
        for(let j=0,k=0;j<v.length;j++,k+=4)
          v[j]=Math.sqrt(Math.max(0,(.2126*data[k]+.7152*data[k+1]+.0722*data[k+2])/count));
        return v;
      }
      for(let i=0;i<n;i++){
        pose(i);
        for(let j=0;j<ref;j++)film.expose(W,H,j,true,ref);
        frames.push(read(ref));
        if(save&&i===n-1)images.reference=r.domElement.toDataURL();
      }
      for(const mode of modes){
        world.cutStamp++;film.motion=mode;
        let error=0,peak=0,pixels=0,change=0,pairs=0,prior,hard=0,edges=0,carry=0,contrast=0,base=0;
        const start=performance.now();
        for(let i=0;i<n;i++){
          pose(i);film.expose(W,H,0,false,1,16.7);
          if(film.U.continuous.value)carry++;
          const data=read(1),diff=new Float32Array(W*H);
          const target=frames[i];
          for(let y=3;y<H-3;y++)for(let x=3;x<W-3;x++){
            const k=x+y*W;
            const d=diff[k]=data[k]-target[k];
            if(i<2)continue;
            error+=d*d;pixels++;peak=Math.max(peak,Math.abs(d));
            if(i>2){change+=(d-prior[k])**2;pairs++}
            if(Math.abs(target[k]-frames[i-1][k])>.14){hard+=d*d;edges++}
            const slope=target[k+1]-target[k];
            contrast+=slope*(data[k+1]-data[k]);base+=slope*slope;
          }
          prior=diff;
          if(save&&i===n-1)images[mode]=r.domElement.toDataURL();
        }
        const ms=performance.now()-start;
        out.push({mode,carry,ms:Math.round(ms),pixels,edges,
          error:Math.sqrt(error/pixels),change:Math.sqrt(change/pairs),
          edge:Math.sqrt(hard/Math.max(edges,1)),peak,contrast:contrast/base});
      }
      film.present.visible=true;
      return {out,images,coverage:film.coverage};
    },config);
    console.log(JSON.stringify({name,path:config.path,n,W,H,ref,rate,coverage:result.coverage,trials:result.out}));
    if(folder)for(const [key,uri]of Object.entries(result.images))await fs.writeFile(
      folder+'/travel-'+name+'-'+key+'.png',Buffer.from(uri.split(',')[1],'base64'));
    for(const t of result.out){
      assert.ok(Object.values(t).every(Number.isFinite));assert.equal(t.carry,t.mode?n-1:0);
    }
  }
},W,H,{route:process.argv.includes('--center')?'/03/?lab&center':'/03/?lab',live:process.argv.includes('--live')});
