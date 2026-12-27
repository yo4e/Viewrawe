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
  const width=128,height=64,end=raw.length-width*height*3;
  let p=36,index=0;
  while(p+4<=end){
    const zero=v.getUint16(p,true),length=v.getUint16(p+2,true);
    p+=4;
    if(!length&&!zero||p+length>end||index+zero+length>count)throw Error('Invalid solar block');
    index+=zero;
    if(length)samples.set(raw.subarray(p,p+length),index);
    index+=length;p+=length;
  }
  if(index!==count||p!==end)throw Error('Truncated solar cache');
  const table=new Uint8Array(width*height*4);
  for(let i=0;i<table.length;i+=4){
    table[i]=raw[p++];table[i+1]=raw[p++];table[i+2]=raw[p++];table[i+3]=255;
  }
  const air=new T.DataTexture(table,width,height);
  air.wrapS=T.RepeatWrapping;
  air.minFilter=T.LinearMipmapLinearFilter;air.magFilter=T.LinearFilter;air.generateMipmaps=true;
  air.needsUpdate=true;
  return {samples,rotation,uniforms:{
    ground:{value:1},meadowDetail:{value:1},air:{value:air},reflectionPass:{value:0},coating:{value:1},
    sunAxis:{value:direction},sunPower:{value:power},sunRadius:{value:radius},sunGloss:{value:1},
    outerView:{value:new T.Matrix3().setFromMatrix4(new T.Matrix4().makeRotationY(rotation))}
  }};
}
