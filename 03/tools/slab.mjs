// Independent double-precision check. Sum all returning rays explicitly,
// compare against the closed form in highp GLSL, then project points in
// a normal camera with a near plane at the pane.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {slab} from '../shaders/slab.js';
import {mirrorRange} from '../mirrors.js';
const {abs,max,acos,asin,sin,cos,tan,exp,PI}=Math;
const W=768,H=24;
const wavelengths=[.61,.55,.46],k=[5.217e-7,2.20e-7,1.669e-7];
const n=w=>1.5130-.003169*w*w+.003962/(w*w);
const angle=(c,w)=>asin(sin(acos(c))/n(w));
function reference(c,j){
  const w=wavelengths[j],i=acos(c),r=angle(c,w);
  const extinction=4*PI*k[j]/(w*1e-6),a=exp(-extinction*.004/cos(r));
  const sums=[0,0,0,0];
  for(const trig of [sin,tan]){
    const f=(trig(i-r)/trig(i+r))**2;
    sums[0]+=.5*f;
    let power=.5*(1-f);
    for(let t=0;power>1e-16;t++){
      assert(t<4096);
      power*=a;
      sums[t%2===0?3:t===1?1:2]+=power*(1-f);
      power*=f;
    }
  }
  return sums;
}
const data=[];
for(let i=0;i<W;i++){
  const c=(i+.5)/W,theta=acos(c),alpha=angle(c,.55);
  const offset=.008*tan(alpha);
  for(const z of [.011,.144,.708,4.176])for(const h of [.074,.25,1.4,3.5,4.,5.13]){
    const near=h,far=h+mirrorRange;
    // Perspective projection to NDC then the depth buffer in [0,1].
    const depth=.5+.5*((far+near)-2*near*far/(z+h))/(far-near);
    const perturbed=theta*.9987;
    const direction=tan(perturbed)-tan(theta);
    // Intersect the line between the reflected eye and the room hit with the plane.
    const eye=-h*tan(theta),hit=offset+z*tan(perturbed);
    const plane=eye+(hit-eye)*h/(z+h);
    data.push({plane,local:Math.abs(eye)<=3.84,x:[offset,h*direction,h,depth]});
  }
}
await studio(async page=>{
  const {values,rays,depths}=await page.evaluate(async({slab,W,H,span,data})=>{
    const T=await import('./vendor/three.module.js');
    const {r,eye,present}=lab.film,g=r.getContext();
    const target=new T.WebGLRenderTarget(W,H,{type:T.FloatType,depthBuffer:false});
    const incoming=new T.DataTexture(Float32Array.from(data),W,H,T.RGBAFormat,T.FloatType);
    incoming.needsUpdate=true;
    const geometry=present.geometry;
    const quad=new T.Mesh(geometry,new T.ShaderMaterial({
      uniforms:{observations:{value:incoming}},depthWrite:false,depthTest:false,
      vertexShader:present.material.vertexShader,
      fragmentShader:slab+`
        uniform highp sampler2D observations;
        void main(){
          ivec2 uv=ivec2(gl_FragCoord.xy);
          float c=gl_FragCoord.x/${W}.;
          vec3 face,ghost,rest,through;
          partitionLight(c,face,ghost,rest,through);
          vec4 v=texelFetch(observations,uv,0);
          float shift=displace(v.xx,v.yy,v.w,v.z,${span}.).x;
          int j=uv.y%4;
          gl_FragColor=vec4(j==0?face:j==1?ghost:j==2?rest:through,shift);
        }
      `
    }));
    const raw=new Float32Array(W*H*4);
    r.setRenderTarget(target);r.render(quad,eye);
    r.readRenderTargetPixels(target,0,0,W,H,raw);
    r.setRenderTarget(null);target.dispose();quad.material.dispose();incoming.dispose();
    // Also verify depth survives target creation, trim and re-entry.
    const depths=[];
    for(const key of ['window','door','pages','window']){
      lab.nav.select(key);
      const start=performance.now();
      while(!lab.stats.done){
        if(performance.now()-start>40000)throw Error('timeout');
        await new Promise(requestAnimationFrame);
      }
      const entry={key};
      for(const k of ['meadow','pass']){
        const t=lab.world.state[k+'Depth'].value;
        if(lab.world.state[k+'Valid'].value){
          const image=lab.world.state[k+'Image'].value;
          if(!t?.isDepthTexture||t.image.width!==image.image.width||t.image.height!==image.image.height)
            throw Error('No compatible depth attachment at '+key);
          entry[k]=[t.image.width,t.image.height];
        }
      }
      depths.push(entry);
      if(g.getError()!==g.NO_ERROR)throw Error('GL error');
    }
    return {values:Array.from(raw.slice(0,W*16)),rays:Array.from(raw.filter((v,i)=>i%4===3)),depths};
  },{slab,W,H,span:mirrorRange,data:data.flatMap(v=>v.x)});
  let peak=0,shift=0,stress=0,samples=0,legacy=0,delta=0,reflection=0;
  for(let i=0;i<W;i++){
    const c=(i+.5)/W;
    for(let j=0;j<3;j++){
      const r=reference(c,j);
      const f=.042+.958*(1-c)**5;
      const old=f*(1+(1-f)**2);
      delta=max(delta,abs(old-r[0]-r[1]-r[2]));
      for(let k=0;k<4;k++)peak=max(peak,abs(values[4*(W*k+i)+j]-r[k]));
      reflection=max(reflection,abs((values[4*i+j]+values[4*(W+i)+j]+values[4*(2*W+i)+j])-r[0]-r[1]-r[2]));
      assert(r.reduce((a,b)=>a+b,0)<=1);
    }
    const s=.0046*.71*sin(acos(c));
    for(let j=0;j<H;j++){
      const v=data[i*H+j];
      const mismatch=abs(v.plane-rays[i*H+j]);
      const scale=1+abs(v.x[1]);
      assert.ok(mismatch<4e-7*scale);
      stress=max(stress,mismatch);
      if(!v.local)continue;
      samples++;
      shift=max(shift,mismatch);
      const [off,,h,depth]=v.x;
      legacy=max(legacy,abs(s-off*(1-depth*mirrorRange/(h+mirrorRange))));
    }
  }
  console.log(JSON.stringify({depths}));
  console.log({angles:W,wavelengths,peak,reflection,previousReflectanceError:delta,points:W*H,unboundedMM:1e3*stress,samples,
    peakDisplacementMM:1e3*shift,previousParallelMM:1e3*legacy});
  assert.ok(peak<3e-6&&shift<1e-5);
  assert.ok(depths[0].meadow&&depths[1].pass&&depths[3].meadow);
});
