// Real renderer output for the public comparison page. Render just one
// experiment at a time, through its own main.js, lights, lens and display.
// Arguments: 02|03  output-folder  [optional space-separated view ids].
import {mkdir,writeFile,rename} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {plates} from '../plates.js';
import {views,sections} from '../views.js';

const [version,directory,...pick]=process.argv.slice(2);
const order=Object.values(sections).flat();
assert.ok(['02','03'].includes(version)&&directory);
for(const [key,index] of plates)assert.equal(order[index],key);
const extras=pick[0]==='--extras';
if(extras)assert.ok(version==='03'&&pick.length===1);
const main=plates.map(v=>v[0]);
const keys=extras?order.filter(k=>!main.includes(k)):pick.length?pick:main;
assert.equal(new Set(keys).size,keys.length);
for(const k of keys)assert.ok(Object.hasOwn(views,k),k);
const [width,height]=extras?[960,600]:[1440,900];
const dest=join(directory,version);
await mkdir(dest,{recursive:true});
const log=[];
const suffix=pick.length?(extras?'-extras':'-'+pick.join('-')):'';
const file=join(directory,'capture-'+version+suffix+'.json');
const save=async(path,data)=>{
  await writeFile(path+'.new',data);
  await rename(path+'.new',path);
};
await studio(async page=>{
  for(const key of keys){
    const pose=views[key][1];
    const shot=await page.evaluate(async({key,pose})=>{
      const {film,world,quality,nav}=lab;
      const start=performance.now(),before=lab.stats.run;
      quality.mode='high';
      nav.apply(pose,key);
      while(lab.stats.run===before||!lab.stats.done){
        if(performance.now()-start>90000)throw Error('Timeout on '+key);
        await new Promise(requestAnimationFrame);
      }
      if(!lab.stats.still||lab.stats.samples!==lab.stats.target||nav.preset!==key||
          world.landscape?.stats.failed||world.landscape?.pending)throw Error('Incomplete capture '+key);
      const {r,eye,present}=film;
      const {w,h,triangles,calls,samples,accumulationMs}=lab.stats;
      const time=performance.now()-start;
      const g=r.getContext();
      // The default framebuffer can be discarded after a frame. Present
      // the same completed accumulation once and read it synchronously.
      r.setRenderTarget(null);
      r.render(present,eye);
      const url=r.domElement.toDataURL('image/webp',.956);
      if(!url.startsWith('data:image/webp;base64,')||g.getError()||g.isContextLost())
        throw Error('Failed to record '+key);
      const c=world.camera;
      return {
        image:url.split(',')[1],w,h,triangles,calls,samples,accumulationMs,time,
        tiles:world.landscape?.stats.active,
        dpr:devicePixelRatio,quality:quality.mode,
        matrix:c.matrixWorld.toArray(),frustum:[c.near,c.far],aperture:film.aperture,
        camera:[...c.position.toArray(),...c.quaternion.toArray(),c.fov,c.aspect],
        focusPoint:world.focusPoint?.toArray()??null,
        focus:film.distance
      };
    },{key,pose});
    assert.equal(shot.w,width);assert.equal(shot.h,height);
    assert.equal(shot.samples,key==='attic'?24:48);
    const bytes=Buffer.from(shot.image,'base64');
    delete shot.image;
    assert.ok(bytes.length>(extras?2400:6500),key);
    await save(join(dest,key+'.webp'),bytes);
    log.push({version,key,pose,...shot,bytes:bytes.length,sha256:createHash('sha256').update(bytes).digest('hex')});
    await save(file+'.partial',JSON.stringify(log,null,1)+'\n');
    console.log(version,key,bytes.length,shot.samples,Math.round(shot.time)+' ms',shot.tiles?.join(',')||'');
  }
},width,height,{route:'/'+version+'/?lab',live:process.env.LIVE==='1'});
await rename(file+'.partial',file);
