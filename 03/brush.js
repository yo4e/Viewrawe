// Chair upholstery only. Use the *same* direction and compression at
// every scale, from a resolved strand to the apparent grazing highlight.
// Coordinates are metres in the assembled room. The static light mesh,
// its vertex order and the sewing pattern are left intact.
import {Vector3,Int16BufferAttribute} from '../vendor/three.module.js';

const down=new Vector3(Math.sin(-.62),-.86,Math.cos(-.62)).normalize();
const fabrics=new Set(['velour','piping','upholstered']);
export function pressure(key,uv,color,i){
  if(key==='piping')return .16;
  if(key==='upholstered')return .24+.613*Math.exp(-Math.abs(uv.getX(i)-11)*1.84);
  // Cushion fit and the seam turning under the welt. The repeated
  // coordinate along the seam intentionally does not drive compression.
  const d=Math.abs(uv.getX(i));
  return Math.min(1,Math.max(0,color.getZ(i))*.763+.642*Math.exp(-d*.177));
}
export function brush(g,key){
  if(!fabrics.has(key))return;
  const {position:p,normal:n,uv,color}=g.attributes;
  const count=p.count,I=g.index.array;
  const weight=new Float32Array(count),pull=new Float32Array(count),sum=new Float32Array(3*count);
  for(let i=0;i<count;i++)pull[i]=pressure(key,uv,color,i);
  const P=new Vector3(),e=P.clone(),f=P.clone(),axis=P.clone(),grad=P.clone(),t=P.clone();
  for(let j=0;j<I.length;j+=3){
    const a=I[j],b=I[j+1],c=I[j+2];
    const u=pull[b]-pull[a],v=pull[c]-pull[a];
    P.fromBufferAttribute(p,a);
    e.fromBufferAttribute(p,b).sub(P);f.fromBufferAttribute(p,c).sub(P);
    axis.crossVectors(e,f);
    const area2=axis.length();
    if(area2<1e-14)continue;
    // For affine pressure on a triangle, solve for the tangent vector
    // g with g·e = u, g·f = v. Accumulate it with twice-area weights.
    axis.multiplyScalar(1/area2);
    grad.crossVectors(f,axis).multiplyScalar(u).addScaledVector(t.crossVectors(axis,e),v);
    for(let k=0;k<3;k++){
      const i=I[j+k];
      sum[i*3]+=grad.x;sum[i*3+1]+=grad.y;sum[i*3+2]+=grad.z;
      weight[i]+=area2;
    }
  }
  const data=new Int16Array(3*count);
  for(let i=0;i<count;i++){
    const h=pull[i];
    axis.fromBufferAttribute(n,i).normalize();
    if(axis.lengthSq()<.999)throw Error('Invalid cloth normal');
    grad.fromArray(sum,i*3).multiplyScalar(1/Math.max(1e-15,weight[i]));
    grad.addScaledVector(axis,-grad.dot(axis));
    const fall=1/Math.hypot(17,grad.length());
    // A mild common slant on the unpressed cloth. Around a button or
    // welt the tips are shorter and displaced away from compression.
    t.copy(down).addScaledVector(axis,-down.dot(axis));
    P.copy(axis).addScaledVector(t,.337+.263*h).addScaledVector(grad,-.557*fall);
    P.setLength(1-.387*h);
    for(let k=0;k<3;k++)data[3*i+k]=Math.round(32767*P.getComponent(k));
  }
  g.setAttribute('napBias',new Int16BufferAttribute(data,3,true));
}
