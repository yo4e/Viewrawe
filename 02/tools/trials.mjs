// Run with 01 and 02 served from the repository root on port 8022.
// Record both experiments with the same pose, angle, viewport and device scale.
import {createRequire} from 'node:module';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {views} from '../navigation.js';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const target=process.argv[2];
assert(target,'Pass destination directory');
await mkdir(target,{recursive:true});
const viewport={width:1600,height:1000};
const browser=await chromium.launch({headless:true,channel:'chrome',args:['--disable-background-networking']});
const results={chrome:browser.version(),viewport,series:[]},issues=[];
const keys=['pages','tip','cedar','edge','seam','rubber'];
try{
  for(const old of [true,false]){
    const page=await browser.newPage({viewport,deviceScaleFactor:1});
    page.on('pageerror',e=>issues.push(e.message));
    page.on('requestfailed',r=>issues.push(r.failure().errorText));
    page.on('console',m=>{if(m.type()==='error'){console.log(m.text().slice(0,600));issues.push(m.text().slice(0,120))}});
    await page.goto('http://127.0.0.1:8022/'+(old?'01/':'02/')+'?lab');
    await page.waitForFunction(()=>window.lab?.stats.done,null,{timeout:90000});
    await page.addStyleTag({content:'header,#hud,#veil,#loading{display:none!important}'});
    const environment=await page.evaluate(()=>{
      const g=lab.film.r.getContext();
      const ext=g.getExtension('WEBGL_debug_renderer_info');
      return {renderer:ext?g.getParameter(ext.UNMASKED_RENDERER_WEBGL):'undisclosed',
        timing:performance.getEntriesByType('mark').map(e=>[e.name,Math.round(e.startTime)]),
        vertices:lab.world.vertices,triangles:lab.world.total,batches:lab.world.batches};
    });
    const series={version:old?'01':'02',environment,frames:[]};
    results.series.push(series);
    async function test(key,name=key,options={},zoom=1){
      const pose=views[key][1];
      const record=await page.evaluate(async ({key,pose,options,zoom})=>{
        const step=()=>new Promise(requestAnimationFrame);
        const t=performance.now();
        lab.quality.mode='high';
        lab.configure(options);lab.nav.apply(pose,key);
        if(zoom!==1)lab.nav.zoom(zoom);
        while(!lab.stats.done){if(performance.now()-t>55000)throw Error('Stalled');await step()}
        await step();
        const {triangles,calls,w,h,samples,accumulationMs}=lab.stats;
        return {w,h,samples,triangles,calls,accumulationMs:Math.round(accumulationMs),fov:+lab.world.camera.fov.toFixed(4)};
      },{key,pose,options,zoom});
      assert.equal(record.w,viewport.width);assert.equal(record.h,viewport.height);
      const id=(old?'old-':'')+name;
      const bytes=await page.screenshot({path:target+'/'+id+'.png'});
      series.frames.push({id,pose,options,zoom,...record});
      console.log(id,record.triangles,record.samples,record.accumulationMs);
      return bytes;
    }
    for(const key of keys){
      const ref=await test(key);
      if(!old&&['tip','pages','edge'].includes(key)){
        const full=await test(key,key+'-all',{cull:false});
        console.log(key,'PNG equality',ref.equals(full));
      }
    }
    if(!old){
      for(const key of ['side','cap','spread','attic','bureau'])await test(key);
      await test('pages','zoom',{},3);
      await test('side','low-side',{receiver:0});
      await test('cedar','matte-cedar',{finish:0});
      await test('tip','flat-tip',{relief:0});
      await test('pages','curve-pages',{curve:0});
      await test('pages','sharp-pages',{lens:false});
    }
    await page.close();
  }
  assert.deepEqual(issues,[]);
  await writeFile(target+'/trials.json',JSON.stringify(results,null,2)+'\n');
}finally{await browser.close()}
