// Analytical transfer matrix on the CPU, interface reflections on the
// GPU. Test the actual shader code, including optical displacement and
// mean throughput of a white pixel tile at thirteen scales.
import {studio} from './studio.mjs';
import {laminate,stripes} from '../shaders/panel.js';
import assert from 'node:assert/strict';
const fields=[.01,.08,.12,.18,.21,.25,.325,.4,.51,.69,.87,1,1.56];
function coat(c,wavelength){
  const glaze=1.38,glass=1.519;
  const b=Math.sqrt(1-(1-c*c)/glaze**2),d=Math.sqrt(1-(1-c*c)/glass**2);
  const phase=Math.PI*2*glaze*99.64*b/wavelength;
  const cs=Math.cos(phase),sn=Math.sin(phase);
  const ratio=(q,v,t)=>((cs*(q-t))**2+(sn*(q*t/v-v))**2)/((cs*(q+t))**2+(sn*(q*t/v+v))**2);
  return .5*(ratio(c,glaze*b,glass*d)+ratio(1/c,glaze/b,glass/d));
}
const W=512;
await studio(async page=>{
  const {values,energy}=await page.evaluate(async({laminate,stripes,W,fields})=>{
    const T=await import('./vendor/three.module.js');
    const {r,eye,present}=lab.film;
    const target=new T.WebGLRenderTarget(W,W,{type:T.FloatType,depthBuffer:false});
    const footprint={value:-1};
    const card=new T.Mesh(present.geometry,new T.ShaderMaterial({
      uniforms:{footprint},depthTest:false,depthWrite:false,
      vertexShader:present.material.vertexShader,
      fragmentShader:laminate+stripes+`
        uniform float footprint;
        void main(){
          const float W=512.;
          if(footprint<0.){
            float c=gl_FragCoord.x/W;
            vec3 v=vec3(sqrt(1.-c*c),0.,-c);
            vec2 p=advanceCover(v,vec3(0.,0.,1.),vec3(1.,0.,0.),vec3(0.,1.,0.));
            gl_FragColor=vec4(frontCoat(c,99.64),p.x);
          }else{
            vec2 uv=gl_FragCoord.xy/W;
            gl_FragColor=vec4(subPixels(uv,vec2(footprint)),1.);
          }
        }
      `
    }));
    const raw=new Float32Array(W*W*4),energy=[];
    r.setRenderTarget(target);
    r.render(card,eye);r.readRenderTargetPixels(target,0,0,W,1,raw);
    const values=Array.from(raw.slice(0,W*4));
    for(const size of fields){
      footprint.value=size;r.render(card,eye);
      r.readRenderTargetPixels(target,0,0,W,W,raw);
      const e=[0,0,0],l=[0,0,0],v=[0,0,0];
      for(let i=0;i<raw.length;i+=4)for(let c=0;c<3;c++){
        const t=raw[i+c];
        e[c]+=t/(W*W);l[c]+=(t-1)**2/(W*W);
        v[c]=Math.max(v[c],t);
      }
      energy.push({size,mean:e,rms:l.map(Math.sqrt),peak:v});
    }
    r.setRenderTarget(null);target.dispose();card.material.dispose();
    if(r.getContext().getError())throw Error('GL');
    return {values,energy};
  },{laminate,stripes,W,fields});
  let error=0,position=0,peak=0;
  for(let i=0;i<W;i++){
    const c=(i+.5)/W;
    for(const [j,w]of [612,548,464].entries())error=Math.max(error,Math.abs(coat(c,w)-values[4*i+j]));
    const dist=.28*Math.tan(Math.asin(Math.sqrt(1-c*c)/1.519));
    position=Math.max(position,Math.abs(dist-values[4*i+3]));
    peak=Math.max(peak,values[4*i+3]);
  }
  let bias=0;
  for(const d of energy){
    bias=Math.max(bias,...d.mean.map(v=>Math.abs(v-1)));
    if(d.size>=1)assert.ok(Math.max(...d.rms)<1e-6);
    console.log(d.size,...[d.mean,d.rms,d.peak].map(row=>row.map(x=>x.toFixed(6)).join(',')));
  }
  console.log(JSON.stringify({W,error,position,peak,bias,straight:values.slice(-4),low:values.slice(508,512)}));
  assert.ok(error<.000004&&position<.000001&&bias<.0001);
},448,280,{live:process.argv.includes('--live')});
