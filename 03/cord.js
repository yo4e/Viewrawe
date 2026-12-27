// Rings normal to a space curve. The support normal is supplied by the
// upholstered surface, which prevents a frame flip on a flat or inflexion.
import * as T from '../vendor/three.module.js';
import {tau,repeat} from './forms.js';
import {join} from './mill.js';
export function cord(s,samples,n=8,closed=false,pliable=false){
  const D=new T.Vector3(),U=D.clone(),V=D.clone(),P=D.clone();
  const a=samples.length;
  const t0=D.clone(),t1=D.clone(),tangent=D.clone(),off=D.clone();
  const rot=new T.Quaternion();
  const rows=samples.map(({p,r,n:axis,t,scale=1},i)=>{
    const before=samples[i?i-1:closed?a-1:0].p;
    const after=samples[i<a-1?i+1:closed?0:a-1].p;
    let l0=0,l1=0;
    if(pliable){
      // Bisect the corner and parallel-transport the cross section. An
      // arbitrary reference axis could flip when the cord doubles back.
      l0=t0.fromArray(p).sub(P.fromArray(before)).length();
      l1=t1.fromArray(after).sub(P.fromArray(p)).length();
      D.copy(t0.normalize()).add(t1.normalize()).normalize();
      if(i===0)U.fromArray(axis);
      else U.applyQuaternion(rot.setFromUnitVectors(tangent,D));
      tangent.copy(D);
    }else{
      D.fromArray(after).sub(P.fromArray(before)).normalize();
      U.fromArray(axis);
    }
    U.addScaledVector(D,-D.dot(U)).normalize();
    V.crossVectors(D,U);
    return repeat(n,(_,phase)=>{
      const angle=tau*phase;
      off.copy(U).multiplyScalar(Math.cos(angle)).addScaledVector(V,scale*Math.sin(angle));
      let width=r;
      if(pliable&&l0&&l1){
        // Limit each spoke against the two perpendicular bisectors.
        const d=Math.max(-off.dot(t0)/l0,off.dot(t1)/l1);
        if(d>0)width=Math.min(r,.442/d);
      }
      P.fromArray(p).addScaledVector(off,width);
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
