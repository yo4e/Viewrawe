// Re-render the same cameras in the preview and in the revised study.
// One browser at a time. Samples are read from the finished player buffer.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {studio} from './studio.mjs';
import {views} from '../views.js';

const [dest,...args]=process.argv.slice(2);
const options=args.filter(a=>a.startsWith('--'));
const flagged=name=>options.includes('--'+name);
const live=flagged('live'),pair=flagged('pair');
const seat=([x,y,z,X,Y,Z,f])=>{
  const c=Math.cos(-.62),s=Math.sin(-.62);
  const relative=(u,v,w)=>[1.16+u*c+w*s,v,-.26-u*s+w*c];
  return [...relative(x,y,z),...relative(X,Y,Z),f];
};
const poses={
  folded:[-.837,.961,-1.033,-.826,.806,-1.125,32],
  across:[-.856,.835,-1.035,-.866,.805,-1.129,24],
  ferrule:[-.768,.848,-1.062,-.785,.803,-1.114,24],
  soil:[.283,1.409,-1.683,.37,1.255,-1.812,28],
  bark:[-1.518,1.033,-.128,-1.557,.957,-.111,22],
  collar:[-1.515,1.016,-.042,-1.587,.965,-.115,33],
  button:seat([.102,.727,-.123,.129,.714,-.17,31]),
  velvet:seat([.217,.669,.387,.331,.61,.261,25]),
  cushion:seat([.167,.491,.482,.169,.425,.417,24]),
  tuft:seat([.029,.719,-.021,.123,.713,-.123,30]),
  sidearm:seat([-.849,.844,.596,-.354,.417,.156,53])
};
const variant={button:'combing',velvet:'combing',cushion:'combing',tuft:'combing',
               sidearm:'combing',reading:'combing',green:'opal',lamp:'opal',brass:'turning'};
const pick=args.filter(a=>!a.startsWith('--'));
const keys=pick.length?pick:pair?Object.keys(variant):
  ['folded','across','ferrule','flora','keys','cup','bookbright','soil','collar','bark'];
assert(keys.every(k=>Object.hasOwn(poses,k)||Object.hasOwn(views,k)));
if(pair)assert(keys.every(k=>Object.hasOwn(variant,k)));
mkdirSync(dest);
const width=1200,height=750,log=[];
await studio(async page=>{
  for(const key of keys){
    const pose=poses[key]??views[key][1];
    const change=pair?variant[key]:null;
    for(const setting of pair?[0,1]:[1]){
      const r=await page.evaluate(async({pose,key,change,setting})=>{
        const {film,world,quality,nav}=lab;
        quality.mode='high';
        // For an isolated shader comparison keep focus and exposure fixed.
        // In the two deployment captures use the full ordinary camera.
        if(change){
          if(!world.state[change])throw Error('Missing variant '+change);
          lab.configure({[change]:setting,autoEV:0});
          film.aperture=0;
        }
        const old=lab.stats.run;
        nav.apply(pose,key);
        const start=performance.now();
        while(!lab.stats.done||lab.stats.still!==true||lab.stats.samples!==lab.stats.target){
          if(performance.now()-start>90000)throw Error('Still timeout '+key);
          await new Promise(requestAnimationFrame);
        }
        const {r,eye,present}=film,gl=r.getContext();
        if(change&&world.state[change].value!==setting)throw Error('Variant setting ignored');
        if(!change&&lab.stats.run===old)throw Error('Camera did not move');
        const f=lab.stats,c=world.camera;
        r.setRenderTarget(null);r.render(present,eye);
        const url=r.domElement.toDataURL('image/webp',.965);
        if(gl.getError()||gl.isContextLost()||!url.startsWith('data:image/webp;base64,')||
            world.landscape?.stats.failed||world.landscape?.pending)throw Error('Incomplete frame');
        return {w:f.w,h:f.h,samples:f.samples,main:f.triangles,secondary:f.sequence.triangles,
          camera:[...c.position.toArray(),...c.quaternion.toArray(),c.fov,c.aspect],
          aperture:film.aperture,focus:film.distance,fluff:f.fluff,bytes:url.split(',')[1]};
      },{key,pose,change,setting});
      assert.equal(r.w,width);assert.equal(r.h,height);
      assert.equal(r.samples,change||key==='attic'?24:48);
      const bytes=Buffer.from(r.bytes,'base64');assert(bytes.length>4000);
      const name=key+(change?'-'+setting:'')+'.webp';
      writeFileSync(join(dest,name),bytes,{flag:'wx'});
      r.bytes=bytes.length;
      if(pair&&setting){
        const a=log.at(-1);
        assert.deepEqual(r.camera,a.camera);assert.equal(r.main,a.main);assert.equal(r.fluff,a.fluff);
      }
      log.push({name,key,pose,live,change,setting,...r,sha256:createHash('sha256').update(bytes).digest('hex')});
      console.log(name,r.bytes,r.samples,r.main,r.fluff);
    }
  }
  writeFileSync(join(dest,'study.json'),JSON.stringify(log,null,2)+'\n',{flag:'wx'});
},width,height,{live,route:'/03-preview/?lab'});
