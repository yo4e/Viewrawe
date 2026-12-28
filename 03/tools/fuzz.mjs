// Check deterministic neighbourhoods and channel order independently of
// Chrome. Vary the lamp visibility beside a constant, known RGB signal.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {binsOf,populate,stride} from '../fuzz.js';
const g=new T.BufferGeometry();
g.setAttribute('position',new T.Float32BufferAttribute([0,0,0,.019,0,0,0,0,-.017],3));
g.setIndex([0,1,2]);
g.computeVertexNormals();
g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,1],2));
const bytes=new Uint8Array([51,102,204,0, 51,102,204,233, 51,102,204,119]);
const medium=new T.InterleavedBuffer(bytes,4);
g.setAttribute('bounce',new T.InterleavedBufferAttribute(medium,3,0,true));
const bins=binsOf(g);
assert.equal(bins.length,1);
assert.ok(Math.abs(bins[0].area-.019*.017/2)<1e-10);
const finish={hue:[1,1,1]};
const a=populate(bins[0],127,finish);
const b=populate(bins[0],1535,finish);
assert.deepEqual(a,b.slice(0,a.length));
for(let i=0;i<b.length;i+=stride){
  assert.ok(b[i]>=0&&b[i+1]===0&&b[i+2]<=0);
  assert.ok(b[i]/.019-b[i+2]/.017<=1.0000001);
  assert.equal(b[i+4],1);
  assert.deepEqual(Array.from(b.slice(i+16,i+19)),[0,0,0]);
  assert.ok(Math.abs(b[i+7]-4*b[i+6])<1e-6);
  assert.ok(Math.abs(b[i+8]-16*b[i+6])<1e-6);
}
assert.ok(b.every(Number.isFinite));
console.log('Irradiance interpolation, repeatable prefix and strand placement OK.');
