import * as T from '../vendor/three.module.js';
export {bakeProbe} from '../02/probe.js';
export async function readProbe(name){
  const t=await new T.TextureLoader().loadAsync('02/light/'+name+'.webp');
  t.mapping=T.CubeUVReflectionMapping;
  t.flipY=t.generateMipmaps=false;
  t.minFilter=t.magFilter=T.LinearFilter;
  t.colorSpace=T.SRGBColorSpace;
  return t;
}
