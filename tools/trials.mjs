// Run against a local server after making playwright-core available to Node.
// Saves the actual rendered buffers, without UI. See docs/REPORT.md.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const dest=process.argv[2];
if(!dest)throw new Error('Pass a directory for the captured images and trial JSON');
await mkdir(dest,{recursive:true});
const browser=await chromium.launch({channel:'chrome',headless:true});
const errors=[],rows=[],start=Date.now();
try{
  const page=await browser.newPage({viewport:{width:1280,height:800},deviceScaleFactor:1});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,210))});
  await page.goto('http://127.0.0.1:8017/01/?lab');
  await page.waitForFunction(()=>window.lab?.stats.done,null,{timeout:90000});
  const system=await page.evaluate(()=>{
    const gl=lab.film.r.getContext();
    const ext=gl.getExtension('WEBGL_debug_renderer_info');
    return {gpu:ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed',
      startup:performance.getEntriesByType('mark').map(a=>[a.name,Math.round(a.startTime)]),
      total:lab.world.total,vertices:lab.world.vertices,batches:lab.world.batches};
  });
  system.chrome=browser.version();
  console.log(system);
  // Resolve to the canvas with its pixel dimensions fixed throughout the trials.
  await page.addStyleTag({content:'#loading,header,#hud,#veil{display:none!important}'});
  const shots={
    attic:'attic',bureau:'bureau',pages:'pages',cup:'cup',sofa:'sofa',wool:'wool',
    paper:[-.052,.843,-1.022,-.042,.785,-1.077,32],
    brass:[.34,.48,-.632,.193,.465,-.97,40],
    wood:[-.293,.942,-.812,-.249,.768,-1.044,41],
    fibre:[.43,.71,-.463,.85,.64,-.333,15],
    reverse:[.23,1.23,-.64,-.08,1.177,2,65],
    side:[1.01,1.39,1.46,-.39,1.037,-.99,63]
  };
  async function trial(id,view,options={},save=true){
    const stats=await page.evaluate(async ({options,view})=>{
      const frame=()=>new Promise(requestAnimationFrame);
      const {nav,world,film}=lab;
      const t=performance.now();
      lab.configure(options);
      if(typeof view==='string')nav.select(view);else nav.apply(view);
      if(options.zoom)nav.zoom(options.zoom);
      while(!lab.stats.done){
        if(performance.now()-t>45000)throw Error('Render stalled');
        await frame();
      }
      await frame();
      const {triangles,calls,pile,samples,w,h,accumulationMs}=lab.stats;
      const ms=performance.now()-t;
      const stats={triangles,calls,pile,samples,w,h,accumulationMs:Math.round(accumulationMs),
        elapsedMs:Math.round(ms),fov:+world.camera.fov.toFixed(3)};
      if(options.single){
        const s=film.expose(1280,800,0,false);
        return {...stats,samples:1,triangles:s.triangles,calls:s.calls,pile:s.pile,elapsedMs:null,accumulationMs:null};
      }
      return stats;
    },{options,view});
    const row={id,...stats};rows.push(row);
    console.log(id,row.triangles,row.calls,row.pile,row.elapsedMs);
    if(save)await page.screenshot({path:dest+'/'+id+'.png'});
  }
  for(const [id,v] of Object.entries(shots))await trial(id,v);
  await trial('zoom',shots.bureau,{zoom:3});
  for(const id of ['wood','fibre','paper'])await trial(id+'-flat',shots[id],{detail:0});
  await trial('attic-flat',shots.attic,{gi:0,contact:0});
  await trial('attic-motion',shots.attic,{single:true});
  await trial('cup-full',shots.cup,{cull:false});
  await trial('paper-full',shots.paper,{cull:false});
  await trial('attic-full',shots.attic,{cull:false});
  await trial('fibre-full',shots.fibre,{cull:false});
  const motion=await page.evaluate(async()=>{
    const frame=()=>new Promise(requestAnimationFrame);
    const {nav}=lab,out=[];
    for(const mode of ['high','auto','light']){
      lab.quality.mode=mode;lab.quality.scale=1;lab.quality.buffer=[];
      lab.configure();nav.select('attic');
      while(!lab.stats.done)await frame();
      const times=[],sizes=[];
      let t=await frame();
      for(let i=0;i<108;i++){
        nav.yaw=.65*Math.sin(i*.053);
        nav.pitch=-.21+.17*Math.cos(i*.053);nav.update();
        const now=await frame();
        if(i>=12){
          times.push(+(now-t).toFixed(2));
          sizes.push(lab.stats.w);
        }
        t=now;
      }
      const asc=[...times].sort((a,b)=>a-b);
      out.push({mode,meanFps:+(times.length*1000/times.reduce((a,b)=>a+b)).toFixed(2),
        medianMs:asc[48],p95Ms:asc[91],minWidth:Math.min(...sizes),maxWidth:Math.max(...sizes),intervals:times});
    }
    return out;
  });
  console.log(motion.map(({intervals,...m})=>m));
  assert.deepEqual(errors,[]);
  await writeFile(dest+'/trials.json',JSON.stringify({system,rows,motion},null,2)+'\n');
  console.log('Elapsed',(Date.now()-start)/1000);
}finally{await browser.close()}
