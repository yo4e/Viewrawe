import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {optics} from '../shaders/camera.js';

await studio(async page=>{
  const rows=await page.evaluate(async optics=>{
    const T=await import('../vendor/three.module.js');
    const {r,eye,present}=lab.film;
    const W=256;
    const target=new T.WebGLRenderTarget(W,W,{type:T.FloatType,depthBuffer:false});
    const axis={value:new T.Vector3()};
    const screen=new T.Mesh(present.geometry,new T.ShaderMaterial({
      vertexShader:present.material.vertexShader,
      uniforms:{axis},depthWrite:false,depthTest:false,
      fragmentShader:optics+`
        uniform vec3 axis;
        void main(){
          vec2 p=(gl_FragCoord.xy-128.)*(3.36/256.);
          LensSample v=objective(p,axis,.005);
          float opening=1.-smoothstep(.442,.473,length(v.pupil));
          float rim=1.-smoothstep(1.291,1.332,length(v.mount));
          float delta=max(abs(length(v.front)-1.),abs(length(v.rear)-1.));
          gl_FragColor=vec4(rim,opening*v.glass*rim,delta,v.mount.x);
        }
      `
    }));
    const result=[],b=new Float32Array(W*W*4);
    r.setRenderTarget(target);
    for(let i=-60;i<=60;i+=5){
      const radians=i*(Math.PI/180),s=Math.sin(radians);
      axis.value.set(-s,0,-Math.cos(radians));
      r.render(screen,eye);
      r.readRenderTargetPixels(target,0,0,W,W,b);
      const shift=.28*Math.tan(Math.asin(s/1.519));
      let area=0,x=0,support=0,verification=0,maximum=0;
      for(let j=0;j<W*W;j++){
        const p=b[4*j+1],q=(j%W-127.5)*3.36/W;
        support+=b[4*j];
        area+=p;x+=p*q;
        maximum=Math.max(maximum,b[4*j+2]);
        verification=Math.max(verification,Math.abs(b[4*j+3]-(q-shift)));
      }
      result.push({i,support,area,x:x/Math.max(.001,area),maximum,verification});
    }
    r.setRenderTarget(null);
    return result;
  },optics);
  const head=rows[12];
  let shift=0,unit=0,symmetry=0;
  for(const [j,a] of rows.entries()){
    const b=rows[24-j];
    assert.ok(Object.values(a).every(Number.isFinite));
    symmetry=Math.max(symmetry,Math.abs(a.x+b.x),Math.abs(a.area-b.area)/head.area);
    unit=Math.max(unit,a.maximum);shift=Math.max(shift,a.verification);
    if(a.i>=0&&a.i%10===0)console.log(a.i,a.x.toFixed(4),(a.area/head.area).toFixed(5));
  }
  console.log({rays:256*256*25,symmetry,unit,shift});
  assert.ok(symmetry<1.e-5&&unit<1.e-5&&shift<1.e-5);
  assert.ok(rows[18].x>.15&&rows[24].area<.5*head.area);
},480,300);
