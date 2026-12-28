// Reproduce the public render loop, one browser, one tab. Save shareable
// numbers only (no UA strings, personal identifiers or resource URLs).
// NODE_PATH=… node 03/tools/benchmark.mjs --out=NEW_DIR [--live] [--touch] [--home]
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync,statSync} from 'node:fs';
import {join} from 'node:path';
import {studio} from './studio.mjs';

const flags=process.argv.slice(2);
const arg=(key,value)=>flags.find(s=>s.startsWith('--'+key+'='))?.slice(key.length+3)??value;
const live=flags.includes('--live'),touch=flags.includes('--touch'),bare=flags.includes('--bare');
const width=+arg('width',touch?390:1280),height=+arg('height',touch?844:800);
const dpr=+arg('dpr',touch?3:1),steps=+arg('steps',48),repeats=+arg('repeats',3);
const out=arg('out','');
const modes=arg('modes','auto,high').split(','),poses=arg('views','attic,bureau,eye').split(',');
assert(out&&width>0&&height>0&&steps>=24&&dpr>0&&repeats>0&&Number.isInteger(steps)&&Number.isInteger(repeats));
for(const pose of poses)assert(['attic','bureau','eye','folded','tip','coffee','loops'].includes(pose));
for(const mode of modes)assert(['auto','high','light'].includes(mode));
mkdirSync(out);
function write(name,data){
  writeFileSync(join(out,name),JSON.stringify(data,null,2)+'\n',{flag:'wx'});
}
function csv(name,rows){
  const keys=Object.keys(rows[0]);
  const values=[keys,...rows.map(q=>keys.map(k=>q[k]))];
  for(const row of values)for(const v of row)assert(v!==undefined&&v!==null&&!/[,\n]/.test(String(v)));
  writeFileSync(join(out,name),values.map(r=>r.join(',')).join('\n')+'\n',{flag:'wx'});
}
const route=(flags.includes('--home')?'/?lab':'/03-preview/?lab')+(bare?'':'&meter=1');
const median=arr=>{const a=[...arr].sort((a,b)=>a-b),m=a.length>>1;return a.length%2?a[m]:(a[m-1]+a[m])/2};
const round=x=>Number(x.toFixed(3));
const captures=[],traces=[];
await studio(async page=>{
  const ready=()=>page.waitForFunction(()=>window.lab?.stats.done&&lab.stats.readyMs>0,null,{timeout:100000});
  await ready();
  const initial=async()=>page.evaluate(()=>{
    const {data,frame:f,stopMs}=lab.measurement;
    const gl=lab.film.r.getContext(),ext=gl.getExtension('WEBGL_debug_renderer_info');
    const raw=ext?gl.getParameter(ext.UNMASKED_RENDERER_WEBGL):'';
    const gpu=raw.match(/Apple M\d+(?: (?:Max|Pro|Ultra))?|SwiftShader|llvmpipe/i)?.[0]||'unknown';
    let requests=0,encoded=0,decoded=0,transfer=0;const sources={};
    for(const type of ['navigation','resource'])for(const e of performance.getEntriesByType(type)){
      if(!e.name.startsWith(location.origin+'/'))continue;
      const {encodedBodySize:b,decodedBodySize:d,transferSize:t}=e;
      if(!Number.isFinite(t+b+d)||!(t+b+d))continue;
      requests++;encoded+=b;decoded+=d;transfer+=t;
      const key=b===d?'noSizeChange':'differentSizes';
      sources[key]=(sources[key]??0)+1;
    }
    if(requests!==data.requests||encoded!==data.encoded||decoded!==data.decoded||transfer!==data.transfer)
      throw Error('The meter differs from the HTTP timeline');
    if(!f.done||!f.still||gl.isContextLost()||!lab.film.r.info.autoReset)throw Error('No settled frame');
    // Only the nine public boot markers. Read these after the frame
    // has settled and keep relative page times, never wall-clock time.
    const stages=['boot','materialsReady','modellingReady','geometryReady','lightingReady',
      'transportReady','firstDraw','firstSubmit','previewReady'];
    let previous=0;
    const marksMs=Object.fromEntries(stages.map(name=>{
      const marks=performance.getEntriesByName(name,'mark');
      if(marks.length!==1||marks[0].startTime<previous)throw Error('Invalid startup mark '+name);
      previous=marks[0].startTime;
      return [name,previous];
    }));
    return {gpu,metal:/Metal/.test(raw),webgl2:gl instanceof WebGL2RenderingContext,marksMs,
      viewport:[innerWidth,innerHeight],dpr:devicePixelRatio,mode:f.mode,touch:matchMedia('(pointer:coarse)').matches,
      pixels:[f.w,f.h],samples:f.samples,moveToStillMs:stopMs,
      responseEndMs:performance.getEntriesByType('navigation')[0]?.responseEnd,
      firstPreviewMs:performance.getEntriesByName('previewReady')[0]?.startTime,
      observedReadyByMs:performance.now(),data,sources};
  });
  // Keep only same-project paths, never query strings, domains, raw
  // user agents or timestamps. Run outside the frame timing windows.
  const files=[];
  async function inventory(phase,totals){
    const entries=await page.evaluate(()=>{
      const prefix=new URL(document.baseURI).pathname;
      return ['navigation','resource'].flatMap(t=>performance.getEntriesByType(t)).flatMap(e=>{
        const {origin,pathname}=new URL(e.name);
        const {transferSize:transfer,encodedBodySize:encoded,decodedBodySize:decoded}=e;
        if(origin!==location.origin||!(transfer||encoded||decoded))return [];
        if(!pathname.startsWith(prefix))throw Error('Unexpected same-origin resource');
        let path=pathname.slice(prefix.length);
        if(!path||path.endsWith('/'))path+='index.html';
        return [{path,transfer,encoded,decoded}];
      });
    });
    assert.equal(entries.length,totals.requests,phase+' count');
    for(const k of ['transfer','encoded','decoded'])
      assert.equal(entries.reduce((n,r)=>n+r[k],0),totals[k],phase+' '+k);
    const unique=new Map();
    let differences=0;
    for(const e of entries){
      assert(/^[A-Za-z0-9_][\w.-]*(?:\/[\w-][\w.-]*)*$/.test(e.path));
      const file=statSync(e.path);
      assert(file.isFile());
      unique.set(e.path,file.size);
      // A cancelled tile or conditional request can report an incomplete
      // body. Report the difference rather than inventing missing bytes.
      if(e.decoded!==file.size)differences++;
      files.push({phase,...e,file_bytes:file.size});
    }
    console.log('Inventory',phase,unique.size,'files',[...unique.values()].reduce((x,y)=>x+y,0),
      'local bytes,',differences,'requests with a different decoded size');
  }
  const cold=await initial();
  assert.deepEqual(cold.viewport,[width,height]);assert.equal(cold.dpr,dpr);
  assert(cold.data.requests>100&&!cold.data.overflow&&cold.data.decoded>1e6&&cold.firstPreviewMs>0);
  const env={browser:'Chrome '+page.context().browser().version(),headless:true,
    route,live,steps,repeats,modes,poses,overlay:!bare,touchEmulation:touch};
  write('cold.json',{...env,...cold});
  await inventory('cold',cold.data);
  console.log('New context',env.browser,cold.gpu,cold.data.requests,cold.data.transfer,cold.firstPreviewMs);
  const off=await page.locator('#meter').isHidden();assert.equal(off,bare);
  // Measure real keyboard input separately from the repeatable camera paths.
  if(!touch){
    const start=await page.evaluate(()=>({p:lab.world.camera.position.toArray(),t:performance.now()}));
    await page.keyboard.down('w');
    await page.waitForFunction(t=>!lab.stats.still&&lab.stats.frameAt>t+820,touch?0:start.t,{timeout:30000});
    await page.keyboard.up('w');
    await ready();
    const player=await page.evaluate(()=>({p:lab.world.camera.position.toArray(),m:lab.measurement}));
    assert.notDeepEqual(player.p,start.p);
    assert(player.m.last?.fps>0&&player.m.stopMs>0);
    write('walk.json',{from:start.p,to:player.p,last:player.m.last,stopMs:player.m.stopMs});
  }
  if(!bare){
    const tap=s=>touch?page.tap(s):page.click(s);
    await tap('#meter');
    await page.waitForSelector('#readings[open]');
    assert.match(await page.textContent('#transfer'),/ B$/);
    await tap('#dismiss');
    await tap('#fps');assert(await page.locator('#meter').isHidden());
    if(touch)await tap('#fps');else await page.keyboard.press('m');
    assert(await page.locator('#meter').isVisible());
  }
  for(let rep=1;rep<=repeats;rep++)for(const pose of poses)for(const mode of (rep%2?modes:[...modes].reverse())){
    const result=await page.evaluate(async({mode,pose,steps})=>{
      const {nav,quality}=lab,tick=()=>new Promise(requestAnimationFrame);
      const finish=async()=>{
        const deadline=performance.now()+100000;
        while(!lab.stats.done){
          if(performance.now()>deadline)throw Error('Still timeout '+pose);
          await tick();
        }
      };
      const option=document.querySelector('#quality');
      option.value=mode;
      option.dispatchEvent(new Event('change'));
      // Fresh controller state per trial. No change to the active policy.
      quality.scale=1;quality.buffer=[];
      nav.select(pose);await finish();
      const before=[...nav.c.position.toArray(),nav.yaw,nav.pitch,nav.c.fov];
      const list=[];
      const orbit=['coffee','eye','tip','folded'].includes(pose);
      for(let j=0;j<steps;j++){
        const id=lab.stats.run;
        if(orbit)nav.turn(.005,-.00075);
        else if(pose==='bureau')nav.zoom(1.009);
        else nav.look(.0041,.00011);
        await tick();
        const f=lab.stats;
        if(f.still||f.run===id)throw Error('Skipped moving frame in '+pose);
        list.push({t:f.frameAt,w:f.w,h:f.h,primary:f.triangles,calls:f.calls,
          secondary:f.secondary.triangles,passes:f.secondary.passes,secondaryCalls:f.secondary.calls});
      }
      const after=[...nav.c.position.toArray(),nav.yaw,nav.pitch,nav.c.fov];
      await finish();
      const {last,stopMs,frame:f,batch,data}=lab.measurement;
      const gl=lab.film.r.getContext();
      if(gl.isContextLost()||gl.getError()!==gl.NO_ERROR||f.samples!==f.target||
        f.w!==gl.drawingBufferWidth||f.h!==gl.drawingBufferHeight)throw Error('Invalid still or WebGL error');
      if(orbit&&!nav.orbit)throw Error('No orbit in '+pose);
      return {before,after,list,last,stopMs,frame:f,batch,data,readout:document.querySelector('#rate').textContent};
    },{mode,pose,steps});
    const {list,last,frame:f,stopMs,batch,data}=result;
    assert.notDeepEqual(result.before,result.after);
    const first=list[0].t,end=list.at(-1).t;
    assert.equal(last.end,end);
    const intervals=list.slice(1).map((p,i)=>p.t-list[i].t);
    assert(intervals.every(v=>v>0));
    assert(Math.abs(last.fps-1000*last.intervals/(end-list[steps-1-last.intervals].t))<1e-7);
    assert.equal(f.mode,mode);
    if(!bare)assert.equal(result.readout,last.fps.toFixed(1));
    const samples=intervals.slice().sort((a,b)=>a-b);
    const common={repeat:rep,pose,mode};
    for(const [j,p] of list.entries())traces.push({...common,frame:j,t_ms:round(p.t-first),
      width:p.w,height:p.h,triangles:p.primary,calls:p.calls,
      secondary_triangles:p.secondary,secondary_calls:p.secondaryCalls,secondary_views:p.passes});
    const pixels=list.map(q=>q.w*q.h);
    const lo=list[pixels.indexOf(Math.min(...pixels))],hi=list[pixels.indexOf(Math.max(...pixels))];
    const row={...common,frames:steps,motion_ms:round(end-first),fps:round((steps-1)*1000/(end-first)),
      interval_p50_ms:round(median(samples)),interval_p90_ms:round(samples[Math.ceil(samples.length*.9)-1]),
      meter_fps:round(last.fps),meter_ms:round(last.ms),meter_intervals:last.intervals,
      motion_min:lo.w+'x'+lo.h,motion_max:hi.w+'x'+hi.h,
      motion_triangles_median:median(list.map(s=>s.primary)),
      motion_secondary_median:median(list.map(s=>s.secondary)),
      motion_calls_median:median(list.map(s=>s.calls)),
      still_pixels:f.w+'x'+f.h,still_samples:f.samples,still_ms:round(f.accumulationMs),stop_ms:round(stopMs),
      still_last_triangles:f.triangles,still_last_calls:f.calls,still_primary_sum:batch.triangles,
      still_secondary_sum:batch.secondary,still_secondary_views:batch.passes,
      transfer_cumulative:data.transfer};
    console.log(rep,pose,mode,row.fps,'fps',row.motion_min,row.motion_max,row.motion_triangles_median,
                row.still_pixels,row.still_samples,'samples',row.stop_ms,'ms');
    captures.push(row);
  }
  csv('render.csv',captures);csv('frames.csv',traces);
  if(!bare){
    await page.screenshot({path:join(out,'display.jpg'),quality:95});
    await page.click('#meter');await page.waitForSelector('#readings[open]');
    assert.match(await page.textContent('#measured-fps'),/ FPS/);
    await page.screenshot({path:join(out,'readings.jpg'),quality:95});
    const box=page.locator('#readings .explain');
    await box.evaluate(el=>{el.scrollTop=el.scrollHeight});
    await page.screenshot({path:join(out,'transfer.jpg'),quality:95});
    await page.click('#dismiss');
  }
  // Include the optional gallery and a fresh window view *after* the FPS
  // trials. The navigation and the base-file count must stay unchanged.
  const snapshot=async()=>page.evaluate(()=>{
    const {data}=lab.measurement,{stats}=lab.world.landscape;
    return {data,active:stats.active,requested:stats.requested,received:stats.received,
      aborted:stats.cancelled,failed:stats.failed,totalBlobBytes:stats.bytes};
  });
  const paths=await snapshot();
  await page.click('#gallery');
  await page.waitForFunction(()=>performance.getEntriesByType('resource')
    .some(r=>new URL(r.name).pathname.endsWith('/03/views.webp')));
  const atlas=await snapshot();
  assert.equal(atlas.data.groups.art.requests,paths.data.groups.art.requests+1);
  assert(atlas.data.decoded>paths.data.decoded);
  await page.locator('[data-view="window"]').click();
  await ready();
  const pane=await snapshot();
  await page.evaluate(()=>lab.nav.zoom(2.6));await ready();
  const zoom=await snapshot();
  for(const point of [paths,atlas,pane,zoom]){
    assert.equal(point.failed,0);assert(!point.data.overflow);
    for(const key of ['code','light'])assert.deepEqual(point.data.groups[key],cold.data.groups[key]);
  }
  write('route.json',{paths,atlas,pane,zoom});
  await inventory('zoom',zoom.data);
  console.log('Optional resources',atlas.data.encoded-paths.data.encoded,'gallery bytes,',
              zoom.data.groups.tiles.encoded,'cumulative bytes from the valley');
  await page.reload({waitUntil:'domcontentloaded',timeout:90000});await ready();
  const warm=await initial();
  write('reload.json',{...env,...warm});
  await inventory('reload',warm.data);
  csv('requests.csv',files);
  console.log('Reload',warm.data.requests,warm.data.transfer,warm.firstPreviewMs);
},width,height,{live,touch,dpr,route});
