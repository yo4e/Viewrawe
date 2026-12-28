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
  let offset=0;
  function read(n){
    assert(n<=scratch.length);
    let i=0;
    while(i<n){
      const got=readSync(f,scratch,i,n-i,null);
      if(!got)throw Error('Short export');
      i+=got;
    }
    const slice=scratch.subarray(0,n);
    whole.update(slice);offset+=n;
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
    rows.push({n,t,normalOffset:offset+12*n,position:part(12*n),normal:part(12*n),index:part(12*t),
      irradiance:digest(rgba.subarray(4*a,4*b)),sun:digest(samples.subarray(a,b))});
    vertices+=n;triangles+=t;
  }
  for(const stride of [64,56])part(read(12).readUInt32LE(8)*stride);
  assert.equal(readSync(f,scratch,0,1,null),0);
  closeSync(f);
  assert.equal(vertices*4,rgba.byteLength);
  return {groups,vertices,triangles,rows,scene:whole.digest('hex')};
};
// The C++ export and the browser must agree on the order of every
// attribute. When a normal differs, read the actual Float32 bytes and
// compare the vectors. Keep the original byte discrepancies in the report.
// --strict treats all of them as failures, including opposite signed zeros.
const strict=process.argv.includes('--strict');
const maxNormalDelta=2**-23;
async function checkNormals(p,i,row,reference){
  const data=await p.evaluate(j=>{
    const a=lab.world.scene.children[j].geometry.attributes.normal.array;
    if(!(a instanceof Float32Array))throw Error('Normal storage');
    const bytes=new Uint8Array(a.buffer,a.byteOffset,a.byteLength);
    let s='';
    for(let k=0;k<bytes.length;k+=16384)s+=String.fromCharCode(...bytes.subarray(k,k+16384));
    return btoa(s);
  },i);
  const a=Buffer.from(data,'base64'),b=Buffer.alloc(reference.n*12);
  assert.equal(a.length,b.length);
  const f=openSync(path,'r');
  try{
    assert.equal(readSync(f,b,0,b.length,reference.normalOffset),b.length);
  }finally{closeSync(f)}
  assert.equal(digest(a),row.normal);assert.equal(digest(b),reference.normal);
  let changed=0,nonzero=0,signedZeros=0,maximum=0,at=0,peak;
  for(let j=0;j<b.length;j+=12){
    const from=[],to=[];
    let different=false;
    for(let k=j;k<j+12;k+=4){
      const x=b.readFloatLE(k),y=a.readFloatLE(k);
      assert(Number.isFinite(x)&&Number.isFinite(y));
      if(b.readUInt32LE(k)!==a.readUInt32LE(k)){
        different=true;
        if(x===0&&y===0)signedZeros++;
      }
      from.push(x);to.push(y);
    }
    if(!different)continue;
    changed++;
    const d=Math.hypot(...from.map((v,k)=>v-to[k]));
    if(d)nonzero++;
    if(d>maximum||!peak){maximum=d;at=j/12;peak={from,to}}
  }
  assert(changed>0);
  return {batch:i,name:row.name,vertices:row.n,changed,nonzero,signedZeros,maximum,at,peak};
}
const ref=expected(),route=(process.argv.includes('--home')?'/':'/03-preview/')+'?lab&retain&facets&view=eye';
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
  const errors=[],normals=[];
  for(const [i,r] of result.rows.entries()){
    for(const k of ['n','t',...channels]){
      if(r[k]===ref.rows[i][k])continue;
      if(k==='normal'&&r.n===ref.rows[i].n){
        const record=await checkNormals(p,i,r,ref.rows[i]);
        normals.push(record);
        console.log('Normal difference',JSON.stringify(record));
        if(record.maximum<=maxNormalDelta&&!strict)continue;
      }
      errors.push([i,r.name,k]);
    }
  }
  if(errors.length)throw Error('Mismatches '+errors.length+' '+JSON.stringify(errors.slice(0,20)));
  const {asset}=await import('../edition.js');
  const {readdirSync}=await import('node:fs');
  const local=readdirSync('03/light').filter(k=>/\.(bin|webp)$/.test(k))
    .map(k=>asset('light/'+k).split('?v=')[1]).sort();
  assert.deepEqual(result.lights.sort(),local);
  const record={route,live,touchEmulation:touch,scene:ref.scene,batches:ref.groups,
    vertices:ref.vertices,triangles:ref.triangles,versions:local.length,mismatches:errors.length,
    normalChecks:{strict,maxNormalDelta,byteMismatchedBatches:normals.length,
      changed:normals.reduce((t,x)=>t+x.changed,0),nonzero:normals.reduce((t,x)=>t+x.nonzero,0),
      maximum:Math.max(0,...normals.map(x=>x.maximum)),normals,
      exportHash:digest(ref.rows.map(r=>r.normal).join('\n'))},
    orderedHashes:Object.fromEntries(channels.map(k=>[k,digest(result.rows.map(r=>r[k]).join('\n'))]))};
  writeFileSync(report,JSON.stringify(record,null,2)+'\n',{flag:'wx'});
  console.log(record);
},touch?390:900,touch?844:560,{live,touch,dpr:touch?2:1,route});
