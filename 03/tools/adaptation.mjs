// Tests only display adaptation. No lens blur, vignetting, metering,
// transfer function, noise or grading. Report log2 exposure changes.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';
const trials=process.argv.slice(2).map(x=>x.split(',').map(Number));
await studio(async page=>{
  const report=await page.evaluate(async tests=>{
    const T=await import('./vendor/three.module.js');
    const {film}=lab,{r,eye,present,sum,U}=film;
    if(!film.hdr)throw Error('HDR required');
    film.measure=false;U.compensation.value=1;U.flare.value=0;U.adapt.value=1;U.stock.value=1;
    const W=692,H=418;
    sum.setSize(W,H);U.source.value=sum.texture;
    const screen=new T.WebGLRenderTarget(W,H,{type:T.FloatType,depthBuffer:false});
    const step={value:new T.Vector2()},edge={value:315},code={value:0};
    const generator=new T.Mesh(present.geometry,new T.ShaderMaterial({
      uniforms:{stepEV:step,edge,code},depthTest:false,depthWrite:false,
      vertexShader:present.material.vertexShader,
      fragmentShader:`
        uniform vec2 stepEV;
        uniform float edge;
        uniform int code;
        void main(){
          float x=floor(gl_FragCoord.x)-edge;
          float z=floor(gl_FragCoord.y);
          float L=mix(stepEV.x,stepEV.y,step(0.,x));
          if(code==1)L=stepEV.x+.125*(mod(x+900.,2.)-.5);
          if(code==2)L=mix(stepEV.x,stepEV.y,clamp(x/520.+.5,0.,1.));
          if(code==3){
            L=stepEV.x+sin(x*.13+z*.37)*.26+cos(x*.51+z*.51)*.04;
            if(x>sin(z*.11)*32.)L+=stepEV.y-stepEV.x;
          }
          gl_FragColor=vec4(vec3(exp2(L)),1.);
        }
      `
    }));
    present.material.fragmentShader=present.material.fragmentShader.split('void main(){')[0]+`
      void main(){
        vec3 e=texture2D(source,v).rgb;
        float x=exposureBin(e);
        float mean=localMean(v*gridUV,x);
        vec3 t=localPrint(e*4.,4.);
        gl_FragColor=vec4(log2(e.r*4.),log2(t.r),mean-x,1.);
      }
    `;
    present.material.needsUpdate=true;
    const read=new Float32Array(W*H*4);
    function chart(kind,a,b,offset=0,full=false){
      code.value=kind;step.value.set(a,b);edge.value=315+offset;
      r.setRenderTarget(sum);r.render(generator,eye);
      r.setRenderTarget(screen);r.render(present,eye);
      r.readRenderTargetPixels(screen,0,full?0:161,W,full?H:1,read);
      if(r.getContext().getError())throw Error('gl error');
      return (x,y=0,c=1)=>read[4*(x+315+offset+W*y)+c];
    }
    const {min,max,abs,sqrt}=Math;
    function test(){
      let halo=0,extreme=0,reversal=0,bias=0;
      const steps=[];
      for(let i=0;i<23;i++){
        const s=-7.15+i*.412;
        const at=chart(0,s,s);
        bias=max(bias,abs(at(0,0,2)));
      }
      for(const l of [-7.21,-5,-2.1,-.22,.65,1.77]){
        for(const d of [.5,1,2,4,7]){
          if(l+d>3.8)continue;
          const at=chart(0,l,l+d);
          let excess=0;
          for(let x=-96;x<=96;x++)excess=max(excess,abs(at(x)-at(x<0?-176:172)));
          reversal=max(reversal,at(-1)-at(0));
          halo=max(halo,excess);
          if(d>=4)extreme=max(extreme,excess);
          steps.push([l,d,excess]);
        }
      }
      const ramp=chart(2,-8.,2.5);
      let minSlope=Infinity,maxSlope=0;
      for(let x=-238;x<236;x++){
        const slope=(ramp(x+2)-ramp(x-2))/(ramp(x+2,0,0)-ramp(x-2,0,0));
        minSlope=min(minSlope,slope);maxSlope=max(maxSlope,slope);
      }
      const bars=[];
      for(const l of [-7.13,-4.12,-2.3,-1.52,-.59,.26,1.22]){
        const at=chart(1,l,l);
        const contrast=(at(1)-at(0))/(at(1,0,0)-at(0,0,0));
        bars.push([l,contrast]);
      }
      let last=new Float32Array(W*H),peak=0,rms=0,count=0;
      for(let k=0;k<=16;k++){
        const at=chart(3,-3.42,.85,k,true);
        for(let y=12;y<H-12;y++)for(let x=-244;x<244;x++){
          const prev=last[y*W+244+x],u=at(x,y);
          if(k){peak=max(peak,abs(u-prev));rms+=(u-prev)**2;count++}
          last[y*W+244+x]=u;
        }
      }
      return {balance:U.balance.value.toArray(),adapt:U.adapt.value,bias,halo,extreme,reversal,steps,bars,
        minSlope,maxSlope,shift:{rms:sqrt(rms/count),peak,count}};
    }
    const results=[];
    for(const mode of [2,1]){
      U.adapt.value=mode;
      if(!tests.length)results.push(test());
      for(const params of tests){U.balance.value.fromArray(params);results.push(test())}
    }
    r.setRenderTarget(null);screen.dispose();generator.material.dispose();
    return results;
  },trials);
  for(const row of report){
    console.log(JSON.stringify(row));
    assert.ok(Number.isFinite(row.halo)&&Number.isFinite(row.shift.peak));
    if(row.adapt===1&&!trials.length){
      assert.ok(row.halo<.069&&row.bias<.002);
      assert.ok(row.reversal===0&&row.minSlope>0&&row.maxSlope<1.08);
      assert.ok(row.shift.peak<.003&&row.shift.rms<.0002);
      for(const [,ratio] of row.bars)assert.ok(ratio>1.02&&ratio<1.24);
    }
  }
});
