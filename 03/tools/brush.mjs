// Validate the common upholstery field independently of shader compilation.
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {mat} from './model.mjs';
import {group} from '../forms.js';
import {upholstery} from '../objects/salon.js';
import {cushions} from '../objects/cushions.js';
import {binsOf,populate,stride} from '../fuzz.js';
import {brush,pressure} from '../brush.js';

const scene=new T.Group();
cushions(group(scene,'Fireside chair',1160,0,-260,-.62),upholstery(mat));
const a=new T.Vector3(),b=new T.Vector3();
const report={};
for(const {geometry:g,material:m} of compile(scene)){
  const key=m.userData.finish;
  const {position:p,normal:n,uv,color}=g.attributes;
  brush(g,key);
  const {napBias:d}=g.attributes;
  assert.equal(d.count,p.count);
  const r=report[key]??={count:0,shortest:1,minDot:1,error:0};
  for(let i=0;i<d.count;i++){
    a.fromBufferAttribute(d,i);b.fromBufferAttribute(n,i);
    const len=a.length(),dp=a.dot(b)/len;
    r.count++;
    r.shortest=Math.min(r.shortest,len);
    r.minDot=Math.min(r.minDot,dp);
    r.error=Math.max(r.error,Math.abs(len-(1-.387*pressure(key,uv,color,i))));
  }
  assert(r.minDot>.61&&r.error<.00003&&r.shortest>.6129);
}
assert.deepEqual(Object.keys(report).sort(),['piping','upholstered','velour']);
console.table(report);
// The strand buffer and the fragment varying must be the same affine
// interpolation. Find the weights independently from the root coordinates.
const g=new T.BufferGeometry();
const p=[[0,0,0],[.019,0,0],[0,0,-.017]];
for(const [key,values] of Object.entries({position:p,normal:p.map(()=>[0,1,0]),
  uv:[[42,0],[.5,0],[4,0]],color:[[0,0,.05],[0,0,.72],[0,0,.34]],bounce:p.map(()=>[.5,.5,.5])})){
  g.setAttribute(key,new T.Float32BufferAttribute(values.flat(),values[0].length));
}
g.setIndex([0,1,2]);brush(g,'velour');
const sample=populate(binsOf(g)[0],1024,{hue:[1,1,1]});
let drift=0;
for(let j=0;j<sample.length;j+=stride){
  const y=sample[j]/.019,z=-sample[j+2]/.017;
  const weights=[1-y-z,y,z];
  a.set(0,0,0);
  for(let k=0;k<3;k++)a.addScaledVector(b.fromBufferAttribute(g.attributes.napBias,k),weights[k]);
  drift=Math.max(drift,a.distanceTo(b.fromArray(sample,j+16)));
}
console.log({strandInterpolationMax:drift});
assert(drift<2e-7);
