// Restore the solar cap and its attenuation at geometry vertices. Direction,
// radiance and panorama rotation were exported from the same sky as the
// diffuse solve. The per-vertex scalar is the mean of max(0,n·l)*visibility.
import * as T from '../vendor/three.module.js';

export function sunlight(data,count){
  const v=new DataView(data),raw=new Uint8Array(data);
  if(data.byteLength<36||v.getUint32(0,true)!==count)throw Error('Solar field and geometry differ');
  const number=i=>v.getFloat32(i,true);
  const vec=i=>new T.Vector3(number(i),number(i+4),number(i+8));
  const rotation=number(4),direction=vec(8),power=vec(20),radius=number(32);
  if(!(Math.abs(direction.length()-1)<1e-5&&power.length()<10&&radius>0&&radius<.35&&Number.isFinite(rotation))){
    throw Error('Invalid solar source');
  }
  const samples=new Uint8Array(count);
  let p=36,index=0;
  while(p+4<=raw.length){
    const zero=v.getUint16(p,true),length=v.getUint16(p+2,true);
    p+=4;
    if(!length&&!zero||p+length>raw.length||index+zero+length>count)throw Error('Invalid solar block');
    index+=zero;
    if(length)samples.set(raw.subarray(p,p+length),index);
    index+=length;p+=length;
  }
  if(index!==count||p!==raw.length)throw Error('Truncated solar cache');
  return {samples,rotation,uniforms:{
    sunAxis:{value:direction},sunPower:{value:power},sunRadius:{value:radius},sunGloss:{value:1},
    outerView:{value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationY(rotation))}
  }};
}
