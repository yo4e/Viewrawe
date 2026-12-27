// Sample the actual WebGL2 shader against independent surface-area quadrature.
// The benchmark varies orientation at fixed points, with unoccluded direct light.
// All rows use the green component and fix Fresnel F0 = 0.52.
import {createRequire} from 'node:module';
import {radiator,illuminateAt} from '../shaders/radiator.js';
import {Vector3} from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
const {chromium}=createRequire(import.meta.url)('playwright-core');
// Previous approximation (checkpoint 34) for the same normals.
const previous=`
    vec3 oldGGX(vec3 p, vec3 n, vec3 v, float rough, vec3 f0,float visible){
      vec3 toLight=vec3(-.83,1.103,-1.417)-p;
      if(visible<.001||toLight.y<-.023||dot(toLight,toLight)>1.5)return vec3(0.);
      float nv=max(.018,dot(n,v));
      float a=rough*rough;
      vec3 sum=vec3(0.);
      // Six strata along the length; broaden in the transverse direction
      // by the apparent radius of the opal cylinder.
      for(int i=0;i<6;i++){
        vec3 d=toLight+vec3(.161*((float(i)+.5)/6.-.5),0.,0.);
        float dd=dot(d,d);
        vec3 l=d*inversesqrt(dd);
        float nl=dot(l,n);
        if(nl<=.0)continue;
        vec3 h=normalize(v+l);
        float nh=max(0.,dot(n,h));
        float a2=min(1.,a*a+.00031/(dd+.00017));
        float q=1.+nh*nh*(a2-1.);
        float gv=nl*sqrt(nv*nv*(1.-a2)+a2);
        float gl=nv*sqrt(nl*nl*(1.-a2)+a2);
        float G=.5/max(.0001,gv+gl);
        float D=a2/(q*q);
        vec3 F=mix(f0,vec3(1.),pow(1.-clamp(dot(v,h),0.,1.),5.));
        sum+=F*(D*G*nl/(dd+.0169));
      }
      return sum*(visible*sourceScale/6.)*vec3(.171,.102,.046);
    }
`;
const {PI,cos,sin,sqrt,max,min,hypot}=Math;
const v=(x,y,z)=>new Vector3(x,y,z);
const centre=v(-.83,1.103,-1.417);
const trials=[
  ['arm',v(-.786,.996,-1.415),v(-.27,.39,1)],
  ['plate',v(-.892,.786,-1.41),v(.23,.46,1)],
  ['shelf',v(-.813,.958,-1.593),v(.12,.14,1)],
  ['tip',v(-.928,1.069,-1.402),v(.36,-.481,.71)],
  ['cover',v(-.825,.802,-1.07),v(.1,.73,.84)]
];

function emitters(p,eye,N){
  const d=centre.clone().sub(p),R=.0178;
  const data=new Float64Array(N*N*3*8);
  let i=0;
  function add(x,y,z,nx,ny,nz,power){
    const r=hypot(x,y,z),l=-x*nx-y*ny-z*nz;
    if(l<=0)return;
    const w=48*power*l/(PI*r*r*r);
    x/=r;y/=r;z/=r;
    const hx=x+eye.x,hy=y+eye.y,hz=z+eye.z;
    const len=hypot(hx,hy,hz);
    const F=.52+.48*(1.-min(1,len/2))**5;
    data[i++]=x;data[i++]=y;data[i++]=z;
    data[i++]=hx/len;data[i++]=hy/len;data[i++]=hz/len;
    data[i++]=w*F;
  }
  for(let j=0;j<N;j++){
    const a=(j+.5)*2*PI/N,c=cos(a),s=sin(a);
    for(let k=0;k<N;k++){
      const t=(k+.5)/N,r=R*sqrt(t);
      add(d.x-.080+.135*t,d.y+R*c,d.z+R*s,0,c,s,R*2*PI*.135/(N*N));
      const area=PI*R*R/(N*N);
      if(d.x>.080)add(d.x-.080,d.y+r*c,d.z+r*s,-1,0,0,.72*area);
      if(d.x<-.055)add(d.x+.055,d.y+r*c,d.z+r*s,1,0,0,.413*area);
    }
  }
  return data.subarray(0,i);
}

function reference(data,n,eye,rough){
  const a=rough**4,nv=n.dot(eye);
  const v=sqrt(nv*nv*(1-a)+a);
  let sum=0;
  for(let j=0;j<data.length;j+=7){
    const nl=data[j]*n.x+data[j+1]*n.y+data[j+2]*n.z;
    if(nl<=0)continue;
    const nh=data[j+3]*n.x+data[j+4]*n.y+data[j+5]*n.z;
    const q=1+nh*nh*(a-1);
    const DG=.5*a/(q*q*(nl*v+nv*sqrt(nl*nl*(1-a)+a)));
    sum+=data[j+6]*nl*DG;
  }
  return sum;
}
const records=[];
const N=+(process.argv[2]||280);
for(const [place,p,eye] of trials){
  eye.normalize();
  const direction=centre.clone().sub(p);direction.x-=.0125;direction.normalize();
  const aim=direction.clone().add(eye).normalize();
  const side=v(1,0,0).cross(aim).normalize();
  const up=aim.clone().cross(side);
  const data=emitters(p,eye,N);
  for(const rough of [.171,.268,.41,.664]){
    for(const axis of [side,up]){
      for(let i=-25;i<=25;i++){
        const n=aim.clone().applyAxisAngle(axis,(.113+.43*rough+(.047/p.distanceTo(centre)))*i/25);
        if(n.dot(eye)<.06)continue;
        const ref=reference(data,n,eye,rough);
        records.push({place,ref,row:[...p,rough,...n,1,...eye,1]});
      }
    }
  }
}


const browser=await chromium.launch({channel:'chrome',headless:true,args:['--mute-audio','--disable-background-networking']});
let values;
try{
  const page=await browser.newPage();
  const shifts=[illuminateAt(0,true),...Array.from({length:48},(_,i)=>illuminateAt(i))];
  values=await page.evaluate(({rows,code,shifts})=>{
    const w=rows.length,h=shifts.length;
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
      'uniform highp sampler2D rows; const float sourceScale=1.;\n'+code+`
      out vec4 color;
      void main(){
        int x=int(gl_FragCoord.x);
        vec4 input1=texelFetch(rows,ivec2(0,x),0);
        vec3 n=normalize(texelFetch(rows,ivec2(1,x),0).xyz);
        vec3 v=normalize(texelFetch(rows,ivec2(2,x),0).xyz);
        vec3 p=input1.xyz;
        vec3 f0=vec3(.52);
        float rough=input1.w;
        float a=lampGGX(p,n,v,rough,f0,1.).g;
        float b=oldGGX(p,n,v,rough,f0,1.).g;
        color=vec4(a,b,0.,1.);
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
    for(let i=0;i<h;i++){
      gl.viewport(0,i,w,1);
      gl.uniform2f(shift,...shifts[i]);
      gl.drawArrays(gl.TRIANGLES,0,3);
    }
    const data=new Float32Array(w*h*4);
    gl.readPixels(0,0,w,h,gl.RGBA,gl.FLOAT,data);
    if(gl.getError())throw Error('GL validation failed');
    return rows.map((_,j)=>{
      const previous=data[4*j+1];
      let sum=0;
      const stages=[data[4*j]];
      for(let i=1;i<h;i++){
        sum+=data[4*(i*w+j)];
        if([4,14,24,48].includes(i))stages.push(sum/i);
      }
      return [previous,...stages];
    });
  },{shifts,rows:records.map(r=>r.row),code:radiator+previous});
}finally{await browser.close()}

const errors=new Map();
for(const [i,{place,ref,row}] of records.entries()){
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
console.log('Area reference N',N,'| old, moving, then 4,14,24,48 frames');
for(const [k,r] of errors){
  const label=a=>a.map(q=>Math.sqrt(q/r.count).toFixed(5)).join(' ');
  console.log(k,r.count,(r.ref/r.count).toFixed(5),'rms',label(r.sum),'log',label(r.log));
}
assert.ok(errors.get('total').log.at(-1)<errors.get('total').log[0]);
