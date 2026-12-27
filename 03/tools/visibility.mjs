// Compare the previous spatial bins, interval traversal alone, and
// conservative occlusion at the same principal-camera poses.
import * as T from '../../vendor/three.module.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {model} from './model.mjs';
import {compile} from '../../src/cluster.js';
import {cutList} from '../../src/visibility.js';
import {views,sections} from '../views.js';
import {survey} from '../survey.js';
import {screening} from '../screening.js';
const groups=compile(model());
const old=cutList(groups),bvh=survey(groups);
const masks=fs.readFileSync(new URL('../shields.bin',import.meta.url));
const c=new T.PerspectiveCamera(48,1.6,.0055,32),P=new T.Matrix4(),f=new T.Frustum();
function pose(q){
  c.position.fromArray(q);c.lookAt(...q.slice(3,6));c.fov=q[6];
  c.updateProjectionMatrix();c.updateMatrixWorld();
  f.setFromProjectionMatrix(P.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse));
}
const rows=Object.values(sections).flat().map(k=>[k,views[k]]);
const volume=()=>groups.reduce((s,o)=>s+(o.visible?Math.min(o.geometry.drawRange.count,o.geometry.index.count)/3:0),0);
const t0=performance.now(),ref=[];
for(const [,p] of rows){pose(p[1]);old(f);ref.push(volume())}
old(null,false);
const total=volume();
const t1=performance.now();
const update=screening(bvh,masks.buffer.slice(masks.byteOffset,masks.byteOffset+masks.byteLength));
const base=[],visible=[];
for(const cap of [0,1,2,4,8,12,16]){
  let t=performance.now(),examined=0,tri=0,candidates=0,losers=0,bytes=0;
  for(const [i,[key,p]] of rows.entries()){
    pose(p[1]);update(f,true,c.position,cap);
    const stat=update.stats;
    const n=volume();assert.equal(n,stat.submitted);
    if(!cap)base.push(n);
    else assert.ok(n<=base[i]);
    if(cap===16)visible.push(n);
    examined+=stat.examined;candidates+=stat.candidates;
    losers+=stat.skipped;bytes+=stat.copies;tri+=n;
  }
  console.log({cap,ms:+(performance.now()-t).toFixed(3),examined,tri,candidates,losers,bytes});
}
console.log('total',total,'old ms',(t1-t0).toFixed(3),'submitted',ref.reduce((a,b)=>a+b));
for(const [i,[key]] of rows.entries())console.log(key,ref[i],base[i],visible[i],base[i]-visible[i]);
update(null,false);
assert.equal(volume(),total);
for(const {geometry:g}of groups)assert.deepEqual(g.index.array,g.userData.fullIndex);
