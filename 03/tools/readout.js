// Browser-side helper for controlled measurements, never loaded by the player.
import * as T from '../../vendor/three.module.js';
let half;
export function readout(r,w,h){
  const fp=new Float32Array(w*h*4);
  let bits;
  return target=>{
    if(target.texture.type===T.FloatType)r.readRenderTargetPixels(target,0,0,w,h,fp);
    else if(target.texture.type===T.HalfFloatType){
      if(!half)half=Float32Array.from({length:65536},(_,j)=>T.DataUtils.fromHalfFloat(j));
      bits??=new Uint16Array(fp.length);
      r.readRenderTargetPixels(target,0,0,w,h,bits);
      for(let i=0;i<fp.length;i++)fp[i]=half[bits[i]];
    }else throw Error('Expected HDR');
    return fp;
  };
}
