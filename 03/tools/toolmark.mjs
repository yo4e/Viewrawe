// Independently measure ring spacing on an uncut meridian of the
// assembled base and test the box response against point quadrature.
import * as T from '../../vendor/three.module.js';
import {mat} from './model.mjs';
import {lamp} from '../objects/lamp.js';
import assert from 'node:assert/strict';

const root=new T.Group();
lamp(root,mat);
const model=root.getObjectByName('Spinning');
const {position:p,uv}=model.geometry.attributes;
const line=[];
const a=new T.Vector3(),b=a.clone();
// Local +x is the direction of the socket before placing the foot.
for(let i=0;i<p.count;i++){
  b.fromBufferAttribute(p,i);
  if(b.length()<.00001)continue;
  const r=Math.hypot(b.x,b.z);
  if(r>.001&&(b.x*.5-b.z*.8660254)**2>1.e-14)continue;
  if(b.x<0)continue;
  line.push([b.clone(),uv.getY(i)]);
}
let max=0;
for(let i=1;i<line.length;i++){
  const dd=line[i][1]-line[i-1][1];
  const d=1000*line[i][0].distanceTo(line[i-1][0]);
  assert(dd>0);
  max=Math.max(max,Math.abs(d-dd));
}
console.log({segments:line.length-1,maximumMM:max});
assert(line.length>=76&&max<.00005);

const sinc=x=>Math.abs(x)<.001/Math.PI?1:Math.sin(Math.PI*x)/(Math.PI*x);
const fade=x=>{const u=Math.min(1,Math.max(0,(x-.42)/.49));return 1-u*u*(3-2*u)};
const step=1/72;
const rows=[];
for(const period of [5.61,9.93]){
  for(const size of [.0125,.05,.1,.2,.45]){
    let peak=0,seen=0,energy=0;
    for(let j=0;j<23;j++){
      const a=j*.5*Math.PI/22;
      const x=size*period*Math.cos(a),y=size*period*Math.sin(a);
      const phase=j*2.399963;
      let ref=0;
      for(let u=0;u<72;u++)for(let v=0;v<72;v++)
        ref+=Math.cos(phase+2*Math.PI*(x*((u+.5)*step-.5)+y*((v+.5)*step-.5)))*step*step;
      const box=sinc(x)*sinc(y);
      const q=box*fade(Math.max(x,y));
      peak=Math.max(peak,Math.abs(ref-Math.cos(phase)*box));
      energy+=q*q/23;
      seen=Math.max(seen,Math.abs(q));
    }
    rows.push({period,size,peak,energy,seen});
    assert(peak<.0006);
    if(size>.3)assert.equal(seen,0);
  }
}
console.table(rows);
