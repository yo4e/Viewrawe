import * as T from '../vendor/three.module.js';

// The atlas is for specular reflections only. It cannot be seen directly.
// Linear values up to 5 are encoded via the sRGB curve in an 8-bit WebP.
export async function readProbe(){
  const t=await new T.TextureLoader().loadAsync('assets/reflection.webp');
  t.mapping=T.CubeUVReflectionMapping;
  t.flipY=false;
  t.generateMipmaps=false;
  t.minFilter=t.magFilter=T.LinearFilter;
  t.colorSpace=T.SRGBColorSpace;
  return t;
}
export function bakeProbe(renderer,scene){
  const type=T.HalfFloatType;
  const rt=new T.WebGLCubeRenderTarget(256,{type});
  const probe=new T.CubeCamera(.026,22,rt);
  probe.position.set(-.12,1.31,-.83);
  probe.update(renderer,scene);
  const prefilter=new T.PMREMGenerator(renderer);
  const pmrem=prefilter.fromCubemap(rt.texture);
  const {width:w,height:h}=pmrem;
  const raw=new Uint16Array(w*h*4);
  renderer.readRenderTargetPixels(pmrem,0,0,w,h,raw);
  rt.dispose();prefilter.dispose();
  const can=document.createElement('canvas');
  can.width=w;can.height=h;
  const c=can.getContext('2d'),pixels=c.createImageData(w,h);
  const lut=new Uint8ClampedArray(65536);
  for(let i=0;i<32768;i++){
    const t=T.DataUtils.fromHalfFloat(i)/5;
    lut[i]=255*(t<=.0031308?t*12.92:1.055*t**(1/2.4)-.055);
  }
  for(let i=0;i<raw.length;i++)pixels.data[i]=(i%4===3)?255:lut[raw[i]];
  c.putImageData(pixels,0,0);
  return {texture:pmrem.texture,encode:()=>can.toDataURL('image/webp',.99)};
}
