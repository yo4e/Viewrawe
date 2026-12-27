import * as T from '../../vendor/three.module.js';
import {sunlight} from '../sky.js';
import {model} from './model.mjs';
import {illuminate} from '../materials.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';

const file=name=>new URL('../light/'+name+'.bin',import.meta.url);
const count=fs.statSync(file('vertices')).size/4;
const raw=fs.readFileSync(file('sun'));
const encoded=raw.buffer.slice(raw.byteOffset,raw.byteOffset+raw.byteLength);
const {samples,rotation,uniforms}=sunlight(encoded,count);
assert.throws(()=>sunlight(encoded,count+1));
assert.throws(()=>sunlight(encoded.slice(0,-1),count));
const input=fs.readFileSync(new URL('alps.bin',import.meta.url));
const lon=input.readFloatLE(0),lat=input.readFloatLE(4);
const mapped=uniforms.sunAxis.value.clone().applyMatrix3(uniforms.outerView.value);
const err=Math.hypot(Math.atan2(mapped.z,mapped.x)-lon,Math.asin(mapped.y)-lat);
assert.ok(err<1e-6);
assert.ok(samples.some(n=>n>0));
const materials=new Set();
model().traverse(o=>{if(o.isMesh)materials.add(o.material)});
let receivers=0,shaders=0;
for(const m of materials){
  const shader={...T.ShaderLib.standard, uniforms:{}};
  illuminate(m,uniforms);
  m.onBeforeCompile(shader);
  const u=m.userData;
  if(u.pane||u.printPane)continue;
  const text=shader.fragmentShader;
  assert.equal(text.split('float solarHit=vSolar;').length,2);
  assert.equal(text.split('finish*solarGGX(').length,2);
  if(u.receive||u.writingSurface||u.desk||u.finish==='oak'||u.pileBed){
    receivers++;
    assert.ok(text.includes('solarHit=mix'));
  }
  shaders++;
}
console.log({count,raySamples:samples.reduce((n,k)=>n+(k>0),0),bytes:raw.length,
  rotation,power:uniforms.sunPower.value,angularError:err,shaders,receivers});
