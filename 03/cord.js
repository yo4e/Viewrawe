// Rings normal to a space curve. The support normal is supplied by the
// upholstered surface, which prevents a frame flip on a flat or inflexion.
import * as T from '../vendor/three.module.js';
import {tau,repeat} from './forms.js';
import {join} from './mill.js';
export function cord(s,samples,n=8,closed=false){
  const D=new T.Vector3(),U=D.clone(),V=D.clone(),P=D.clone();
  const a=samples.length;
  const rows=samples.map(({p,r,n:axis,t,scale=1},i)=>{
    const before=samples[i?i-1:closed?a-1:0].p;
    const after=samples[i<a-1?i+1:closed?0:a-1].p;
    D.fromArray(after).sub(P.fromArray(before)).normalize();
    U.fromArray(axis);U.addScaledVector(D,-D.dot(U)).normalize();
    V.crossVectors(D,U);
    return repeat(n,(_,phase)=>{
      const angle=tau*phase;
      P.fromArray(p).addScaledVector(U,r*Math.cos(angle)).addScaledVector(V,r*scale*Math.sin(angle));
      return s.add(P.x,P.y,P.z,t,Math.cos(angle));
    });
  });
  if(closed)rows.push(rows[0]);
  else{
    const stop=({p,t})=>Array(n).fill(s.add(...p,t,0));
    rows.unshift(stop(samples[0]));rows.push(stop(samples.at(-1)));
  }
  join(s,rows,true);
}
