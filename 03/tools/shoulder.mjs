// Exercise the actual WebGL lip traversal, including GPU filtering and
// half-float encoding. Classify against individual triangles of the same
// vessel, without using a polar chart, height assumption or surface fit.
import {studio} from './studio.mjs';
import {porcelain} from '../shaders/shoulder.js';
import assert from 'node:assert/strict';
await studio(async page=>{
  const results=await page.evaluate(async({code,W})=>{
    const T=await import('./vendor/three.module.js');
    const {soup}=await import('./03/tools/overlap.mjs');
    const {wet,wetRadius}=await import('./03/objects/kiln.js');
    const {rnd}=await import('./03/forms.js');
    const random=rnd(377631),{r,eye,present}=lab.film;
    const mesh=lab.world.scene.children.find(m=>m.material.userData.finish==='stoneware');
    const {tree}=soup(mesh);
    const ray=new T.Ray(),hit=new T.Vector3(),centre=new T.Vector3(.15,.84953,-1.39);
    function first(node){
      if(!ray.intersectsBox(node.box))return 9000;
      if(node.children)return Math.min(...node.children.map(first));
      let best=9000;
      for(const t of node.tris){
        if(ray.intersectTriangle(t.a,t.b,t.c,false,hit))best=Math.min(best,1000*hit.distanceTo(ray.origin));
      }
      return best;
    }
    const target=new T.WebGLRenderTarget(W,W,{type:T.FloatType,depthBuffer:false});
    const A=new Float32Array(4*W*W),B=A.slice(),raw=A.slice();
    const pixel=arr=>new T.DataTexture(arr,W,W,T.RGBAFormat,T.FloatType);
    const x=pixel(A),y=pixel(B);
    const card=new T.Mesh(present.geometry,new T.ShaderMaterial({
      uniforms:{shoulder:lab.world.state.shoulder,X:{value:x},Y:{value:y}},depthTest:false,depthWrite:false,
      vertexShader:present.material.vertexShader,
      fragmentShader:code+`
        uniform sampler2D X,Y;
        void main(){
          ivec2 at=ivec2(gl_FragCoord.xy);
          vec3 p=texelFetch(X,at,0).xyz,d=texelFetch(Y,at,0).xyz;
          float dist;
          float gap=lipTrace(p,d,dist);
          gl_FragColor=vec4(gap,dist,cupGap(p),1.);
        }
      `
    }));
    const out=[];
    for(const mode of ['field','lip','tangent','collar']){
      let n=0;
      while(n<W*W){
        const a=random()*2*Math.PI,x=Math.cos(a),z=Math.sin(a);
        const rad=wetRadius(a-.53);
        const d=.055+(mode==='field'||mode==='tangent'?rad*(1-Math.sqrt(random())):random()**2*8);
        const b=random()*2*Math.PI,dx=Math.cos(b),dz=Math.sin(b),h=wet.rise(d);
        const r=rad-d,px=x*r,pz=z*r;
        const u=px*dx+pz*dz;
        const t=R=>Math.sqrt(Math.max(0,u*u+R*R-r*r))-u;
        const near=mode==='tangent'||mode==='collar';
        const e=near?Math.atan2(11.37-h,t(41.48))+(random()-.5)*.116:Math.asin(random());
        if(e<=0||e>1.57)continue;
        const c=Math.cos(e),s=Math.sin(e);
        A.set([px,h,pz,rad],n*4);
        B.set([c*dx,s,c*dz,h+s*t(rad)/c],n*4);
        n++;
      }
      x.needsUpdate=y.needsUpdate=true;
      r.setRenderTarget(target);r.render(card,eye);r.readRenderTargetPixels(target,0,0,W,W,raw);
      const errors=[],bad=[];
      let miss=0,falseHit=0,hits=0,before=0,worst=0;
      for(let i=0;i<n*4;i+=4){
        ray.origin.fromArray(A,i).multiplyScalar(.001).add(centre);
        ray.direction.fromArray(B,i).normalize();
        const exact=first(tree),test=raw[i]<0,blocked=exact<200;
        if(blocked)hits++;
        if((B[i+3]<10.45)!==blocked)before++;
        if(test!==blocked){
          if(test)falseHit++;else miss++;
          worst=Math.max(worst,Math.abs(raw[i]));
          if(bad.length<2)bad.push([...A.slice(i,i+3),...B.slice(i,i+3),exact,raw[i],raw[i+1]].map(z=>+z.toFixed(4)));
        }
        if(test&&blocked)errors.push(Math.abs(raw[i+1]-exact));
        if(!Number.isFinite(raw[i]+raw[i+1])||raw[i+3]!==1)throw Error('invalid hit');
      }
      errors.sort((a,b)=>a-b);
      const q=p=>errors[Math.min(errors.length-1,Math.floor(p*errors.length))];
      out.push({mode,n,hits,before,miss,falseHit,worst,p50:q(.5),p95:q(.95),p99:q(.99),max:q(1),bad});
    }
    r.setRenderTarget(null);target.dispose();card.material.dispose();x.dispose();y.dispose();
    if(r.getContext().getError())throw Error('GL');
    return out;
  },{code:porcelain,W:Number(process.argv[2])||192});
  for(const s of results)console.log(JSON.stringify(s));
  for(const s of results)assert.ok(s.miss+s.falseHit<s.before*.2&&s.p95<.04);
},448,280,{route:'/03/?lab&bins',live:process.argv.includes('--live')});
