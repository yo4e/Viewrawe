// Compare independent loads in fresh browser contexts. A complete RGBA
// read after the display transform includes effects of all secondary eyes.
// Keep compressed bytes only in memory if a code-level tolerance is
// requested. The sequence includes cuts and revisits.
import {deflateSync,inflateSync} from 'node:zlib';
import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {sections,views} from '../views.js';
const get=(k,d)=>process.argv.find(q=>q.startsWith('--'+k+'='))?.split('=')[1]??d;
const touch=process.argv.includes('--touch'),live=process.argv.includes('--live');
const W=+get('width',touch?320:576),H=+get('height',touch?626:360),n=+get('rays',8);
const keys=get('views',[...Object.values(sections).flat(),'eye','attic','coffee','fray','eye','loops','bureau','attic'].join(',')).split(',');
const poses=keys.map(k=>[k,views[k][touch?2:1]]);
const folder=get('save',''),strict=process.argv.includes('--exact');
async function run(flags,label){
  const records=[];
  await studio(async page=>{
    // Drive the shutter explicitly. The public RAF scheduler must not
    // add an unscheduled preview between a readback and the next cut.
    await page.evaluate(()=>{lab.nav.wake=()=>{}});
    for(const [key,q] of poses){
      const data=await page.evaluate(async({W,H,n,key,q,save,compare,known})=>{
        const {nav,film,world}=lab,g=film.r.getContext();
        const arrays=[],images=[],stats=[],pixels=[];
        function read(){
          const raw=new Uint8Array(W*H*4);
          g.readPixels(0,0,W,H,g.RGBA,g.UNSIGNED_BYTE,raw);
          if(save){
            images.push(film.r.domElement.toDataURL());
            stats.push({snaps:film.range,mirror:world.mirrors.stats.passes,area:world.varnish.stats.area,loops:world.weave.stats.stitches,
              hairs:world.rugPile.stats.hairs,yarn:world.strands?.stats?.clumps,reader:world.state.readerReady.value,
              resin:world.state.resinReady.value,lights:Object.keys(world.state).filter(k=>k.endsWith('Valid')&&world.state[k].value)});
          }
          if(compare)pixels.push(raw);
          arrays.push(crypto.subtle.digest('SHA-256',raw));
        }
        nav.apply(q,key);
        film.expose(W,H,0,false,1,26);read();
        world.camera.rotateY(.0037);
        film.expose(W,H,0,false,1,26);read();
        world.camera.rotateY(-.0037);
        for(let i=0;i<n;i++)film.expose(W,H,i,true,n);
        read();
        if(g.getError()||g.isContextLost())throw Error('GL '+key);
        const hashes=(await Promise.all(arrays)).map(a=>Array.from(new Uint8Array(a),x=>x.toString(16).padStart(2,'0')).join(''));
        const samples=pixels.map((raw,i)=>{
          if(known&&known[i]===hashes[i])return null;
          if(raw.toBase64)return raw.toBase64();
          let s='';for(let j=0;j<raw.length;j+=16384)s+=String.fromCharCode(...raw.subarray(j,j+16384));
          return btoa(s);
        });
        return {key,hashes,images,stats,samples};
      },{W,H,n,key,q,save:!!folder,compare:!strict,known:label==='A'?null:a[records.length].hashes});
      if(folder){
        for(const [i,v] of data.images.entries())await fs.writeFile(folder+'/'+label+'-'+records.length+'-'+key+'-'+i+'.png',Buffer.from(v.split(',')[1],'base64'));
        delete data.images;console.log(JSON.stringify({label,index:records.length,hashes:data.hashes,key,stats:data.stats}));
      }
      data.samples=data.samples.map(p=>p?deflateSync(Buffer.from(p,'base64'),{level:1}):null);
      records.push(data);
    }
    console.log({flags,count:records.length,storage:await page.evaluate(()=>lab.world.storage)});
  },W,H,{touch,live,route:'/03/?lab&'+flags});
  return records;
}
const a=await run(get('before','retain'),'A'),b=await run(get('after',''),'B');
const changed=[];
for(let i=0;i<a.length;i++)for(let j=0;j<3;j++)if(a[i].hashes[j]!==b[i].hashes[j]){
  let count=0,peak=0;
  if(!strict){
    const A=inflateSync(a[i].samples[j]),B=inflateSync(b[i].samples[j]);
    for(let k=0;k<A.length;k+=4){
      const span=Math.max(...[0,1,2,3].map(c=>Math.abs(A[k+c]-B[k+c])));
      peak=Math.max(peak,span);count+=+(span!==0);
    }
  }
  changed.push({i,key:a[i].key,frame:j,count,peak});
}
console.log(JSON.stringify({W,H,n,views:poses.length,frames:poses.length*3,changed}));
if(strict)assert.deepEqual(changed,[]);
for(const q of changed)assert.ok(q.peak<=1&&q.count<=Math.max(6,W*H*.0001),JSON.stringify(q));
