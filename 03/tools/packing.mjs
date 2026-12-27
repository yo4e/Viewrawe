// Compare cells in the CPU mesh against the actual GLSL and its packed,
// normalised lookup. Neutralise the extra sub-millimetre fray for this test.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';
await studio(async page=>{
  const r=await page.evaluate(async()=>{
    const T=await import('../vendor/three.module.js');
    const {chips,coaster}=await import('./03/objects/cork.js');
    const {bark}=await import('./03/shaders/chip.js');
    const {film,world}=lab;
    const mesh=coaster();
    const {position}=mesh.attributes;
    const w=512,h=Math.ceil(position.count/w);
    const data=new Float32Array(w*h*4),result=new Uint8Array(w*h*4),id=[];
    const O=new T.Vector3(.15,.77,-1.39),q=new T.Vector3(),axis=new T.Vector3(0,1,0);
    for(let i=0;i<position.count;i++){
      q.fromBufferAttribute(position,i);
      id.push(chips(q.x*1000,q.y*1000,q.z*1000).id);
      q.applyAxisAngle(axis,-.53).add(O).toArray(data,i*4);
    }
    const texture=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType);
    texture.needsUpdate=true;
    const code=bark.split('float gap=second-first;')[0].replace(
      'void corkSample','vec4 corkSample')+'return seed;}';
    const mat=new T.ShaderMaterial({
      vertexShader:film.present.material.vertexShader,
      uniforms:{granules:world.state.granules,locations:{value:texture}},
      fragmentShader:`uniform sampler2D locations;
      ${code}
      void main(){
        vec3 p=1000.*(texelFetch(locations,ivec2(gl_FragCoord.xy),0).xyz-vec3(.15,.77,-1.39));
        float s=sin(-.53),c=cos(-.53);
        p.xz=mat2(c,s,-s,c)*p.xz;
        vec3 a,b;float t;
        gl_FragColor=corkSample(p,vec3(.0,1.,.0),vec2(.5),vec3(.0),a,b,t);
      }`
    });
    const out=new T.WebGLRenderTarget(w,h,{depthBuffer:false});
    const r=film.r;
    r.setRenderTarget(out);
    r.render(new T.Mesh(film.present.geometry,mat),film.eye);
    r.readRenderTargetPixels(out,0,0,w,h,result);
    const bytes=world.state.granules.value.image.data;
    let matched=0;
    for(let i=0;i<id.length;i++){
      if([0,1,2,3].every(k=>result[4*i+k]===bytes[id[i]+k]))matched++;
    }
    return {matched,total:position.count};
  });
  console.log(r);
  assert.ok(r.matched/r.total>.998);
});
