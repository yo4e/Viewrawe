// WebGL allocation requests, not driver or process RSS. Track explicit
// storage/deletion calls with a weak table so this test does not retain
// geometry, textures or frames. No hooks in the public player.
import {studio} from './studio.mjs';
import {sections,views} from '../views.js';
function counters(){
  const gl=WebGL2RenderingContext.prototype;
  const ctx=WebGL2RenderingContext;
  const installed=Object.fromEntries(['RGBA','RGBA8','RGB','RGB8','SRGB8','SRGB8_ALPHA8','DEPTH_COMPONENT16',
   'DEPTH_COMPONENT24','DEPTH_COMPONENT32F','DEPTH24_STENCIL8','RGBA16F','RGBA32F',
   'RGB16F','R8','R16F','R32F','RG8','RG16F','RG32F','RGB32F','RGBA16UI','R16UI','RGB10_A2'].filter(k=>k in ctx).map(k=>[ctx[k],k]));
  const bytes={RGBA:4,RGBA8:4,RGB:3,RGB8:3,SRGB8:3,SRGB8_ALPHA8:4,DEPTH_COMPONENT16:2,
    DEPTH_COMPONENT24:4,DEPTH_COMPONENT32F:4,DEPTH24_STENCIL8:4,RGBA16F:8,RGBA32F:16,RGB16F:6,
    R8:1,R16F:2,R32F:4,RG8:2,RG16F:4,RG32F:8,RGB32F:12,RGBA16UI:8,R16UI:2,RGB10_A2:4};
  const groups={buffers:0,targets:0,images:0};
  const high={...groups},totals={...groups},items={},missed=[];
  const records=new WeakMap(),bound={};
  let peak=0,active=0,tex=ctx.TEXTURE0;
  function record(obj,kind,key,size){
    if(!obj)return;
    const old=records.get(obj);
    if(old){
      groups[old.kind]-=old.size;
      items[old.key].n--;items[old.key].bytes-=old.size;
      active-=old.size;
      records.delete(obj);
    }
    if(!size)return;
    const bucket=items[key]??={n:0,bytes:0};
    bucket.n++;bucket.bytes+=size;
    records.set(obj,{kind,key,size});
    active+=size;groups[kind]+=size;
    peak=Math.max(peak,active);totals[kind]+=size;
    high[kind]=Math.max(high[kind],groups[kind]);
  }
  function texture(target,levels,format,w,h,d=1){
    if(w<1||h<1)return;
    levels=Math.floor(levels);
    const f=installed[format];
    if(!bytes[f]){missed.push([format,w,h]);return}
    let x=w,y=h,n=0;
    const faces=target===ctx.TEXTURE_CUBE_MAP?6:1;
    for(let l=0;l<levels;l++){
      n+=x*y*d*faces;
      x=Math.max(1,x>>1);y=Math.max(1,y>>1);
      if(target===ctx.TEXTURE_3D)d=Math.max(1,d>>1);
    }
    record(bound[tex+' '+target],'images',f+' '+w+'x'+h+'x'+d+'/'+levels,n*bytes[f]);
  }
  function render(target,k,format,w,h){
    const f=installed[format];
    if(!f){missed.push([format,w,h]);return}
    record(bound[target],'targets',f+' '+w+'x'+h+' @'+k,w*h*bytes[f]*Math.max(k,1));
  }
  function wrap(name,cb){
    const f=gl[name];
    gl[name]=function(...args){
      const result=f.apply(this,args);
      cb(...args);return result;
    };
  }
  wrap('bindBuffer',(t,b)=>{bound[t]=b});
  wrap('bufferData',(t,data,usage,start=0,n=0)=>{
    const size=typeof data==='number'?data:n?n*data.BYTES_PER_ELEMENT:data.byteLength-start*data.BYTES_PER_ELEMENT;
    record(bound[t],'buffers',t===ctx.ARRAY_BUFFER?'vertex':'index',size);
  });
  wrap('activeTexture',t=>{tex=t});
  wrap('bindTexture',(t,b)=>{bound[tex+' '+t]=b});
  wrap('texStorage2D',texture);wrap('texStorage3D',texture);
  wrap('texImage2D',(t,l,f,w,h,...rest)=>{
    if(!l&&rest.length>=4)texture(t,1,f,w,h);
  });
  wrap('texImage3D',(t,l,f,w,h,d)=>{if(!l)texture(t,1,f,w,h,d)});
  wrap('bindRenderbuffer',(t,b)=>{bound[t]=b});
  wrap('renderbufferStorage',(t,f,w,h)=>render(t,1,f,w,h));
  wrap('renderbufferStorageMultisample',render);
  for(const t of ['Texture','Renderbuffer','Buffer'])wrap('delete'+t,b=>record(b));
  window.countGL=(verbose=false)=>({
    groups:{...groups},peak,active,high:{...high},totals:{...totals},
    missed:missed.slice(0,4),
    heap:performance.memory?.usedJSHeapSize,
    items:verbose?Object.entries(items).filter(([,x])=>x.n).sort((a,b)=>b[1].bytes-a[1].bytes).slice(0,48):undefined
  });
  performance.setResourceTimingBufferSize(2000);
}
const get=(k,f)=>process.argv.find(q=>q.startsWith('--'+k+'='))?.split('=')[1]??f;
const phone=process.argv.includes('--touch'),dpr=+get('dpr',phone?2:1);
const names=process.argv.includes('--all')?Object.values(sections).flat():get('views','attic,bureau,eye,coffee,loops,fray,reading,window,door,hinge,grains,tip,attic').split(',');
const width=+get('width',phone?390:1280),height=+get('height',phone?844:800);
const quality=get('quality','auto');
for(const key of names)if(!Object.hasOwn(views,key))throw Error('Unknown view '+key);
if(!['auto','high','light'].includes(quality))throw Error('Unknown quality');
await studio(async page=>{
  const cdp=await page.context().newCDPSession(page);
  async function usage(label){
    await cdp.send('HeapProfiler.collectGarbage');
    const memory=await cdp.send('Runtime.getHeapUsage');
    const streams=await page.evaluate(()=>lab.world.storage);
    console.log(JSON.stringify({label,memory,streams}));
  }
  console.log(JSON.stringify(await page.evaluate(()=>{
    const files=performance.getEntriesByType('resource');
    const stats={};
    for(const f of files){
      const ext=new URL(f.name).pathname.split('.').at(-1);
      const stat=stats[ext]??={n:0,decoded:0,transfer:0};stat.n++;stat.decoded+=f.decodedBodySize;stat.transfer+=f.transferSize;
    }
    return {files:stats,marks:Object.fromEntries(performance.getEntriesByType('mark').map(m=>[m.name,Math.round(m.startTime)])),
      first:countGL(true),programs:lab.film.r.info.programs.length};
  })));
  await usage('loaded');
  for(const key of names){
    const data=await page.evaluate(async({key,quality})=>{
      const tick=()=>new Promise(requestAnimationFrame);
      lab.quality.mode=quality;
      lab.nav.select(key);await tick();
      const first=countGL(),start=performance.now(),moving=[lab.stats.w,lab.stats.h];
      while(!lab.stats.done&&performance.now()-start<45000)await tick();
      const r=lab.film.r,g=r.getContext();
      if(!lab.stats.done||lab.nav.preset!==key||g.getError()!==g.NO_ERROR||g.isContextLost()||
         countGL().missed.length)throw Error('Invalid allocation trial '+key);
      return {key,moving,still:[lab.stats.w,lab.stats.h,lab.stats.samples],first:first.active,ms:lab.stats.accumulationMs,
        programs:r.info.programs.length,memory:r.info.memory,...countGL()};
    },{key,quality});console.log(JSON.stringify(data));
  }
  await usage('travelled');
  console.log(JSON.stringify(await page.evaluate(()=>({last:countGL(true)}))));
  await cdp.detach();
},width,height,{touch:phone,dpr,prepare:p=>p.addInitScript(counters),live:process.argv.includes('--live'),route:'/03/?lab&'+get('flags','')});
