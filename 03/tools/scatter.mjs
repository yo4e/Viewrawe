import {studio} from './studio.mjs';
import assert from 'node:assert/strict';

// R: point source; G: alternating one-pixel bars; B: constant field.
// Use the real display pass with tone and sRGB bypassed for measurement.
await studio(async page=>{
  const cases=await page.evaluate(async()=>{
    const T=await import('../vendor/three.module.js');
    const {film}=lab,{r,eye,present,sum}=film;
    film.measure=false;
    present.material.fragmentShader=present.material.fragmentShader.split('void main(){')[0]+
      'void main(){gl_FragColor=vec4(scatter(v),1.);}';
    present.material.needsUpdate=true;
    const out=new T.WebGLRenderTarget(1,1,{type:T.FloatType,depthBuffer:false});
    const centre=new T.Vector2();
    const test=new T.Mesh(present.geometry,new T.ShaderMaterial({
      vertexShader:present.material.vertexShader,uniforms:{centre:{value:centre}},
      depthWrite:false,depthTest:false,
      fragmentShader:`
        uniform vec2 centre;
        void main(){
          float p=length(floor(gl_FragCoord.xy)-centre)<.5?8.:0.;
          gl_FragColor=vec4(p,mod(floor(gl_FragCoord.x),2.),.5,1.);
        }
      `
    }));
    const rows=[];
    for(const [w,h] of [[768,512],[832,520],[391,835],[1472,920]]){
      const buf=new Float32Array(w*h*4);
      out.setSize(w,h);sum.setSize(w,h);
      for(const d of [0,1,3,-1]){
        const x=d<0?0:Math.floor(w*.5)+d,y=d<0?0:Math.floor(h*.5)-d;
        centre.set(x,y);
        r.setRenderTarget(sum);r.render(test,eye);
        r.setRenderTarget(out);r.render(present,eye);
        r.readRenderTargetPixels(out,0,0,w,h,buf);
        let area=0,zero=0,mtf=0,tail=0,dc=0;
        for(let j=0;j<h;j++)for(let i=0;i<w;i++){
          const k=4*(j*w+i),a=buf[k]*.125;
          area+=a;dc=Math.max(dc,Math.abs(buf[k+2]-.5));
          if(i===x&&j===y)zero=a;
          if((i-x)**2+(j-y)**2>(Math.min(w,h)*.012)**2)tail+=a;
          if(i>4&&i<w-5)mtf+=(buf[k+1]-.5)*(i%2?2:-2)/((w-10)*h);
        }
        rows.push({w,h,d,area,zero,mtf,tail,dc});
      }
    }
    return rows;
  });
  for(const c of cases){
    const {w,h,d,area,zero,mtf,tail,dc}=c;
    console.log(w,h,d,[area,zero,mtf,tail,dc].map(v=>v.toFixed(6)).join(' '));
  }
  for(const {area,zero,mtf,dc,d} of cases){
    assert.ok(dc<.00001&&mtf>.945&&zero>.94);
    if(d>=0)assert.ok(Math.abs(area-1)<.01);
  }
});
