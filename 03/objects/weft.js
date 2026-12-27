import {edge} from './edging.js';
import * as T from '../../vendor/three.module.js';
import {Skin,mesh,material,repeat} from '../forms.js';
import {knit} from './stitch.js';
import {relief} from './yarnRelief.js';

export function pattern(bytes){
  const [cols,rows]=bytes;
  if(2+rows*cols*3!==bytes.length||cols<4||rows<4)throw Error('Damaged throw pattern');
  const count=cols*rows;
  const positions=new Float32Array(3*count);
  for(let i=0;i<positions.length;i++)positions[i]=bytes[i+2]/32000;
  const uv=new Float32Array(2*count),index=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const v=i+j*cols;
    uv[2*v]=i;uv[2*v+1]=j;
    if(i&&j){
      const a=v-cols-1,b=v-cols,c=v-1;
      if((i+j)%2===0)index.push(a,b,v,v,c,a);
      else index.push(a,b,c,b,v,c);
    }
  }
  const surface=new T.BufferGeometry();
  surface.setAttribute('position',new T.BufferAttribute(positions,3));
  surface.setAttribute('uv',new T.BufferAttribute(uv,2));
  surface.setIndex(index);surface.computeVertexNormals();
  const sample=(i,j)=>{
    const id=i+j*cols;
    const p=new T.Vector3().fromBufferAttribute(surface.attributes.position,id).multiplyScalar(1000);
    const n=new T.Vector3().fromBufferAttribute(surface.attributes.normal,id);
    return {p,n};
  };
  return {cols,rows,surface,sample};
}

export const air=2.073;
export function weft(g,mat,bytes){
  const cloth=pattern(bytes);
  const {surface,cols,rows}=cloth;
  for(const sign of [1,-1]){
    const layer=surface.clone();
    const {position:P,normal:N}=layer.attributes;
    if(sign<0){
      const I=layer.index.array;
      for(let i=0;i<I.length;i+=3)[I[i],I[i+1]]=[I[i+1],I[i]];
      for(let i=0;i<N.count;i++)N.setXYZ(i,-N.getX(i),-N.getY(i),-N.getZ(i));
    }
    for(let i=0;i<P.count;i++){
      const s=air*.001;
      P.setXYZ(i,P.getX(i)+s*N.getX(i),P.getY(i)+s*N.getY(i),P.getZ(i)+s*N.getZ(i));
    }
    const m=material(mat,sign===1?'stockinette':'reverse','plain',0xffffff,
      {map:relief(sign).texture,roughness:.922},0xd7be9c);
    m.userData.knit={cols,rows,sign};
    mesh(g,m,layer).name='Throw';
  }
  edge(g,mat,cloth);return cloth;
}
