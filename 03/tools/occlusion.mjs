// Exact raw half-float comparison before exposure, film and compression.
// Camera aspect, travel shaders, sampling phase and offscreen views are
// held fixed. In the last pass restore every static triangle.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {views,sections,framing} from '../views.js';
const mobile=process.argv.includes('--touch');
const W=mobile?191:352,H=mobile?349:220;
const stops=Object.values(sections).flat().map(k=>[k,views[k][mobile?2:1]]);
if(process.argv.includes('--folded'))stops.push(['folded',framing('folded',W/H)]);
if(process.argv.includes('--eye'))stops.splice(0,stops.length,...stops.filter(([k])=>k==='eye'));
const random=Number(process.argv.find(s=>s.startsWith('--poses='))?.split('=')[1]??48);
let seed=191991;
const range=(a,b)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)*2**-32);
for(let i=0;i<random;i++){
  const x=range(-1.28,1.27),y=range(.29,1.63),z=range(-.82,1.58);
  const target=i%3?[range(-.9,.51),range(.66,1.19),range(-1.69,-1.07)]:
    [range(-1.89,1.89),range(.015,1.61),range(-1.86,2.03)];
  stops.push(['test'+i,[x,y,z,...target,range(18,91)]]);
}
const cap=Number(process.argv.find(s=>s.startsWith('--cap='))?.split('=')[1]??16);
await studio(async page=>{
  let nt=0,nd=0,np=0,pixels=0,vis=0,worst=0,offscreen=0;
  const changes=[],records=[];
  for(const [name,pose] of stops){
    const result=await page.evaluate(({W,H,pose,cap})=>{
      const {world,film}=lab,c=world.camera;
      if(!film.hdr)throw Error('Expected half float');
      c.position.fromArray(pose);c.lookAt(...pose.slice(3));c.fov=pose[6];c.updateMatrixWorld();
      const raw=new Uint16Array(W*H*4),gl=film.r.getContext();
      function render(visible,limit){
        world.masks.limit=limit;film.cull=visible;
        const stat=film.expose(W,H,0,false);
        const screen=new Uint8Array(W*H*4);
        gl.readPixels(0,0,W,H,gl.RGBA,gl.UNSIGNED_BYTE,screen);
        film.r.readRenderTargetPixels(film.image,0,0,W,H,raw);
        return {stat,screen,pixels:raw.slice()};
      }
      const a=render(true,cap),b=render(true,0),full=render(false,0);
      let changed=0,peak=0,frustum=0,shadow=0,ulp=0,sdr=0,maxCode=0;
      const examples=[];
      function magnitude(h){return ((h&1023)+((h&31744)?1024:0))*2**(Math.max(1,(h&31744)>>10)-25)}
      for(let i=0;i<raw.length;i+=4){
        let hit=false,cut=false,hidden=false,shown=false;
        for(let k=i;k<i+4;k++){
          if(a.pixels[k]!==b.pixels[k])hidden=true;
          const span=Math.max(Math.abs(a.screen[k]-full.screen[k]),Math.abs(b.screen[k]-full.screen[k]));
          if(span){shown=true;maxCode=Math.max(maxCode,span)}
          if(a.pixels[k]!==full.pixels[k]){
            ulp=Math.max(ulp,Math.abs(a.pixels[k]-full.pixels[k]));
            if(examples.length<4)examples.push({x:(i/4)%W,y:Math.floor(i/4/W),channel:k-i,
              masked:a.pixels[k],frustum:b.pixels[k],full:full.pixels[k]});
            hit=true;peak=Math.max(peak,Math.abs(magnitude(a.pixels[k])-magnitude(full.pixels[k])));
          }
          if(b.pixels[k]!==full.pixels[k])cut=true;
        }
        sdr+=Number(shown);changed+=Number(hit);frustum+=Number(cut);shadow+=Number(hidden);
      }
      return {changed,peak,frustum,shadow,ulp,sdr,maxCode,examples,visible:a.stat.triangles,
        intervals:b.stat.triangles,all:full.stat.triangles,offscreen:a.stat.secondary.passes};
    },{pose,W,H,cap});
    nd+=result.visible;nt+=result.intervals;np+=result.all;offscreen+=result.offscreen;
    if(result.changed||result.frustum||result.sdr)changes.push([name,result]);
    records.push([name,W,H,result.all,result.intervals,result.visible,result.offscreen,
      result.changed,result.frustum,result.shadow,result.ulp,result.sdr,result.maxCode].join(','));
    assert.ok(result.visible<=result.intervals&&result.intervals<=result.all,name);
    worst=Math.max(worst,result.peak);
    vis+=result.changed;pixels+=W*H;
    if(process.argv.includes('--detail'))console.log(name,result);
  }
  console.log(JSON.stringify({W,H,cap,tests:stops.length,pixels,vis,worst,all:np,intervals:nt,occlusion:nd,offscreen,changes:changes.slice(0,9)}));
  const report=process.argv.find(a=>a.startsWith('--csv='))?.slice(6);
  if(report){
    const {writeFileSync}=await import('node:fs');
    const header='camera,width,height,all_triangles,frustum_triangles,occlusion_triangles,secondary_passes,pixels_vs_all,frustum_vs_all,pixels_vs_frustum,half_max_ulp,display_changed,display_max_code';
    writeFileSync(report,[header,...records,''].join('\n'),{flag:'wx'});
  }
  // Tiny changes in half arithmetic are recorded even within one
  // representable step. Refuse changed display codes or larger errors.
  for(const [name,v]of changes){
    assert.equal(v.sdr,0,name);
    assert.ok(v.ulp<=1&&v.changed<=1&&v.frustum<=1&&v.shadow===0,name);
  }
},W,H,{touch:mobile,dpr:1,live:process.argv.includes('--live')});
