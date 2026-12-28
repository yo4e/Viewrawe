// Independently count the WebGL commands used to render the room. Hooks
// live in this lab tab only. Do not use this run to measure speed.
import assert from 'node:assert/strict';
import {writeFileSync} from 'node:fs';
import {studio} from './studio.mjs';

const args=process.argv.slice(2);
const live=args.includes('--live'),touch=args.includes('--touch');
const dest=args.find(q=>q.startsWith('--csv='))?.slice(6);
const views=['attic','bureau','eye','folded','tip','coffee','loops'];
const modes=args.includes('--auto')?['auto']:['auto','high'];
const [width,height,dpr]=touch?[390,844,3]:[1280,800,2];
const records=[];
await studio(async page=>{
  await page.evaluate(()=>{
    const {film,world}=lab;
    const {r}=film,gl=r.getContext();
    const counter=()=>({calls:0,triangles:0,instanced:0,weave:0,passes:0});
    let primary,secondary,current,thread=false;
    const samples=[];
    const meshes=world.scene.children.filter(o=>/^(?:Loop|Flyaways) \d+$/.test(o.name));
    if(meshes.length!==6)throw Error('Missing thread layers');
    for(const m of meshes){
      const before=m.onBeforeRender,after=m.onAfterRender;
      m.onBeforeRender=function(...a){before.apply(this,a);thread=true};
      m.onAfterRender=function(...a){thread=false;after.apply(this,a)};
    }
    // Counts and instance multipliers come from GL, not from Three.js
    // or estimates based on the number of indices in a geometry.
    function wrap(name,offset,instance=-1){
      const original=gl[name];
      gl[name]=function(...a){
        if(current){
          const count=a[offset],n=instance<0?1:a[instance];
          if(a[0]!==gl.TRIANGLES||count%3||!Number.isSafeInteger(n))throw Error(name+' topology');
          const triangles=count/3*n;
          current.calls++;
          current.triangles+=triangles;
          if(instance>=0)current.instanced+=triangles;
          if(thread)current.weave+=triangles;
        }
        return original.apply(this,a);
      };
    }
    wrap('drawArrays',2);
    wrap('drawElements',1);
    wrap('drawArraysInstanced',2,3);
    wrap('drawElementsInstanced',1,4);
    const render=r.render;
    r.render=function(scene,...a){
      const saved=current;
      current=scene===world.scene?(r.getRenderTarget()===film.image?primary:secondary):null;
      if(current)current.passes++;
      try{return render.call(this,scene,...a)}finally{current=saved}
    };
    const expose=film.expose;
    film.expose=function(...a){
      primary=counter();secondary=counter();
      const f=expose.apply(this,a);
      samples.push({i:f.samples,still:f.still,w:f.w,h:f.h,primary,secondary,
        expected:[f.calls,f.triangles,world.weave.stats.triangles,
          f.secondary.passes,f.secondary.calls,f.secondary.triangles]});
      return f;
    };
    window.commandLog=samples;
  });
  for(const mode of modes)for(const view of views){
    const result=await page.evaluate(async({view,mode})=>{
      const controller=document.querySelector('#quality');
      controller.value=mode;
      controller.dispatchEvent(new Event('change'));
      lab.quality.scale=1;lab.quality.buffer=[];
      commandLog.length=0;
      const start=performance.now(),stamp=lab.stats.run;
      lab.nav.select(view);
      while(!lab.stats.done||lab.stats.run===stamp){
        if(performance.now()>90000)throw Error('Incomplete view '+view);
        await new Promise(requestAnimationFrame);
      }
      const gl=lab.film.r.getContext();
      if(gl.getError()||gl.isContextLost())throw Error('Invalid context');
      if(lab.nav.preset!==view||lab.measurement.frame.mode!==mode)throw Error('Wrong view');
      return {log:commandLog,batch:lab.measurement.batch,frame:lab.measurement.frame};
    },{view,mode});
    const {log,batch,frame}=result;
    assert(log.length>frame.samples);
    for(const {i,primary:m,secondary:p,expected} of log){
      assert.equal(m.passes,1);
      assert.deepEqual([m.calls,m.triangles,m.weave,p.passes,p.calls,p.triangles],
        expected,view+' / '+mode+' / '+i);
      assert(m.weave<=m.instanced&&m.instanced<=m.triangles);
      assert(m.triangles>0&&m.calls>0);
    }
    const last=log.slice(-frame.samples);
    assert(last.every((q,i)=>q.still&&q.i===i+1));
    const total=(kind,field)=>last.reduce((a,x)=>a+x[kind][field],0);
    assert.deepEqual(batch,{triangles:total('primary','triangles'),calls:total('primary','calls'),
      secondary:total('secondary','triangles'),passes:total('secondary','passes')});
    assert.equal(frame.triangles,last.at(-1).primary.triangles);
    assert.equal(frame.secondary.triangles,last.at(-1).secondary.triangles);
    const moving=log.find(q=>!q.still);
    assert(moving);
    for(const q of [moving,last.at(-1)]){
      const p=q.primary,s=q.secondary;
      records.push({view,mode,phase:q.still?'still':'transition',width:q.w,height:q.h,
        main:p.triangles,calls:p.calls,instanced:p.instanced,knit:p.weave,
        secondary:s.triangles,other_calls:s.calls,other_views:s.passes,
        samples:q.still?last.length:1,
        total:q.still?batch.triangles+batch.secondary:p.triangles+s.triangles,
        checked_exposures:q.still?log.length:0});
    }
    const m=last.at(-1).primary;
    console.log(view,mode,'verified',log.length,'submissions, last primary',m.triangles,'knit',m.weave);
    if(view==='loops')assert(m.weave>0&&m.instanced>0);
  }
},width,height,{dpr,touch,live,route:'/03-preview/?lab&meter=1'});

if(dest){
  const rows=[Object.keys(records[0]),...records.map(Object.values)];
  writeFileSync(dest,rows.map(x=>x.join(',')).join('\n')+'\n',{flag:'wx'});
}
