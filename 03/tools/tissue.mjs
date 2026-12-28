// Read the paired sections on the two real plants. Compare the GPU slab
// evaluation with the independent hyperbolic form on the CPU, and with
// a layer stack reconstituted using the geometric series of returns.
import {studio} from './studio.mjs';
import {slab} from '../shaders/tissue.js';
import assert from 'node:assert/strict';
const width=144;
await studio(async page=>{
  const record=await page.evaluate(async({width,slab})=>{
    const T=await import('./vendor/three.module.js');
    const {eye,present,r}=lab.film;
    const counts={};
    for(const m of lab.world.scene.children.filter(m=>m.geometry.attributes.bladeMM)){
      const name=m.material.userData.finish;
      const q=m.geometry.attributes.bladeMM;
      const rows=counts[name]??=[];
      for(let i=0;i<q.count;i+=2){
        for(let j=0;j<3;j++)if(q.getComponent(i,j)!==q.getComponent(i+1,j))throw Error('Side mismatch');
        if(name==='cordate'&&!(q.getZ(i)>0))throw Error('Missing blade width');
        rows.push(q.getX(i)*q.getY(i));
      }
    }
    for(const k of Object.keys(counts)){
      const a=counts[k].sort((a,b)=>a-b);
      counts[k]=[a.length,...[0,.05,.5,.95,.99,1].map(x=>a[Math.floor(x*(a.length-1))])];
    }
    const target=new T.WebGLRenderTarget(width,width,{depthBuffer:false,type:T.FloatType});
    const card=new T.Mesh(present.geometry,new T.ShaderMaterial({
      uniforms:{size:{value:width}},vertexShader:present.material.vertexShader,
      fragmentShader:slab+`
        uniform float size;
        void main(){
          float x=gl_FragCoord.x/size;
          float y=gl_FragCoord.y/size;
          float angle=fract(gl_FragCoord.x*17./size+gl_FragCoord.y*23./size);
          vec3 r=vec3(.009+.718*x);
          vec3 t=vec3(.004+(.93-r.x)*y);
          vec3 R,T0;
          twoFlux(r,t,.2+angle*5.3,R,T0);
          gl_FragColor=vec4(R.x,T0.x,t.x,angle);
        }
      `,depthTest:false,depthWrite:false
    }));
    const raw=new Float32Array(4*width*width);
    r.setRenderTarget(target);r.render(card,eye);r.readRenderTargetPixels(target,0,0,width,width,raw);
    r.setRenderTarget(null);target.dispose();card.material.dispose();
    if(r.getContext().getError())throw Error('GL');
    return {counts,table:Array.from(raw)};
  },{slab,width});
  function reference(r,t,d){
    const a=(1+r*r-t*t)/(2*r);
    const b=Math.sqrt(a*a-1);
    const h=d*Math.asinh(b*r/t);
    const s=Math.sinh(h),v=a*s+b*Math.cosh(h);
    return [s/v,b/v];
  }
  const {counts,table}=record;
  let min=1,max=0,peak=0,stack=0;
  for(let i=0;i<width*width;i++){
    const R=table[4*i],T=table[4*i+1],t=table[4*i+2],d=.2+5.3*table[4*i+3];
    const r=.009+.718*((i%width+.5)/width);
    const [u,v]=reference(r,t,d);
    const [a,b]=reference(r,t,.341*d),[c,e]=reference(r,t,.659*d);
    stack=Math.max(stack,Math.abs(R-a-b*b*c/(1-a*c)),Math.abs(T-b*e/(1-a*c)));
    peak=Math.max(peak,Math.abs(R-u),Math.abs(T-v));
    max=Math.max(max,R+T);min=Math.min(min,R,T);
  }
  console.log(JSON.stringify({counts,n:width*width,min,max,peak,stack}));
  assert.ok(counts.cordate[0]>10000&&counts.peltate[0]>10000);
  assert.ok(min>=0&&max<1&&peak<2e-6&&stack<2e-6);
},448,280,{route:'/03/?lab&retain'+(process.argv.includes('--control')?'&facets':''),live:process.argv.includes('--live')});
