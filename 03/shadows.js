// A visible opaque convex panel casts a five-plane cone beyond it.
// Candidates are clipped independently per real or virtual camera.
// The entire enclosing solid must lie beyond the camera near plane.
// A dropped candidate can only cause a little extra drawing.
import * as T from '../vendor/three.module.js';
export const budget=16;
const vec=()=>new T.Vector3();
const thickness=.00008;
export function shadows(bytes){
  const raw=new Float32Array(bytes);
  if(raw.length%15)throw Error('Invalid occluder data');
  const all=[];
  for(let i=0;i<raw.length;i+=15){
    const p=vec().fromArray(raw,i),u=vec().fromArray(raw,i+3),v=vec().fromArray(raw,i+6);
    const normal=vec().crossVectors(u,v);
    const area=4*normal.length();
    normal.normalize();
    const corners=[[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>
      p.clone().addScaledVector(u,x).addScaledVector(v,y));
    const bounds=new T.Box3().setFromPoints(corners);
    const stock=new T.Box3(vec().fromArray(raw,i+9),vec().fromArray(raw,i+12));
    all.push({p,area,normal,corners,bounds,stock,priority:0});
  }
  const offered=[],chosen=[];
  const delta=vec(),normal=vec(),a=vec(),b=vec();
  function choose(frustum,eye,planes,max=budget){
    offered.length=chosen.length=0;
    const near=frustum.planes[5],m=near.normal;
    for(const q of all){
      if(!frustum.intersectsBox(q.bounds))continue;
      const {min:l,max:h}=q.stock;
      const z=m.x*(m.x>0?l.x:h.x)+m.y*(m.y>0?l.y:h.y)+m.z*(m.z>0?l.z:h.z);
      if(z+near.constant<=thickness)continue;
      delta.subVectors(q.p,eye);
      const height=Math.abs(q.normal.dot(delta));
      if(height<.0005)continue;
      const measure=delta.lengthSq();
      q.priority=q.area*height/(measure*Math.sqrt(measure));
      if(q.priority>.00175)offered.push(q);
    }
    offered.sort((a,b)=>b.priority-a.priority);
    outer:for(const q of offered){
      if(chosen.length>=max)break;
      for(const other of chosen){
        if(other.p.distanceToSquared(q.p)<.004*q.area&&
           Math.abs(q.normal.dot(other.normal))>.998)continue outer;
      }
      chosen.push(q);
    }
    let k=24;
    function write(n,x){
      planes[k++]=n.x;planes[k++]=n.y;planes[k++]=n.z;planes[k++]=-n.dot(x);
    }
    for(const {p,normal:N,corners} of chosen){
      delta.subVectors(p,eye);
      normal.copy(N);if(normal.dot(delta)<0)normal.negate();
      write(normal,p);
      for(let j=0;j<4;j++){
        a.subVectors(corners[j],eye);b.subVectors(corners[(j+1)%4],eye);
        normal.crossVectors(a,b).normalize();
        if(normal.dot(delta)<0)normal.negate();
        write(normal,eye);
      }
    }
    return (2**chosen.length)-1;
  }
  return {all,chosen,choose};
}
