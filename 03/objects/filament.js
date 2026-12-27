// Round, closed metal wire. The frames start at a known solder point,
// parallel transport between stations and meet a specified butt plane.
import * as T from '../../vendor/three.module.js';
import {Skin,tau,repeat,mesh} from '../forms.js';
import {join,soften} from '../mill.js';
export const point=(...a)=>new T.Vector3(...a);
export function filament(g,m,label,curve,start,end,radius,steps,sides=18){
  const s=new Skin();
  const loops=[];
  let axis=null,old=null;
  const rot=new T.Quaternion();
  for(let i=0;i<=steps;i++){
    const t=i/steps;
    const p=curve.getPoint(t);
    const d=(i===0?start:i===steps?end:curve.getTangent(t)).clone().normalize();
    if(!axis)axis=point(0,0,1).addScaledVector(d,-d.z).normalize();
    else axis.applyQuaternion(rot.setFromUnitVectors(old,d)).normalize();
    old=d;
    const B=axis.clone().cross(d);
    const [x,y]=radius(t);
    const ring=repeat(sides,(_,f)=>{
      const u=p.clone().addScaledVector(axis,x*Math.cos(f*tau)).addScaledVector(B,y*Math.sin(f*tau));
      return s.add(u.x,u.y,u.z,t,f);
    });
    if(i===0)loops.push(Array(sides).fill(s.add(p.x,p.y,p.z,0,0)));
    loops.push(ring);
    if(i===steps)loops.push(Array(sides).fill(s.add(p.x,p.y,p.z,1,0)));
  }
  join(s,loops);
  const o=mesh(g,m,soften(s.geometry()));
  o.name=label;
  o.userData.wire={start:curve.getPoint(0),end:curve.getPoint(1)};
  return o;
}
