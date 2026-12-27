// Inspect the actual WebGL2 sampler and full-resolution depth coverage,
// including the two sets of preset cameras and a set of cubical views.
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {views,sections} from '../views.js';
const phone=process.argv.includes('--touch'),dome=process.argv.includes('--dome');
const W=phone?243:480,H=phone?432:300;
const cameras=Object.values(sections).flat().map(k=>[k,W,H,views[k][phone?2:1]]);
let index=0;
for(const eye of [[0,1.36,0],[0,1.8,.52],[.91,1.4,-.44],[-1.04,1.1,-.65],
    [.94,1.31,1.57],[-.34,1.41,-1.63],[.09,.36,-.723],[-.64,.61,.41]]){
  for(const dir of [[1,0,0],[-1,0,0],[0,1,.001],[0,-1,.001],[0,0,1],[0,0,-1]]){
    cameras.push(['scan'+ ++index,384,384,[...eye,...dir.map((x,k)=>eye[k]+x),90.3]]);
  }
}
await studio(async page=>{
  const result=await page.evaluate(async poses=>{
    const T=await import('./vendor/three.module.js'),{film,world}=lab;
    const {r}=film,gl=r.getContext(),camera=world.camera;
    const tex=world.state.alpine.value;
    const prev=gl.getParameter(gl.TEXTURE_BINDING_2D);
    gl.bindTexture(gl.TEXTURE_2D,r.properties.get(tex).__webglTexture);
    const p=id=>gl.getTexParameter(gl.TEXTURE_2D,id);
    const af=gl.getExtension('EXT_texture_filter_anisotropic');
    const panorama={width:tex.image.width,requested:tex.minFilter,
      actual:p(gl.TEXTURE_MIN_FILTER),levels:p(gl.TEXTURE_IMMUTABLE_LEVELS),
      anisotropy:af?p(af.TEXTURE_MAX_ANISOTROPY_EXT):1};
    gl.bindTexture(gl.TEXTURE_2D,prev);
    const cover=new T.WebGLRenderTarget(1,1,{depthBuffer:false});
    const screen=new T.Mesh(film.integrate.geometry,new T.ShaderMaterial({
      uniforms:{first:{value:film.image.depthTexture}},
      vertexShader:'void main(){gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader:'uniform highp sampler2D first; void main(){float d=texelFetch(first,ivec2(gl_FragCoord.xy),0).r;gl_FragColor=vec4(step(1.,d));}'
    }));
    let holes=0,pixels=0;
    const missed=[];
    for(const [name,w,h,q]of poses){
      camera.position.fromArray(q);camera.lookAt(...q.slice(3,6));
      camera.fov=q[6];camera.updateMatrixWorld();
      film.expose(w,h);
      cover.setSize(w,h);r.setRenderTarget(cover);r.render(screen,film.eye);
      const data=new Uint8Array(w*h*4);r.readRenderTargetPixels(cover,0,0,w,h,data);
      r.setRenderTarget(null);
      let n=0,x=w,y=h,X=0,Y=0;
      for(let i=0;i<w*h;i++)if(data[4*i]){
        n++;x=Math.min(x,i%w);y=Math.min(y,i/w|0);X=Math.max(X,i%w);Y=Math.max(Y,i/w|0);
      }
      if(n)missed.push([name,n,x,y,X,Y]);
      holes+=n;pixels+=w*h;
    }
    cover.dispose();screen.material.dispose();
    return {panorama,count:poses.length,pixels,holes,missed};
  },cameras);
  console.log(JSON.stringify(result));
  if(!dome)assert.equal(result.panorama.actual,9987);
  assert.equal(result.holes,0);
},W,H,{touch:phone,dpr:1,route:'/03/?lab'+(dome?'&dome':''),live:process.argv.includes('--live')});
