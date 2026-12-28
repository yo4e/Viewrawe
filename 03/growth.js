// Recover each parallel-transported stem frame after static batching.
// The modeller emits rings in order and stores the two pole IDs last.
// Preserve the circular parameter as a vector through interpolation.
import * as T from '../vendor/three.module.js';
export function growth(g){
  const {position:p,uv}=g.attributes;
  const data=new Float32Array(4*p.count);
  const point=new T.Vector3(),axis=new T.Vector3(),last=point.clone();
  const stems=[];
  for(let i=0;i<p.count;){
    const v=uv.getY(i),start=i;
    let n=1;
    while(i+n<p.count&&uv.getY(i+n)===v)n++;
    if(n<7||n>16)throw Error('Stem ring count');
    let length=0;
    while(i+n<=p.count&&(i===start||uv.getY(i)>uv.getY(i-1))){
      axis.set(0,0,0);
      for(let k=0;k<n;k++){
        if(uv.getY(i)!==uv.getY(i+k))throw Error('Crossed a growing tip');
        axis.add(point.fromBufferAttribute(p,i+k));
      }
      axis.multiplyScalar(1/n);
      if(i>start)length+=1000*last.distanceTo(axis);
      last.copy(axis);
      for(let k=0;k<n;k++){
        const phase=2*Math.PI*k/n;
        const r=point.fromBufferAttribute(p,i+k).distanceTo(axis);
        data.set([Math.cos(phase),Math.sin(phase),length,r*1000],4*(i+k));
      }
      i+=n;
    }
    if(i+1>=p.count||uv.getY(i)!==v||uv.getY(i+1)!==uv.getY(i-1))throw Error('Missing stem pole');
    data[4*(i+1)+2]=length;
    stems.push({kind:v,start,n,rings:(i-start)/n,length});
    i+=2;
  }
  g.setAttribute('cane',new T.BufferAttribute(data,4));
  return stems;
}
