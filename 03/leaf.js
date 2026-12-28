import {vines} from './objects/pothos.js';
const widths=vines.flatMap(v=>v.leaves.map(a=>a[6]));
import * as T from '../vendor/three.module.js';
// Front and back vertices travel together through the modelling tools.
// Convert the displacement to a path along the mean blade normal. Stop
// before it collapses on the closed, rounded edge of the lamina.
export function section(g,cordate){
  const {position:p,normal:n}=g.attributes;
  const w=new Float32Array(3*p.count);
  const x=new T.Vector3(),v=x.clone(),tmp=x.clone();
  for(let i=0;i<p.count;i+=2){
    x.fromBufferAttribute(p,i).sub(tmp.fromBufferAttribute(p,i+1));
    v.fromBufferAttribute(n,i).sub(tmp.fromBufferAttribute(n,i+1)).normalize();
    const c=Math.abs(x.dot(v));
    const width=cordate?widths[Math.round(g.attributes.color.getY(i)*widths.length)]:0;
    for(let j=i;j<=i+1;j++){
      w[j*3]=1e3*x.length();
      w[j*3+1]=Math.max(.59,c/x.length());
      w[j*3+2]=width;
    }
  }
  g.setAttribute('bladeMM',new T.BufferAttribute(w,3));
  return w;
}
