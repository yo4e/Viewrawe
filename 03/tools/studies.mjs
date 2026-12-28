// Re-render the same cameras in the preview and in the revised study.
// One browser at a time. Samples are read from the finished player buffer.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdirSync,writeFileSync} from 'node:fs';
import {join} from 'node:path';
import {studio} from './studio.mjs';
import {views} from '../views.js';

const [dest,...args]=process.argv.slice(2);
const options=args.filter(a=>a.startsWith('--'));
const flagged=name=>options.includes('--'+name);
const live=flagged('live'),pair=flagged('pair');
const baseline=options.find(q=>q.startsWith('--field='))?.slice(8);
const cover=flagged('cover');
if(baseline||cover)assert(!live&&!pair&&!(baseline&&cover),'Use one local control at a time');
const seat=([x,y,z,X,Y,Z,f])=>{
  const c=Math.cos(-.62),s=Math.sin(-.62);
  const relative=(u,v,w)=>[1.16+u*c+w*s,v,-.26-u*s+w*c];
  return [...relative(x,y,z),...relative(X,Y,Z),f];
};
const poses={
  // Keep the same line of sight on both sides of the sill repair.
  laurel:[-.31,1.461,.805,-.953,1.323,-1.899,15],
  trim:[-.997,1.281,-1.061,-.96,1.299,-1.909,34],
  ledge:[-.702,1.383,-1.253,-.886,1.18,-1.912,21],
  jamb:[-1.276,1.344,-1.328,-.889,1.183,-1.924,21],
  gable:[-.121,1.469,-.25,-.129,1.503,-1.938,39],
  across:[-.856,.835,-1.035,-.866,.805,-1.129,24],
  ferrule:[-.768,.848,-1.062,-.785,.803,-1.114,24],
  east:[.394,1.319,-1.777,.394,1.256,-1.81,34],
  west:[.341,1.315,-1.802,.358,1.256,-1.8,31],
  pot:[.386,1.343,-1.739,.366,1.256,-1.795,31],
  stem:[-1.553,1.01,-.15,-1.584,.959,-.131,37],
  rib:[-1.533,1.048,-.134,-1.584,.997,-.116,24],
  left:[-.904,.871,-1.077,-.861,.805,-1.118,24],
  soil:[.283,1.409,-1.683,.37,1.255,-1.812,28],
  bark:[-1.518,1.033,-.128,-1.557,.957,-.111,22],
  collar:[-1.515,1.016,-.042,-1.587,.965,-.115,33],
  button:seat([.102,.727,-.123,.129,.714,-.17,31]),
  velvet:seat([.217,.669,.387,.331,.61,.261,25]),
  cushion:seat([.167,.491,.482,.169,.425,.417,24]),
  tuft:seat([.029,.719,-.021,.123,.713,-.123,30]),
  sidearm:seat([-.849,.844,.596,-.354,.417,.156,53])
};
const variant={east:'bedDetail',west:'bedDetail',pot:'bedDetail',
               collar:'bedDetail',bark:'bedDetail',stem:'bedDetail',
               button:'combing',velvet:'combing',cushion:'combing',tuft:'combing',
               sidearm:'combing',reading:'combing',green:'opal',lamp:'opal',brass:'turning'};
const pick=args.filter(a=>!a.startsWith('--'));
const keys=pick.length?pick:cover?['folded','eye','across','left','ferrule']:baseline?['folded','eye','across','ferrule','east','west','pot','collar','bark','stem','rib']:pair?Object.keys(variant):
  ['folded','across','ferrule','flora','keys','cup','bookbright','soil','collar','bark'];
assert(keys.every(k=>Object.hasOwn(poses,k)||Object.hasOwn(views,k)));
if(pair)assert(keys.every(k=>Object.hasOwn(variant,k)));
mkdirSync(dest);
const width=1200,height=750,log=[];
// Only the local trial handler supplies the older field. No test data or
// instrumentation is loaded by the public player. Use the mesh before leaf
// edge subdivision for a one-to-one mapping of the exported addresses.
const previousCover=cover?execFileSync('git',['show','1819b4b7041385c4ff14266868a350a8915f2b5b:03/light/cover.webp']):null;
if(cover)assert.equal(createHash('sha256').update(previousCover).digest('hex'),
  'e079114bbc9dc8dddbb23a3701174d8c335ab25e1736bd021e7f11a453e5979d');
const prepare=cover?p=>p.route('**/_shadow.webp',r=>r.fulfill({
  body:previousCover,contentType:'image/webp'
})):baseline?p=>p.route('**/_incident.bin',r=>r.fulfill({
  path:baseline,contentType:'application/octet-stream'
})):undefined;
await studio(async page=>{
  if(cover)await page.evaluate(async()=>{
    const prior=new Image();
    prior.src='./_shadow.webp';
    await prior.decode();
    const texture=lab.world.state.coverLight.value,current=texture.image;
    for(const im of [current,prior])if(im.width!==512||im.height!==672)throw Error('Book map size');
    lab.coverPose=setting=>{
      texture.image=setting?current:prior;
      texture.needsUpdate=true;
    };
  });
  if(baseline){
    const changed=await page.evaluate(async()=>{
      const reference=new Uint8Array(await (await fetch('./_incident.bin')).arrayBuffer());
      const {scene,batches}=lab.world;
      let offset=0;
      const edits=[];
      for(const mesh of scene.children.slice(0,batches)){
        const d=mesh.geometry.attributes.bounce.data;
        const b=reference.subarray(offset,offset+d.array.length);
        if(d.stride!==4||b.length!==d.array.length)throw Error('Field does not match the scene');
        let differs=false;
        for(let i=0;i<b.length;i++)if(b[i]!==d.array[i]){
          if(i%4===3)throw Error('Emitter visibility changed');
          differs=true;
        }
        if(differs)edits.push({d,b,installed:d.array.slice()});
        offset+=b.length;
      }
      if(offset!==reference.length||!edits.length)throw Error('Failed to isolate vertex RGB');
      lab.field=setting=>{
        for(const {d,b,installed} of edits){d.array.set(setting?installed:b);d.needsUpdate=true}
      };
      return edits.length;
    });
    console.log(changed,'batches with new RGB values');
  }
  for(const key of keys){
    const pose=poses[key]??views[key][1];
    const change=cover?'coverPose':baseline?'field':pair?variant[key]:null;
    for(const setting of change?[0,1]:[1]){
      const r=await page.evaluate(async({pose,key,change,setting})=>{
        const {film,world,quality,nav}=lab;
        quality.mode='high';
        // For an isolated shader comparison keep focus and exposure fixed.
        // In the two deployment captures use the full ordinary camera.
        if(change){
          if(change==='field'||change==='coverPose'){
            lab[change](setting);lab.configure({autoEV:0});
          }else{
            if(!world.state[change])throw Error('Missing variant '+change);
            lab.configure({[change]:setting,autoEV:0});
          }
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
        if(change&&change!=='field'&&change!=='coverPose'&&world.state[change].value!==setting)throw Error('Variant setting ignored');
        if(!change&&lab.stats.run===old)throw Error('Camera did not move');
        const f=lab.stats,c=world.camera;
        r.setRenderTarget(null);r.render(present,eye);
        // Measure the uncompressed display values, before WebP. These
        // extra synchronous reads belong to the shader trial only.
        let difference;
        if(change){
          const W=gl.drawingBufferWidth,H=gl.drawingBufferHeight,N=W*H;
          const pixels=new Uint8Array(4*N);
          gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,pixels);
          if(!setting)lab.control={key,pixels};
          else{
            if(lab.control?.key!==key)throw Error('Different control view');
            const old=lab.control.pixels;
            let s=0,energy=0,peak=0,changed=0,strong=0;
            const summary=[0,0].map(()=>({sum:0,clipped:0,contour:0}));
            const light=(arr,k)=>.2126*arr[k]+.7152*arr[k+1]+.0722*arr[k+2];
            const sources=[old,pixels];
            for(let k=0;k<4*N;k+=4){
              let magnitude=0;
              for(let j=0;j<3;j++){
                const d=pixels[k+j]-old[k+j];
                energy+=d*d;s+=Math.abs(d);magnitude=Math.max(magnitude,Math.abs(d));
              }
              peak=Math.max(peak,magnitude);
              if(magnitude)changed++;
              if(magnitude>=6)strong++;
              for(let i=0;i<2;i++){
                const u=summary[i],b=sources[i],y=light(b,k);
                u.sum+=y;
                if(y>=248)u.clipped++;
                if(k>=4*W&&k%(4*W)>0)u.contour+=
                  (light(b,k-4)-y)**2+(light(b,k-4*W)-y)**2;
              }
            }
            const state=({sum,clipped,contour})=>({luma:sum/N,brightFraction:clipped/N,
              adjacentRMS:Math.sqrt(contour/(2*(W-1)*(H-1)))});
            difference={mae:s/(3*N),rms:Math.sqrt(energy/(3*N)),peak,changed:changed/N,
              ge6:strong/N,off:state(summary[0]),on:state(summary[1])};
            delete lab.control;
          }
        }
        const url=r.domElement.toDataURL('image/webp',.965);
        if(gl.getError()||gl.isContextLost()||!url.startsWith('data:image/webp;base64,')||
            world.landscape?.stats.failed||world.landscape?.pending)throw Error('Incomplete frame');
        return {difference,w:f.w,h:f.h,samples:f.samples,main:f.triangles,secondary:f.sequence.triangles,
          camera:[...c.position.toArray(),...c.quaternion.toArray(),c.fov,c.aspect],
          aperture:film.aperture,focus:film.distance,fluff:f.fluff,bytes:url.split(',')[1]};
      },{key,pose,change,setting});
      assert.equal(r.w,width);assert.equal(r.h,height);
      assert.equal(r.samples,change||key==='attic'?24:48);
      const bytes=Buffer.from(r.bytes,'base64');assert(bytes.length>4000);
      const name=key+(change?'-'+setting:'')+'.webp';
      writeFileSync(join(dest,name),bytes,{flag:'wx'});
      r.bytes=bytes.length;
      if(change&&setting){
        const a=log.at(-1);
        assert.deepEqual(r.camera,a.camera);assert.equal(r.main,a.main);assert.equal(r.fluff,a.fluff);
      }
      log.push({name,key,pose,live,change,setting,...r,sha256:createHash('sha256').update(bytes).digest('hex')});
      console.log(name,r.bytes,r.samples,r.main,r.fluff);
    }
  }
  writeFileSync(join(dest,'study.json'),JSON.stringify(log,null,2)+'\n',{flag:'wx'});
},width,height,{live,prepare,route:'/03-preview/?lab'+(baseline?'&retain&facets':'')});
