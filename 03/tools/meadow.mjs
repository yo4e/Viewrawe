// Test the exact GLSL ray construction independently of the glass, its
// ripples and the colour filters. Follow one fixed PATCH of the approximate
// meadow through the opening, displacing the eye on all three axes.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {glass,nearGrass} from '../shaders/window.js';
import {glazing} from '../objects/sash.js';

let seed=93381;
const range=(a,b)=>a+(b-a)*((seed=Math.imul(seed,1664525)+1013904223>>>0)*2**-32);
const V=(...q)=>new T.Vector3(...q);
const points=[],records=[],batch=512;
function point(p,eye,o){
  const a=(o.origin.z-eye.z)/(p.z-eye.z);
  if(a<=0||a>=1)return false;
  const q=eye.clone().lerp(p,a).sub(o.origin);
  return Math.abs(q.x)<o.w*.5-.034&&Math.abs(q.y)<o.h*.5-.034;
}
for(const o of glazing()){
  const sign=o.normal.z;
  let n=0,attempt=0;
  while(n<batch&&attempt++<100000){
    const z=range(.32,1.58);
    const eye=o.origin.clone().add(V(range(-.61,.61),range(-.035,.238),sign*z));
    const x=range(-1,1),p=o.origin.clone().add(V(o.w*x*.393,-o.h*range(.084,.413),0));
    const ray=p.sub(eye).normalize();
    if(ray.y>=-.06)continue;
    // Independent intersection by bisection in metres. Exclude the
    // narrow smoothed join to the infinitely distant hills.
    let lo=0,hi=78;
    function at(m){
      const a=eye.clone().addScaledVector(ray,m);
      const r=Math.hypot(a.x,a.z);
      return a.y+3.76+.061*r+.034*a.z+.025*a.x-.03*a.x*a.z/r;
    }
    if(at(hi)>=0)continue;
    for(let i=0;i<53;i++){const m=(lo+hi)*.5;if(at(m)<0)hi=m;else lo=m}
    const hit=eye.clone().addScaledVector(ray,hi);
    const path=[eye,eye.clone().add(V(.116,0,0)),eye.clone().add(V(0,.093,0)),eye.clone().add(V(0,0,.163*sign))];
    if(!path.every(q=>point(hit,q,o)))continue;
    points.push(hit);
    for(const q of path)records.push([...q.toArray(),0,...hit.clone().sub(q).normalize().toArray(),0,...o.origin.toArray(),0]);
    n++;
  }
  assert.equal(n,batch);
}
const s={uniforms:{}};
glass(s,'meadow');
const functions=s.fragmentShader.slice(s.fragmentShader.indexOf('vec3 approximation'),s.fragmentShader.indexOf('vec2 latitude'));
await studio(async page=>{
  const result=await page.evaluate(async({records,functions,nearGrass})=>{
    const T=await import('./vendor/three.module.js');
    const {r,eye,integrate}=lab.film;
    if(!r.extensions.has('EXT_color_buffer_float'))throw Error('Float measurement target required');
    const data=new T.DataTexture(new Float32Array(records.flat()),3,records.length,T.RGBAFormat,T.FloatType);
    data.needsUpdate=true;
    const target=new T.WebGLRenderTarget(3,records.length,{type:T.FloatType,depthBuffer:false});
    const shader=new T.ShaderMaterial({uniforms:{testData:{value:data}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:`
        uniform highp sampler2D testData;
        vec3 eyePoint,glassOrigin;
        ${functions.replaceAll('cameraPosition','eyePoint')}
        void main(){
          int j=int(gl_FragCoord.y);
          eyePoint=texelFetch(testData,ivec2(0,j),0).xyz;
          vec3 v=texelFetch(testData,ivec2(1,j),0).xyz;
          glassOrigin=texelFetch(testData,ivec2(2,j),0).xyz;
          float k;
          vec3 dir=fieldRay(v,eyePoint,k);
          if(gl_FragCoord.x<1.)dir=approximation(v);
          if(gl_FragCoord.x>2.)dir.y-=${nearGrass}*k;
          gl_FragColor=vec4(normalize(dir),k);
        }`});
    const quad=new T.Mesh(integrate.geometry,shader);
    r.setRenderTarget(target);r.render(quad,eye);r.setRenderTarget(null);
    const output=new Float32Array(12*records.length);
    r.readRenderTargetPixels(target,0,0,3,records.length,output);
    target.dispose();shader.dispose();data.dispose();
    return Array.from(output);
  },{records,functions,nearGrass});
  const step=4096/(2*Math.PI);
  const labels=['slope','ground','detail'];
  const at=(i,j,k)=>V().fromArray(result,48*i+12*j+4*k).normalize();
  const angle=(v,u)=>step*Math.atan2(v.clone().cross(u).length(),v.dot(u));
  for(let k=0;k<3;k++){
    let peak=0;
    const axes=[[],[],[]];
    for(const [i,p] of points.entries()){
      const ref=at(i,0,k),expected=p.clone().sub(V(0,-3.76+1.74+(k===2?nearGrass:0),0)).normalize();
      assert.ok(ref.length()>.999);
      for(let j=0;j<4;j++){
        const q=at(i,j,k);
        peak=Math.max(peak,angle(q,expected));
        if(j)axes[j-1].push(angle(ref,q));
      }
    }
    console.log(labels[k],JSON.stringify({points:points.length,peak,
      drift:axes.map(values=>{values.sort((a,b)=>a-b);return{median:values[values.length/2],p99:values[Math.floor(.99*values.length)],peak:values.at(-1)}})}));
    if(k)assert.ok(peak<.04);
  }
},384,240,{live:process.argv.includes('--live')});
