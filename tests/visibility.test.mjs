import * as T from '../vendor/three.module.js';
import {study} from '../src/study.js';
import {compile,transport} from '../src/cluster.js';
import {views} from '../src/navigation.js';
import {cutList} from '../src/visibility.js';
import {readFileSync} from 'node:fs';
import assert from 'node:assert/strict';
function mat(kind,color,opt){const m = new T.MeshStandardMaterial({color,...opt});m.name=kind+'-'+color.toString(16); return m}
const groups=compile(study(mat));
const bytes=readFileSync('assets/indirect.bin');
console.log({bytes:bytes.length,verts:transport(groups,bytes)});
const original=groups.map(m=>m.geometry.index.array.slice());
const count=idx=>idx.reduce((s,v)=>s+v.length/3,0);
const t0=performance.now();const update=cutList(groups);const initMs=performance.now()-t0;
console.log({initMs,groups:groups.length,total:count(original),fine:groups.filter(m=>m.geometry.userData.fullIndex).length,
 extraIndexBytes:groups.reduce((n,m)=>n+(m.geometry.userData.fullIndex?.byteLength||0),0)});
const c=new T.PerspectiveCamera(45,1,.009,32),f=new T.Frustum(),clip=new T.Matrix4();
function pose([x,y,z,a,b,d,fov],aspect=16/9) {
 c.position.set(x,y,z);c.aspect=aspect;c.fov=fov;c.lookAt(a,b,d);
 c.updateProjectionMatrix();c.updateMatrixWorld();
 f.setFromProjectionMatrix(clip.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
}
const rc = new T.Raycaster();rc.near=.009;rc.far=32;
function hit(){rc.setFromCamera({x:0,y:0},c);return rc.intersectObjects(groups.filter(m=>m.visible),false)[0]?.distance}
function version(){return groups.reduce((s,m)=>s+m.geometry.index.version,0)}
function offscreen(p,a,b,c){
 for(const plane of f.planes){
  const {normal:n,constant:t}=plane;
  if(n.x*p[a]+n.y*p[a+1]+n.z*p[a+2]+t<0 &&
     n.x*p[b]+n.y*p[b+1]+n.z*p[b+2]+t<0 &&
     n.x*p[c]+n.y*p[c+1]+n.z*p[c+2]+t<0)return true;
 }
 return false;
}
let omitted=0;
function verify(key){
 update(f,false);
 const center=hit();
 const start=performance.now();
 update(f);
 const once=performance.now()-start;
 const v=version();
 update(f);
 assert.equal(version(),v);
 assert.equal(center,hit());
 let before=0,after=0,coarse=0,triangles=0;
 for(let k=0;k<groups.length;k++){
  const m=groups[k],g=m.geometry,src=original[k],draw=g.index.array;
  const n=m.visible?Math.min(g.drawRange.count,src.length):0;
  if(f.intersectsBox(g.boundingBox)){before++;coarse+=src.length/3}
  if(m.visible){after++;triangles+=n/3}
  const p=g.attributes.position.array;
  let j=0;
  for(let i=0;i<src.length;i+=3) {
    if(j<n&&src[i]===draw[j]&&src[i+1]===draw[j+1]&&src[i+2]===draw[j+2])j+=3;
    else {
      if(!offscreen(p,3*src[i],3*src[i+1],3*src[i+2]))throw Error(key+' lost visible triangle '+k+'/'+i);
      omitted++;
    }
  }
  assert.equal(j,n);
  assert.equal(m.frustumCulled,false);
 }
 console.log(key,{before,after,coarse,triangles,once:+once.toFixed(3),center:+center?.toFixed(4)});
}
for(const [k,[label,a,b]] of Object.entries(views)){pose(a);verify(k);pose(b,390/844);verify(k+'-p');pose([...a.slice(0,-1),5]);verify(k+'-zoom')}
for(let j=0;j<8;j++){const t=j*Math.PI/4;pose([.11,1.43,.57,.11+Math.sin(t),1.3,.57+Math.cos(t),57]);verify('spin'+j)}
function report(times){
 const arr=times.sort((a,b)=>a-b);
 return {mean:arr.reduce((sum,t)=>sum+t,0)/arr.length,p50:arr[Math.floor(arr.length/2)],p95:arr[Math.floor(arr.length*.95)],max:arr.at(-1)};
}
const times=[],same=[];
for(let j=0;j<30;j++){
 const t=j*.018;
 pose([.11,1.43,.57,.11+Math.sin(t),1.13,.57+Math.cos(t),57]);
 let now=performance.now();update(f);times.push(performance.now()-now);
 now=performance.now();update(f);same.push(performance.now()-now);
}
console.log({omitted,motion:report(times),same:report(same)});
update(null,false);
for (let i=0;i<groups.length;i++){
 const m=groups[i];
 assert(m.visible);
 assert.equal(m.geometry.drawRange.count,Infinity);
 assert.deepEqual(m.geometry.index.array,original[i]);
}
console.log('OK');
