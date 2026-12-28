// Refine the margins of a closed lamina after matching the lighting file.
// In the modelling mesh the two sides are paired vertices 2i and 2i+1.
// Only the rim quads have mixed parity. Split their bordering triangles
// with the very same indices; no duplicate positions or open cut edges.
import * as T from '../vendor/three.module.js';
import {soften} from './mill.js';
const {min,max,sqrt,ceil}=Math;
export function margin(g){
  const pos=g.attributes.position,I=g.index.array,n=pos.count;
  const next=new Int32Array(n),previous=new Int32Array(n),edge=[];
  next.fill(-1);previous.fill(-1);
  for(let k=0;k<I.length;k+=3){
    const a=I[k],b=I[k+1],c=I[k+2];
    if(((a^b|a^c)&1)===0)continue;
    if(a+1!==b||!(c&1)||I[k+3]!==c||I[k+4]!==c-1||I[k+5]!==a||next[a]>=0)throw Error('Unsupported rim');
    previous[c-1]=a;next[a]=c-1;edge.push(a);k+=3;
  }
  const third=new Int32Array(n);
  third.fill(-1);
  for(let k=0;k<I.length;k+=3){
    if(((I[k]^I[k+1]|I[k]^I[k+2])&1)!==0)continue;
    for(let j=0;j<3;j++){
      const a=I[k+j],b=I[k+(j+1)%3];
      if((a&1?previous[a-1]+1:next[a])===b)third[a]=I[k+(j+2)%3];
    }
  }
  const seq=[],added=[],ends=[];
  const at=i=>new T.Vector3().fromBufferAttribute(pos,i).lerp(new T.Vector3().fromBufferAttribute(pos,i+1),.5);
  const stats={bound:0,limited:0,edges:edge.length,split:0,extra:0,deviation:0,initial:0,residual:0};
  // Unit chord bisectors keep the distance between samples from biasing
  // the tangent. Leave a sharp turn (e.g. the point of a heart) alone.
  const tangent=i=>{
    const a=at(i),u=a.clone().sub(at(previous[i])).normalize(),v=at(next[i]).sub(a).normalize();
    return u.dot(v)<-.11?null:u.add(v).normalize();
  };
  for(const a of edge){
    const b=next[a],v=at(b).sub(at(a)),width=v.length();
    const l=tangent(a),r=tangent(b);
    const d=l?l.multiplyScalar(width).sub(v):new T.Vector3();
    const e=r?r.multiplyScalar(width).sub(v):new T.Vector3();
    const offset=t=>d.clone().multiplyScalar(t*(1-t)**2).addScaledVector(e,-t*t*(1-t));
    // A chord of parameter length 1/m departs from this cubic by
    // at most sup ||p''|| / (8 m^2). Its second derivative is linear.
    const bound=()=>max(d.clone().multiplyScalar(4).addScaledVector(e,2).length(),
                        d.clone().multiplyScalar(2).addScaledVector(e,4).length())/8;
    const countFor=()=>max(1,ceil(sqrt(bound()/.000016)));
    let m=countFor();
    // A short adjacent triangle might lie inside the spline's envelope.
    // Keep a positive signed area on BOTH sides, with enough margin to
    // keep a tooth at the base of a lobe from turning inside out.
    const point=i=>new T.Vector3().fromBufferAttribute(pos,i);
    function sufficient(x,y,u){
      if(u<0)throw Error('No rim neighbour');
      const A=point(x),B=point(y),U=point(u),D=B.clone().sub(A);
      const z=D.clone().cross(U.clone().sub(A)),area=z.length();
      let q=A;
      for(let j=1;j<=m;j++){
        const t=j/m,p=A.clone().addScaledVector(D,t).add(offset(t));
        const n=p.clone().sub(q).cross(U.clone().sub(q));
        if(n.dot(z)<area*max(.43*area/m,.83*n.length()))return false;
        q=p;
      }
      return true;
    }
    let limit=0;
    while(m>1&&(!sufficient(a,b,third[a])||!sufficient(a+1,b+1,third[b+1]))){
      d.multiplyScalar(.5);e.multiplyScalar(.5);
      limit++;m=countFor();
    }
    stats.initial=max(stats.initial,...[.25,.5,.75].map(t=>offset(t).length()));
    stats.bound=max(stats.bound,bound()/(m*m));
    if(limit)stats.limited++;
    if(m>1)stats.split++;
    const chain=seq[a]=[a];
    let last=offset(0);
    for(let j=1;j<=m;j++){
      const t=j/m,w=offset(t);
      const diff=offset((j-.5)/m).distanceTo(last.clone().lerp(w,.5));
      stats.residual=max(stats.residual,diff);
      last=w;
      if(j===m)break;
      chain.push(n+added.length*2);
      added.push({a,b,t,w});
      stats.deviation=max(stats.deviation,w.length());
    }
    chain.push(b);
    seq[b+1]=chain.map(i=>i+1).reverse();
  }
  stats.extra=added.length*2;
  const count=n+stats.extra;
  for(const [name,attr] of Object.entries(g.attributes)){
    if(name==='normal')continue;
    const size=attr.itemSize;
    const data=new attr.array.constructor(size*count);
    const dst=new T.BufferAttribute(data,size,attr.normalized);
    if(attr.isInterleavedBufferAttribute){
      for(let i=0;i<n;i++)for(let j=0;j<size;j++)dst.setComponent(i,j,attr.getComponent(i,j));
    }else data.set(attr.array);
    for(const [k,{a,b,t,w}] of added.entries())for(let side=0;side<2;side++){
      for(let j=0;j<size;j++){
        const x=attr.getComponent(a+side,j),y=attr.getComponent(b+side,j);
        let f=x+t*(y-x);
        if(name==='position')f+=w.getComponent(j);
        if(name==='bounce'||name==='opposite')f=sqrt((1-t)*x*x+t*y*y);
        dst.setComponent(n+k*2+side,j,f);
      }
    }
    g.setAttribute(name,dst);
  }
  for(let k=0;k<I.length;k+=3){
    const a=I[k],b=I[k+1],c=I[k+2];
    if((a^b|a^c)&1){
      const q=seq[a];
      for(let j=1;j<q.length;j++){
        const x=q[j-1],y=q[j];
        ends.push(x,x+1,y+1,x,y+1,y);
      }
      k+=3;continue;
    }
    let split=false;
    for(let z=0;z<3;z++){
      const q=seq[I[k+z]];
      if(!q||q.length<3||q[q.length-1]!==I[k+(z+1)%3])continue;
      if(split)throw Error('Triangle borders multiple margins');
      const u=I[k+(z+2)%3];
      for(let j=1;j<q.length;j++)ends.push(q[j-1],q[j],u);
      split=true;
    }
    if(!split)ends.push(a,b,c);
  }
  g.setIndex(ends);soften(g);
  g.computeBoundingBox();g.computeBoundingSphere();
  return stats;
}
