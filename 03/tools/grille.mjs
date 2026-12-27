// Read actual GPU hits. Compare their depths and normals to a much
// denser explicit triangular drill hole. No reference images.
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {rnd} from '../forms.js';
import {bit,steps} from '../shaders/boring.js';
import {studio} from './studio.mjs';

const W=128,H=72,rng=rnd(98691),rays=new Float32Array(W*H*4);
for(let i=0;i<W*H;i++){
  const t=rng()*2*Math.PI,r=Math.sqrt(rng())*.26897;
  const a=rng()*2*Math.PI,v=Math.tan((i%86)*Math.PI/180);
  rays.set([r*Math.cos(t),r*Math.sin(t),v*Math.cos(a),v*Math.sin(a)],4*i);
}
let values;
await studio(async page=>{
  values=await page.evaluate(async({W,H,rays,bit})=>{
    const T=await import('../vendor/three.module.js');
    const {r,eye,present}=lab.film;
    const input=new T.DataTexture(new Float32Array(rays),W,H,T.RGBAFormat,T.FloatType);
    input.needsUpdate=true;
    const out=new T.WebGLRenderTarget(W,H,{type:T.FloatType,depthBuffer:false});
    const test=new T.Mesh(present.geometry,new T.ShaderMaterial({
      vertexShader:present.material.vertexShader,uniforms:{directions:{value:input}},
      depthWrite:false,depthTest:false,
      fragmentShader:bit+`
        uniform sampler2D directions;
        void main(){
          vec4 v=texelFetch(directions,ivec2(gl_FragCoord.xy),0);
          gl_FragColor=boreHit(v.xy,v.zw);
        }
      `
    }));
    const result=new Float32Array(W*H*4);
    r.setRenderTarget(out);r.render(test,eye);r.readRenderTargetPixels(out,0,0,W,H,result);
    r.setRenderTarget(null);return Array.from(result);
  },{W,H,rays:Array.from(rays),bit});
},482,328);

const tmp=new T.Vector3(),ray=new T.Ray();
const count=Number(process.argv[2]??256);
assert.ok(Number.isInteger(count)&&count>=64&&count<=2048);
const rings=steps.map(([h,r])=>Array.from({length:count},(_,i)=>{
  const t=i*Math.PI*2/count;
  return new T.Vector3(r*Math.cos(t),-h,r*Math.sin(t));
}));
const wall=[];
function add(a,b,c){
  const n=new T.Triangle(a,b,c).getNormal(new T.Vector3());
  if(n.dot(a)>0)n.negate();
  wall.push({a,b,c,n});
}
for(let j=1;j<rings.length;j++){
  const p=rings[j-1],q=rings[j];
  for(let i=0;i<count;i++){
    const k=(i+1)%count;
    add(p[i],p[k],q[k]);add(q[k],q[i],p[i]);
  }
}
let membrane=0,disagreement=0,reversed=0,peak=0,total=0,dotMin=1,worstZ=0;
const axis=new T.Vector3(0,1,0),N=new T.Vector3(),errs=[];
for(let j=0;j<rays.length;j+=4){
  ray.origin.set(rays[j],0,rays[j+1]);
  ray.direction.set(rays[j+2],-1,rays[j+3]).normalize();
  let depth=steps.at(-1)[0],face=axis;
  for(const {a,b,c,n} of wall){
    if(ray.intersectTriangle(a,b,c,false,tmp)&&-tmp.y<depth){
      depth=-tmp.y;face=n;
    }
  }
  if(face===axis)membrane++;
  const v=values[j+3],vec=N.fromArray(values,j);
  assert.ok(Math.abs(vec.length()-1)<.0002&&v>=0&&v<=.361001);
  const e=Math.abs(depth-v);
  errs.push(e);peak=Math.max(peak,e);total+=e*e;
  if(vec.dot(ray.direction)>1.e-5)reversed++;
  if((face===axis)!==(vec.y>.9999))disagreement++;
  else dotMin=Math.min(dotMin,vec.dot(face));
  worstZ=Math.max(worstZ,vec.dot(ray.direction));
}
errs.sort((a,b)=>a-b);
const rms=Math.sqrt(total/errs.length);
console.log({rays:errs.length,facets:wall.length,membrane,reversed,rmsMM:rms,
  disagreement,p99MM:errs[Math.floor(errs.length*.99)],maxMM:peak,dotMin,worstZ});
assert.ok(rms<.0002&&peak<.005&&reversed===0&&membrane>500);
