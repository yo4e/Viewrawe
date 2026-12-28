// Keep the existing sites, but cut into broad facets of the three
// constituents independently. Pull edge samples in toward a common
// interior point of each grain; adjacent faces share the new index.
import * as T from '../vendor/three.module.js';
import {rnd} from './forms.js';
import {soften} from './mill.js';
export function fracture(g){
  const {position:p,uv}=g.attributes,I=g.index.array;
  const count=p.count,edges=new Map(),added=[],out=[];
  const shift=new Float32Array(count);
  const centres=[];
  for(let i=0;i<count;){
    const type=uv.getX(i);
    if(!type||type>3){i++;continue}
    const start=i,hue=uv.getY(i);
    const r=rnd(Math.floor(hue*8388608)+30391);
    const c=new T.Vector3(),v=c.clone();
    const frost=type===1?.204:type===2?.102:.256;
    while(i<count&&uv.getY(i)===hue&&uv.getX(i)===type){
      c.add(v.fromBufferAttribute(p,i));
      centres[i]=c;
      shift[i]=frost*r()**1.3;
      i++;
    }
    c.multiplyScalar(1/(i-start));
  }
  const mid=(a,b)=>{
    const x=Math.min(a,b),y=Math.max(a,b),id=count*x+y;
    if(edges.has(id))return edges.get(id);
    const i=count+added.length;
    edges.set(id,i);
    const q=added.length;
    const r=rnd(Math.floor(uv.getY(a)*1639817)+q*95557);
    const type=uv.getX(a);
    const erosion=(type===1?.293:type===2?.126:.306)*r()**2;
    added.push({a,b,c:centres[a],d:erosion,t:.328+.344*r()});
    return i;
  };
  for(let i=0;i<I.length;i+=3){
    const a=I[i],b=I[i+1],c=I[i+2];
    if(!centres[a]){out.push(a,b,c);continue}
    const x=mid(a,b),y=mid(b,c),z=mid(c,a);
    out.push(a,x,z,b,y,x,c,z,y,x,y,z);
  }
  for(const [name,attr] of Object.entries(g.attributes)){
    if(name==='normal')continue;
    const size=attr.itemSize,n=count+added.length;
    const bytes=new attr.array.constructor(size*n);
    const dst=new T.BufferAttribute(bytes,size,attr.normalized);
    for(let i=0;i<count;i++)for(let j=0;j<size;j++){
      const f=attr.getComponent(i,j);
      dst.setComponent(i,j,shift[i]&&name==='position'?f+shift[i]*(centres[i].getComponent(j)-f):f);
    }
    for(const [i,{a,b,c,d,t}] of added.entries()){
      for(let j=0;j<size;j++){
        const x=attr.getComponent(a,j),y=attr.getComponent(b,j);
        let f=x+t*(y-x);
        if(name==='position')f+=d*(c.getComponent(j)-f);
        dst.setComponent(i+count,j,f);
      }
    }
    g.setAttribute(name,dst);
  }
  g.setIndex(out);soften(g);
  g.computeBoundingBox();g.computeBoundingSphere();
  return added.length;
}
