// Compare the Fresnel path coefficients on *camera-visible* points.
// Occlusion by the rim is included. Absorption and room radiance are not.
import {studio} from './studio.mjs';
import {glassPath} from '../shaders/reading.js';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {group} from '../forms.js';
import {mat} from '../tools/model.mjs';
import {spectacles} from '../objects/optic.js';
import {front,back} from '../objects/panto.js';
import {soup} from '../tools/overlap.mjs';
const V=(...a)=>new T.Vector3(...a);
const lens=[new T.Sphere(V(0,-97.05,0),100),new T.Sphere(V(0,-169.6,0),170)];
const g=new T.Group(),b=group(g,'Alpine flora',-831,770,-1136,.158);
const frames=group(b,'Reading glasses',3,29.2,12,-.264);
spectacles(frames,mat);
g.updateMatrixWorld(true);
const meshes=[];
g.traverse(o=>{if(o.isMesh)meshes.push({o,tree:soup(o).tree})});
function raycast(line){
 let q=V(),hit={t:Infinity};
 function visit(o,c){
   if(!line.intersectsBox(c.box))return;
   if(c.children){for(const s of c.children)visit(o,s);return}
   for(const {a,b,c:z,i} of c.tris)if(line.intersectTriangle(a,b,z,true,q)){
     const t=q.distanceTo(line.origin);
     if(t<hit.t)hit={point:q.clone(),index:i,t,object:o};
   }
 }
 for(const {o,tree} of meshes)visit(o,tree);
 return hit;
}
const poses={
 "eye": [
  -0.795,
  0.923,
  -1.087,
  -0.793,
  0.81,
  -1.122,
  30
 ],
 "glass": [
  -0.7997669095095614,
  0.8262,
  -1.0795773882384831,
  -0.7918325281707824,
  0.8102,
  -1.1068912234281967,
  19
 ],
 "reverse": [
  -0.891079628193362,
  0.8332,
  -1.1948856160740242,
  -0.8343581210113045,
  0.8082,
  -1.1325344282505692,
  28
 ],
 "profile": [
  -0.7200043256238451,
  0.8142,
  -1.0731020340494009,
  -0.7810844154956452,
  0.8062,
  -1.1228435923407611,
  26
 ],
 "post": [
  -0.8258525588494638,
  0.8072,
  -1.1557649127980567,
  -0.8153907759087512,
  0.8022,
  -1.1264937478451307,
  24
 ]
};
const rim=(x,y)=>{
 let z=y/21.04,b=2*z/(1+Math.sqrt(Math.max(0,1-.512*z))),a=x/(25.43*(1-.054*b));
 return (1-Math.hypot(a,b))*22.8;
};
function fresnel(d,n,k){
 const c=-d.dot(n),z=1-k*k*(1-c*c);
 if(z<0)return {f:1,out:null};
 const b=Math.sqrt(z);
 return {f:.5*(((k*c-b)/(k*c+b))**2+((c-k*b)/(c+k*b))**2),out:d.clone().multiplyScalar(k).addScaledVector(n,k*c-b)};
}
const samples=[],entries=[];
for(const [id,pose] of Object.entries(poses)){
  const cam=new T.PerspectiveCamera(pose[6],1.6,.0055,32);
  cam.position.fromArray(pose);cam.lookAt(V().fromArray(pose,3));cam.updateMatrixWorld();
  const N=1.51872,tier=new Float64Array(88);
  const start=samples.length;
  let tot=0,rw=0;
  const ray=new T.Raycaster();
  for(let u=0;u<168;u++)for(let v=0;v<105;v++){
    ray.setFromCamera(new T.Vector2(u/84-1,1-v/52.5),cam);
    const hit=raycast(ray.ray);
    if(hit.object?.name!=='reader')continue;
    const obj=hit.object,p=obj.worldToLocal(cam.position.clone()).multiplyScalar(1000);
    let q=obj.worldToLocal(hit.point.clone()).multiplyScalar(1000);
    const r=Math.hypot(q.x,q.z);
    if(rim(q.x,q.z)<.05)continue;
    let a=Math.abs(q.y-back(r))<Math.abs(q.y-front(r))?1:0,n=q.clone().sub(lens[a].center).normalize().multiplyScalar(a?-1:1);
    const d=q.clone().sub(p).normalize();
    if(d.dot(n)>=0)continue;
    const entry=fresnel(d,n,1/N);tot++;tier[0]+=entry.f;
    const s={point:[q.x,q.y,q.z,a],dir:[d.x,d.y,d.z,0],late:0,soft:0};
    samples.push(s);
    let w=1-entry.f,soft=w,t=entry.out;
    for(let i=1;i<tier.length&&Math.max(w,soft)>.00001;i++){
      const x=new T.Ray(q,t).intersectSphere(lens[1-a],V());
      if(!x){rw+=w;break}
      const inset=rim(x.x,x.z);
      if(inset<0){rw+=w;w=0}
      soft*=T.MathUtils.smoothstep(inset,-.035,.026);
      if(w<=0&&soft<=0)break;
      const m=x.clone().sub(lens[1-a].center).normalize().multiplyScalar(a?-1:1);
      const f=fresnel(t,m,N);
      tier[i]+=w*(1-f.f);
      if(i>2)s.late+=w*(1-f.f);
      if(i>2)s.soft+=soft*(1-f.f);
      soft*=f.f;
      w*=f.f;
      q=x;t=t.reflect(m);a=1-a;
    }
  }
  assert.ok(tot>0);
  const after=k=>tier.slice(k+1).reduce((a,b)=>a+b)/tot;
  entries.push({id,start,tot});
  const coeff=[tier[0]/tot,tier[1]/tot,tier[2]/tot,rw/tot,...[2,12,24,34,54].map(after)];
  console.log(id,tot,'F T G rim >2 >12 >24 >34 >54',...coeff.map(x=>x.toFixed(6)));
  assert.ok(Math.abs(coeff[0]+coeff[1]+coeff[2]+coeff[3]+coeff[4]-1)<.00002);
}

const w=256,h=Math.ceil(samples.length/w);
const points=new Float32Array(w*h*4),dirs=new Float32Array(w*h*4);
samples.forEach((s,i)=>{points.set(s.point,i*4);dirs.set(s.dir,i*4)});
await studio(async page=>{
  const data=await page.evaluate(async ({w,h,points,dirs,glassPath})=>{
    const T=await import('../vendor/three.module.js');
    const {r,present,eye}=lab.film;
    const uniform=a=>{
      const t=new T.DataTexture(new Float32Array(a),w,h,T.RGBAFormat,T.FloatType);
      t.needsUpdate=true;return {value:t};
    };
    const target=new T.WebGLRenderTarget(w,h,{type:T.FloatType,depthBuffer:false});
    const screen=new T.Mesh(present.geometry,new T.ShaderMaterial({
      vertexShader:present.material.vertexShader,uniforms:{P:uniform(points),D:uniform(dirs)},depthWrite:false,
      fragmentShader:glassPath+`
        uniform sampler2D P,D;
        void main(){
          vec4 p=texelFetch(P,ivec2(gl_FragCoord.xy),0);
          vec3 d=texelFetch(D,ivec2(gl_FragCoord.xy),0).xyz;
          if(dot(d,d)<.5){gl_FragColor=vec4(0.);return;}
          vec3 n=p.w<.5?normalize(p.xyz+vec3(0.,97.05,0.)):-normalize(p.xyz+vec3(0.,169.6,0.));
          Path ray=crownRay(p.xyz,normalize(d),n,crown.y);
          float late=0.;
          bool toBack=p.w<.5;
          for(int j=2;j<54;j++){
            if(ray.more<.00018)break;
            vec3 outRay;
            float w=nextExit(ray,toBack,crown.y,outRay);
            if(w>.000032)late+=w;
            toBack=!toBack;
          }
          gl_FragColor=vec4(ray.T+ray.F+ray.G,late,ray.rail,ray.more);
        }
      `
    }));
    const old=r.getRenderTarget();r.setRenderTarget(target);r.render(screen,eye);
    const raw=new Float32Array(4*w*h);
    r.readRenderTargetPixels(target,0,0,w,h,raw);
    r.setRenderTarget(old);return [...raw];
  },{w,h,points:[...points],dirs:[...dirs],glassPath});
  for(const {id,start,tot} of entries){
    const err=[],filtered=[];
    let tail=0,balance=0,low=1,high=0,bias=0;
    for(let i=start;i<start+tot;i++){
      const [early,late,wall,remaining]=data.slice(4*i,4*i+4);
      const sum=early+late+wall;
      high=Math.max(high,sum);low=Math.min(low,sum);
      balance+=sum;
      bias+=late-samples[i].late;
      tail+=remaining;
      err.push(Math.abs(late-samples[i].late));
      filtered.push(Math.abs(late-samples[i].soft));
    }
    err.sort((a,b)=>a-b);filtered.sort((a,b)=>a-b);
    const row=[low,balance/tot,high,bias/tot,tail/tot,...[.5,.99,1].map(q=>err[Math.floor(q*(tot-1))]),filtered[Math.floor(.99*(tot-1))],filtered.at(-1)];
    console.log(id,'min mean max bias tail P50 P99 max filtered99 filteredMax',...row.map(x=>x.toFixed(7)));
    assert.ok(high<1.00001&&low>.999&&filtered.at(-1)<.005&&balance/tot>.999&&Math.abs(bias/tot)<.002);
  }
},512,320);
