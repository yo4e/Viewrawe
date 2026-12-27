// Rounded paths and indexed machined parts. All dimensions are in mm.
// One path supplies matching boundary loops at several offsets. Tangent
// coordinates are fixed, including along the straight runs between fillets.
import * as T from '../vendor/three.module.js';
import {Skin,repeat,mesh,place} from './forms.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';

export function path(w,d,r,n=6,pitch=Infinity){
  const points=[];
  for(let j=0;j<4;j++){
    const cx=(w*.5-r)*(j===0||j===3?1:-1);
    const cz=(d*.5-r)*(j<2?1:-1);
    for(let i=0;i<=n;i++){
      const a=(j+i/n)*Math.PI*.5;
      points.push([cx,cz,Math.cos(a),Math.sin(a)]);
    }
    const count=Math.max(1,Math.ceil(2*Math.abs(j%2?cz:cx)/pitch));
    const [,,,v]=points.at(-1);
    for(let i=1;i<count;i++)points.push(j%2?[cx,cz*(1-2*i/count),Math.sign(cx),0]:
      [cx*(1-2*i/count),cz,0,v]);
  }
  return (inset=0)=>points.map(([x,z,a,b])=>[x+(r-inset)*a,z+(r-inset)*b]);
}
export function cap(skin,outline,holes=[],axis=1,sign=1){
  const x=(axis+1)%3,y=(axis+2)%3,p=skin.p;
  const xy=i=>new T.Vector2(Math.fround(p[3*i+x]),Math.fround(p[3*i+y]));
  const ids=[...outline,...holes.flat()];
  const faces=T.ShapeUtils.triangulateShape(outline.map(xy),holes.map(h=>h.map(xy)));
  for(const [a,b,c] of faces){
    if(sign>0)skin.index.push(ids[a],ids[b],ids[c]);
    else skin.index.push(ids[a],ids[c],ids[b]);
  }
}
export function join(skin,loops,reverse=false){
  for(let i=1;i<loops.length;i++)skin.bridge(loops[i-1],loops[i],reverse);
}
export function waist(skin,shape,profile,x=0,z=0,uv=(u,v)=>[u,v]){
  return profile.map(([y,inset,k])=>shape(inset).map(([xx,zz])=>skin.add(x+xx,y,z+zz,...uv(xx,zz,y,k))));
}

// Angle weighted normals avoid tilting a corner towards a long adjacent
// strip. The unit face contribution is weighted by its angle at the vertex.
export function soften(g){
  const I=g.index.array,a=g.attributes.position,p=[0,1,2].map(()=>new T.Vector3());
  const normals=new Float32Array(a.count*3);
  const e=new T.Vector3(),d=new T.Vector3(),n=new T.Vector3();
  for(let i=0;i<I.length;i+=3){
    for(let j=0;j<3;j++)p[j].fromBufferAttribute(a,I[i+j]);
    n.crossVectors(e.subVectors(p[1],p[0]),d.subVectors(p[2],p[0])).normalize();
    for(let j=0;j<3;j++){
      const w=e.subVectors(p[(j+1)%3],p[j]).angleTo(d.subVectors(p[(j+2)%3],p[j]));
      const k=3*I[i+j];
      normals[k]+=w*n.x;normals[k+1]+=w*n.y;normals[k+2]+=w*n.z;
    }
  }
  g.setAttribute('normal',new T.BufferAttribute(normals,3));
  g.normalizeNormals();return g;
}

export function plate(g,m,x,y,z,w,h,d,r,edge=.26,n=7,uv=(a,b)=>[a/w+.5,.5-b/d]){
  const s=new Skin(),b=Math.min(r*.79,h*.456,edge);
  const outline=path(w,d,r,n);
  const rows=waist(s,outline,[[0,b+.02],[0,b],[.136*b,.5*b],[.5*b,.136*b],[b,0],
    [h-b,0],[h-.5*b,.136*b],[h-.136*b,.5*b],[h,b],[h,b+.02]],0,0,uv);
  join(s,rows);
  cap(s,rows[0],[],1,-1);cap(s,rows.at(-1));
  return mesh(g,m,soften(s.geometry()),x,y,z);
}

export function block(g,m,x,y,z,w,h,d,r=0,n=2){
  return mesh(g,m,r?new RoundedBoxGeometry(w*.001,h*.001,d*.001,n,r*.001):
    new T.BoxGeometry(w*.001,h*.001,d*.001),x,y,z);
}
export function cylinder(g,m,x,y,z,r,h,n=32){
  return mesh(g,m,new T.CylinderGeometry(r*.001,r*.001,h*.001,n),x,y,z);
}
export function strand(g,m,r,points,nt=32,ns=10,closed=false){
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x*.001,y*.001,z*.001)),closed);
  return mesh(g,m,new T.TubeGeometry(curve,nt,r*.001,ns,closed),0,0,0);
}

// Improve a planar cap before bending. Repeatedly flip an internal
// diagonal when its opposite angles exceed pi, leaving the outline and
// the holes fixed. Long fans from a triangulated polygon can invert when
// the straight billet is later warped, especially along a straight run.
export function relax(s,start,axis=1){
  const I=s.index,p=s.p,n=p.length/3;
  const x=(axis+1)%3,y=(axis+2)%3;
  function turn(a,b,c){
    return (p[b*3+x]-p[a*3+x])*(p[c*3+y]-p[a*3+y])-
      (p[b*3+y]-p[a*3+y])*(p[c*3+x]-p[a*3+x]);
  }
  function angle(a,b,c){
    const dot=(p[b*3+x]-p[a*3+x])*(p[c*3+x]-p[a*3+x])+
      (p[b*3+y]-p[a*3+y])*(p[c*3+y]-p[a*3+y]);
    return Math.atan2(Math.abs(turn(a,b,c)),dot);
  }
  for(let iteration=0;iteration<128;iteration++){
    const edges=new Map(),changed=new Set();
    for(let i=start;i<I.length;i+=3){
      for(let j=0;j<3;j++){
        const a=I[i+j],b=I[i+(j+1)%3],c=I[i+(j+2)%3];
        const edge=edges.get(b*n+a);
        if(!edge){edges.set(a*n+b,[i,c]);continue}
        const [k,d]=edge;
        if(changed.has(k)||turn(c,d,a)*turn(c,d,b)>=0)continue;
        if(angle(c,a,b)+angle(d,a,b)<=Math.PI+1e-7)continue;
        I[i]=a;I[i+1]=d;I[i+2]=c;
        I[k]=d;I[k+1]=b;I[k+2]=c;
        changed.add(i);changed.add(k);
        break;
      }
    }
    if(!changed.size)return;
  }
  throw Error('Unstable triangulation');
}
