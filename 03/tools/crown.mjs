// Three-colour lens paths. Double-precision sphere intersections and
// a reciprocal path check against the fragment shader used by the scene.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {glassPath} from '../shaders/reading.js';
import {front,back} from '../objects/panto.js';
import {rnd,tau} from '../forms.js';

const grazing=process.argv.includes('--grazing');
const W=144,H=96,count=W*H;
const V=(...a)=>new T.Vector3(...a);
const lens=[new T.Sphere(V(0,-97.05,0),100),new T.Sphere(V(0,-169.6,0),170)];
const reference=(a,b,x,index)=>{
  const s=lens[a],q=lens[1-a];
  const n=x.clone().sub(s.center).normalize().multiplyScalar(a?-1:1);
  function go(d,N,k){
    const c=-d.dot(N),z=1-k*k*(1-c*c);
    return z<0?null:d.clone().multiplyScalar(k).addScaledVector(N,k*c-Math.sqrt(z));
  }
  const d=go(b,n,1/index),p=new T.Ray(x,d).intersectSphere(q,V());
  const m=p.clone().sub(q.center).normalize().multiplyScalar(a?-1:1);
  const out=go(d,m,index),v=d.clone().reflect(m);
  const r=new T.Ray(p,v).intersectSphere(s,V());
  const f=r.clone().sub(s.center).normalize().multiplyScalar(a?1:-1);
  const ghost=go(v,f,index),old=go(v,n.clone().negate(),index);
  return {d,p,m,v,out,r,ghost,old};
};
const rng=rnd(259);
const A=new Float32Array(4*count),B=new Float32Array(4*count);
for(let i=0;i<count;i++){
  const a=i%2;
  const phi=tau*rng(),u=Math.sqrt(rng());
  const x=u*16.4*Math.cos(phi),z=u*12*Math.sin(phi);
  const p=V(x,(a?back:front)(Math.hypot(x,z)),z);
  const n=p.clone().sub(lens[a].center).normalize().multiplyScalar(a?-1:1);
  const tangent=V(1,0,0).cross(n).normalize();
  const turn=tau*rng(),angle=(grazing?67+22.7*rng():.26+66.6*rng())*tau/360;
  const d=n.clone().multiplyScalar(-Math.cos(angle)).addScaledVector(tangent,Math.sin(angle)*Math.cos(turn))
    .addScaledVector(V().crossVectors(n,tangent),Math.sin(angle)*Math.sin(turn));
  p.toArray(A,i*4);A[i*4+3]=a;
  d.toArray(B,i*4);B[i*4+3]=i%3;
}
const data=await studioData();
const dist=[],old=[],angular=[],ghost=[],points=[],chroma=[];
let ctCPU=0,ctGPU=0,countT=0,countG=0,energy=0,through=0;
function angle(a,b){return Math.atan2(V().crossVectors(a,b).length(),a.dot(b))*360/tau}
for(let i=0;i<count;i++){
  const j=i*4,a=A[j+3],x=V().fromArray(A,j),direction=V().fromArray(B,j).normalize();
  const index=[1.51432,1.51872,1.52238][B[j+3]];
  const r=reference(a,direction,x,index);
  const t=data[0][j+3],g=data[1][j+3],f=data[2][j+3];
  energy=Math.max(energy,t+g+f);
  if(r.out)ctCPU++;
  if(t>.0001)ctGPU++;
  if(!r.out||t<.0001)continue;
  countT++;
  const pos=V().fromArray(data[0],j);
  dist.push(pos.distanceTo(r.p));
  angular.push(angle(V().fromArray(data[2],j),r.out));
  // For the reciprocity test start on the exact double-precision surface.
  // GPU inputs A are rounded to float32 and generally lie just off it.
  const exact=V(x.x,(a?back:front)(Math.hypot(x.x,x.z)),x.z);
  const forward=reference(a,direction,exact,index);
  const rev=reference(1-a,forward.out.clone().negate(),forward.p,index);
  through=Math.max(through,exact.distanceTo(rev.p));
  if(g>.00001&&r.ghost){
    countG++;
    ghost.push(angle(V().fromArray(data[1],j),r.ghost));
    if(r.old)old.push(angle(r.ghost,r.old));
    points.push(r.r.distanceTo(x));
  }
  if(a===0&&r.out.y<-.4){
    const point=n=>{
      const q=reference(a,direction,x,n);
      return q.p.clone().addScaledVector(q.out,(-11.84-q.p.y)/q.out.y);
    };
    chroma.push(point(1.51432).distanceTo(point(1.52238)));
  }
}
console.log({ctCPU,ctGPU,count,countT,countG,energy,through});
for(const [key,values] of Object.entries({dist,angular,ghost,old,points,chroma})){
  values.sort((a,b)=>a-b);
  console.log(key,'n',values.length,'metrics',...[.5,.95,1].map(t=>+values[Math.floor(t*(values.length-1))].toFixed(8)));
}
assert.ok(countG>(grazing?.60:.88)*count&&countT>(grazing?.71:.95)*count&&energy<=1.00001);
assert.ok(Math.max(ctCPU-countT,ctGPU-countT)<=2);
assert.ok(dist.at(-1)<.00012&&angular.at(-1)<(grazing?.009:.001)&&ghost.at(-1)<(grazing?.015:.003)&&through<1e-9);
async function studioData(){
  let output;
  await studio(async page=>{
    output=await page.evaluate(async({W,H,A,B,glassPath})=>{
      const T=await import('../vendor/three.module.js');
      const {r,present,eye}=lab.film;
      const make=a=>{
        const t=new T.DataTexture(new Float32Array(a),W,H,T.RGBAFormat,T.FloatType);
        t.needsUpdate=true;return {value:t};
      };
      const which={value:0};
      const target=new T.WebGLRenderTarget(W,H,{type:T.FloatType,depthBuffer:false});
      const screen=new T.Mesh(present.geometry,new T.ShaderMaterial({
        vertexShader:present.material.vertexShader,uniforms:{A:make(A),B:make(B),which},depthWrite:false,
        fragmentShader:glassPath+`
          uniform sampler2D A,B;uniform int which;
          void main(){
            vec4 a=texelFetch(A,ivec2(gl_FragCoord.xy),0),b=texelFetch(B,ivec2(gl_FragCoord.xy),0);
            vec3 n=a.w<.5?normalize(a.xyz+vec3(0.,97.05,0.)):-normalize(a.xyz+vec3(0.,169.6,0.));
            Path v=crownRay(a.xyz,normalize(b.xyz),n,crown[int(b.w)]);
            gl_FragColor=which==0?vec4(v.outPoint,v.T):which==1?vec4(v.ghost,v.G):vec4(v.march,v.F);
          }
        `
      }));
      r.setRenderTarget(target);
      const data=[];
      for(let i=0;i<3;i++){
        which.value=i;r.render(screen,eye);
        const tmp=new Float32Array(4*W*H);
        r.readRenderTargetPixels(target,0,0,W,H,tmp);data.push([...tmp]);
      }
      r.setRenderTarget(null);return data;
    },{W,H,A:[...A],B:[...B],glassPath});
  },480,300);
  return output;
}
