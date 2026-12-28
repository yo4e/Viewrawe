// Compare an isolated textured rectangular source on the GPU with
// projected-area quadrature on the CPU. All coordinates are metres in
// world space. The reference samples the source, never the GGX lobe.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {housing,lobe} from '../shaders/lcd.js';
import {glassPlane,computerPose} from '../objects/computer.js';
import {illuminateAt} from '../shaders/radiator.js';
import {Vector3} from '../../vendor/three.module.js';
const {chromium}=createRequire(import.meta.url)('playwright-core');
const N=Number(process.argv[2]||256),M=Math.round(N*200.21/317.1);
const {PI,sin,cos,hypot,pow,sqrt}=Math;
const face=glassPlane(),up=face.normal.clone().cross(face.axis);
function direction(x,y,z){
  const a=computerPose.yaw;
  return new Vector3(cos(a)*x+sin(a)*z,y,-sin(a)*x+cos(a)*z);
}
const pos=(x,z)=>direction(.001*x,.013,.001*z).add(new Vector3(-.436,.77,-1.317));
function atlas(p){
  // Split the emitting aperture and the reflected floor of the glass.
  // Each row meets the actual rounded boundary. A regular binary mask
  // on the whole cover otherwise changes the emitting width with N.
  const K=Math.max(48,Math.ceil(N*.25)),L=Math.max(48,Math.ceil(M*.25));
  const texels=new Float64Array((N*M+K*L)*4);
  let k=0;
  function domain(w,h,r,X,Y,light){
    for(let j=0;j<Y;j++){
      const y=h*((j+.5)/Y-.5);
      const dy=Math.max(0,Math.abs(y)-.5*h+r),span=w-2*r+2*sqrt(Math.max(0,r*r-dy*dy));
      const area=span*h*1e-6/(X*Y);
      for(let i=0;i<X;i++){
        const x=span*((i+.5)/X-.5);
        const ray=face.origin.clone().addScaledVector(face.axis,x*.001).addScaledVector(up,y*.001).sub(p);
        const inv=1/ray.lengthSq();ray.normalize();
        const facing=-face.normal.dot(ray);
        const angle=facing*inv*area;
        const intensity=light?.89*(.39+.61*sqrt(facing))*(.54+.0017*x+.0019*y):.0044;
        texels[k++]=ray.x;texels[k++]=ray.y;texels[k++]=ray.z;texels[k++]=intensity*angle/PI;
      }
    }
  }
  domain(304,190,4,N,M,true);
  domain(317.1,200.21,10.23,K,L,false);
  return texels;
}
function quadrature(plane,n,v,rough){
  const nv=n.dot(v),a=rough**4,g=sqrt(nv*nv*(1-a)+a);
  let sum=0;
  for(let j=0;j<plane.length;j+=4){
    const x=plane[j],y=plane[j+1],z=plane[j+2];
    const nl=n.x*x+n.y*y+n.z*z;
    if(nl<=0)continue;
    const vh=sqrt(.5*(1+x*v.x+y*v.y+z*v.z));
    const nh=(nl+nv)/Math.max(.000001,2*vh);
    const q=1+nh*nh*(a-1);
    const G=.5/(nl*g+nv*sqrt(nl*nl*(1-a)+a));
    sum+=plane[j+3]*nl*a/(q*q)*G*(.04+.96*pow(1-vh,5));
  }
  return sum;
}
const hold=process.argv.includes('--holdout'),sweep=process.argv.includes('--sweep');
const points=hold?[['panel',86,-79],['top',-119,-32],['thumb',-44,12],['touch',50,71],['bottom',-138,91]]:[['upper',-40,-62],['lower',24,11.7],['control',-118,10],['track',4,66],['edge',145,76]];
const trials=[];
for(const [place,x,z] of points){
  const p=pos(x,z),plane=atlas(p);
  for(const rough of (hold?[.251,.371,.484,.61]:[.217,.33,.455,.565]))for(const [dx,dz]of (hold?[[0,0],[.09,-.11],[-.19,-.085]]:[[.02,-.03],[-.12,.05],[.158,-.159]]))
    for(const elev of [.153,.33,.58,.83,1.16,1.42])for(const yaw of (hold?[-.51,.252,.913]:[-.8,-.22,.45])){
      const n=direction(dx,1,dz).normalize();
      const v=direction(sin(yaw)*cos(elev),sin(elev),cos(yaw)*cos(elev));
      if(n.dot(v)<.054)continue;
      const ref=quadrature(plane,n,v,rough);
      trials.push({place,ref,row:[...p,rough,...n,1,...v,1]});
    }
}
const source=`
vec3 screenPixel(vec2 mm,float level,float f,vec3 ray){
  return vec3(.89*(.39+.61*sqrt(f))*(.54+.0017*mm.x+.0019*mm.y));
}
`;

function design(){
  const tests=[];
  for(const count of [6,8,10,12,16])for(const radius of [.21,.56,.94])for(const jitter of [1,.45,0])tests.push([count,radius,jitter]);
  return tests;
}
const samples=sweep?design():[];
const old=lobe.replace('const int count=16;','int count=quick?6:16;').replace('quick?.94:.146','quick?.297:.146').replace('if(quick)offset.x=mix(.5,offset.x,.45);','');
const testCode=sweep?old.replace(/int count=quick[^;]+;/,'int count=int(plan.x);')
  .replace(/a\*\(quick[^)]+\)/,'a*plan.y'):process.argv.includes('--prior')?old:lobe;
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-networking']});
let values;
try{
  const page=await browser.newPage();
  const shifts=[illuminateAt(0,true),...Array.from({length:48},(_,i)=>illuminateAt(i))];
  values=await page.evaluate(({rows,code,shifts,samples})=>{
    const w=rows.length,h=samples.length||shifts.length;
    const gl=document.createElement('canvas').getContext('webgl2');
    if(!gl.getExtension('EXT_color_buffer_float'))throw Error('Need float target');
    const program=gl.createProgram();
    function stage(type,src){
      const sh=gl.createShader(type);
      gl.shaderSource(sh,'#version 300 es\nprecision highp float;\n'+src);
      gl.compileShader(sh);
      if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw Error(gl.getShaderInfoLog(sh));
      gl.attachShader(program,sh);
    }
    stage(gl.VERTEX_SHADER,`
      void main(){
        vec2 p=vec2(float(gl_VertexID==1),float(gl_VertexID==2));
        gl_Position=vec4(4.*p-1.,0.,1.);
      }
    `);
    stage(gl.FRAGMENT_SHADER,
      'uniform highp sampler2D rows; uniform vec2 areaShift; uniform vec3 plan;\n'+code+`
      out vec4 color;
      void main(){
        int x=int(gl_FragCoord.x);
        vec4 input1=texelFetch(rows,ivec2(0,x),0);
        vec3 n=normalize(texelFetch(rows,ivec2(1,x),0).xyz);
        vec3 v=normalize(texelFetch(rows,ivec2(2,x),0).xyz);
        vec3 p=input1.xyz;
        bool preview=int(gl_FragCoord.y)==0;
        float spin=fract(52.982*fract(dot(vec2(float(x),11.7),vec2(.06711056,.00583715))));
        vec2 shift=fract(areaShift+vec2(spin,.6338*spin));
        if(plan.x>0.)shift.x=mix(.5,shift.x,plan.z);
        vec4 value=displayGGX(p,n,v,vec3(.04),input1.w,shift,preview);
        color=vec4(value.g,0.,0.,1.);
      }`);
    gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const attach=(x,y,b)=>{
      const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA32F,x,y,0,gl.RGBA,gl.FLOAT,b);
      return tex;
    };
    const fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);
    const out=attach(w,h,null);
    gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,out,0);
    attach(3,w,new Float32Array(rows.flat()));
    const shift=gl.getUniformLocation(program,'areaShift');
    const plan=gl.getUniformLocation(program,'plan');
    for(let i=0;i<h;i++){
      gl.viewport(0,i,w,1);
      gl.uniform2f(shift,...shifts[samples.length?0:i]);
      if(samples.length)gl.uniform3f(plan,...samples[i]);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    const data=new Float32Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data);
    if(gl.getError())throw Error('GL validation failed');
    return rows.map((_,j)=>{
      if(samples.length)return samples.map((_,i)=>data[4*(i*w+j)]);
      const previous=data[4*j+1];
      let sum=0;
      const stages=[data[4*j]];
      for(let i=1;i<h;i++){
        sum+=data[4*(i*w+j)];
        if([4,14,24,48].includes(i))stages.push(sum/i);
      }
      return [previous,...stages];
    });
  },{shifts,samples,rows:trials.map(r=>r.row),code:housing+source+testCode});
}finally{await browser.close()}

const errors=new Map();
for(const [i,{place,ref,row}] of trials.entries()){
  const v=values[i];
  assert.ok(v.every(x=>Number.isFinite(x)&&x>=0)&&ref>=0);
  for(const key of [place,String(row[3]),'total']){
    if(!errors.has(key))errors.set(key,{count:0,sum:v.map(()=>0),log:v.map(()=>0),ref:0});
    const r=errors.get(key);r.count++;r.ref+=ref;
    v.forEach((q,k)=>{
      r.sum[k]+=(q-ref)**2;
      r.log[k]+=(Math.log(.02+q)-Math.log(.02+ref))**2;
    });
  }
}
if(sweep){
  const result=errors.get('total');
  console.log('rays radius jitter rms logRMSE');
  for(const [j,row] of samples.entries())console.log(...row,...[result.sum,result.log].map(a=>sqrt(a[j]/result.count).toFixed(7)));
  process.exit(0);
}
console.log('Area reference N',N,M,'| zero contribution, moving, then 4,14,24,48 frames');
for(const [k,r] of errors){
  const label=a=>a.map(q=>Math.sqrt(q/r.count).toFixed(7)).join(' ');
  console.log(k,r.count,(r.ref/r.count).toFixed(7),'rms',label(r.sum),'log',label(r.log));
}
assert.ok(errors.get('total').log.at(-1)<errors.get('total').log[0]);
