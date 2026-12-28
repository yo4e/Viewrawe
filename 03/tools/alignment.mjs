// End-to-end check on the actual 03-preview entry. Use the pre-subdivision
// leaf control to inspect one-to-one light addresses; the ordinary route
// refines only those leaves after the lookup. Run separately from timings.
import assert from 'node:assert/strict';
import {openSync,closeSync,readSync,readFileSync,writeFileSync} from 'node:fs';
import {createHash} from 'node:crypto';
import {sunlight} from '../sky.js';
import {studio} from './studio.mjs';

const [path,report]=process.argv.slice(2).filter(v=>!v.startsWith('--'));
if(!path||!report)throw Error('alignment.mjs export.dat report.json [--live] [--touch]');
const live=process.argv.includes('--live'),touch=process.argv.includes('--touch');
const digest=v=>createHash('sha256').update(v).digest('hex');
const channels=['position','normal','index','irradiance','sun'];
const expected=()=>{
  const f=openSync(path,'r'),whole=createHash('sha256');
  const rgba=readFileSync('03/light/vertices.bin'),sun=readFileSync('03/light/sun.bin');
  const {samples}=sunlight(sun.buffer.slice(sun.byteOffset,sun.byteOffset+sun.length),rgba.length/4);
  const scratch=Buffer.alloc(131072);
  function read(n){
    assert(n<=scratch.length);
    let i=0;
    while(i<n){
      const got=readSync(f,scratch,i,n-i,null);
      if(!got)throw Error('Short export');
      i+=got;
    }
    const slice=scratch.subarray(0,n);
    whole.update(slice);
    return slice;
  }
  function part(n){
    const hash=createHash('sha256');
    while(n){const k=Math.min(n,scratch.length);hash.update(read(k));n-=k}
    return hash.digest('hex');
  }
  const groups=read(4).readUInt32LE(),rows=[];
  let vertices=0,triangles=0;
  for(let i=0;i<groups;i++){
    const head=read(24),n=head.readUInt32LE(),t=head.readUInt32LE(4);
    const a=vertices,b=a+n;
    rows.push({n,t,position:part(12*n),normal:part(12*n),index:part(12*t),
      irradiance:digest(rgba.subarray(4*a,4*b)),sun:digest(samples.subarray(a,b))});
    vertices+=n;triangles+=t;
  }
  for(const stride of [64,56])part(read(12).readUInt32LE(8)*stride);
  assert.equal(readSync(f,scratch,0,1,null),0);
  closeSync(f);
  assert.equal(vertices*4,rgba.byteLength);
  return {groups,vertices,triangles,rows,scene:whole.digest('hex')};
};
const ref=expected(),route='/03-preview/?lab&retain&facets&view=eye';
await studio(async p=>{
  const result=await p.evaluate(async()=>{
    const {scene,batches}=lab.world;
    async function hash(a){
      const bytes=new Uint8Array(await crypto.subtle.digest('SHA-256',a));
      return Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
    }
    const rows=[];
    for(const child of scene.children.slice(0,batches)){
      const g=child.geometry;
      const {position,normal,bounce,sunlit}=g.attributes,index=g.userData.fullIndex??g.index.array;
      if(bounce.data.stride!==4||bounce.offset!==0||!bounce.normalized||!sunlit.normalized)
        throw Error('Unexpected GPU attribute layout');
      rows.push({name:child.material.userData.finish||'base',n:position.count,t:index.length/3,
        position:await hash(position.array),normal:await hash(normal.array),
        index:await hash(index instanceof Uint32Array?index:Uint32Array.from(index)),
        irradiance:await hash(bounce.data.array),sun:await hash(sunlit.array)});
    }
    const rendered=performance.getEntriesByType('resource').filter(r=>new URL(r.name).pathname.includes('/03/light/'));
    const versions=rendered.map(r=>new URL(r.name).searchParams.get('v'));
    return {rows,lights:versions,done:lab.stats.done,gl:lab.film.r.getContext().getError()};
  });
  assert.equal(result.gl,0);
  assert(result.done);
  assert.equal(result.rows.length,ref.groups);
  const errors=[];
  for(const [i,r] of result.rows.entries()){
    for(const k of ['n','t',...channels])if(r[k]!==ref.rows[i][k])errors.push([i,r.name,k]);
  }
  if(errors.length)throw Error('Mismatches '+errors.length+' '+JSON.stringify(errors.slice(0,20)));
  const {asset}=await import('../edition.js');
  const {readdirSync}=await import('node:fs');
  const local=readdirSync('03/light').filter(k=>/\.(bin|webp)$/.test(k))
    .map(k=>asset('light/'+k).split('?v=')[1]).sort();
  assert.deepEqual(result.lights.sort(),local);
  const record={route,live,touchEmulation:touch,scene:ref.scene,batches:ref.groups,
    vertices:ref.vertices,triangles:ref.triangles,versions:local.length,mismatches:errors.length,
    orderedHashes:Object.fromEntries(channels.map(k=>[k,digest(result.rows.map(r=>r[k]).join('\n'))]))};
  writeFileSync(report,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
  console.log(record);
},touch?390:900,touch?844:560,{live,touch,dpr:touch?2:1,route});
