import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {loopMesh,knit,spanAt,profile,loop} from '../objects/stitch.js';
import {hits} from './overlap.mjs';
import {relief} from '../objects/yarnRelief.js';
const models=[32,48,72].map(n=>loopMesh(n,9));
let tests=0;
for(const a of models)for(const b of models){
  const row=new T.Mesh(a),p=a.attributes.position,q=b.attributes.position;
  for(let j=0;j<9;j++){
    const right=new T.Vector3().fromBufferAttribute(p,p.count-9+j);
    const left=new T.Vector3().fromBufferAttribute(q,j);
    left.x+=knit.w;
    assert.ok(left.distanceTo(right)<.00001);
  }
  for(const i of [-1,0,1]){
    const other=new T.Mesh(b);
    other.position.set(i*knit.w,knit.c,0);
    assert.equal(hits(row,other),false);
    tests++;
  }
}
const y0=relief(1),y1=relief(-1);
let shortest=Infinity;
for(let i=0;i<=512;i++){
  const p=loop(i/512);
  for(let j=0;j<=512;j++){
    const q=loop(j/512);q.y+=knit.c;
    shortest=Math.min(shortest,p.distanceTo(q));
  }
}
console.log({tests,pitch:knit.w,rise:knit.c,length:spanAt(1),shortest,coverage:y0.coverage});
assert.ok(y0.coverage>.9&&y0.coverage<1.);
assert.ok(Math.abs(y0.coverage-y1.coverage)<.002);
