// Project support inequalities at the vertices of every overlap polygon.
// Both surfaces are affine on a projected triangle. Their separation is
// therefore minimal at one of those vertices (including edge crossings).
import * as T from '../../vendor/three.module.js';
const {min,max}=Math;

function footprint(mesh,box,down){
  const {geometry:g,matrixWorld:transform}=mesh;
  const P=g.attributes.position,I=g.index.array;
  const vertices=[];
  const at=i=>vertices[i]??(vertices[i]=new T.Vector3()
    .fromBufferAttribute(P,i).applyMatrix4(transform).multiplyScalar(1000));
  const faces=[];
  for(let k=0;k<I.length;k+=3){
    const a=at(I[k]),b=at(I[k+1]),c=at(I[k+2]);
    const x=min(a.x,b.x,c.x),z=min(a.z,b.z,c.z),X=max(a.x,b.x,c.x),Z=max(a.z,b.z,c.z);
    if(x>box.max.x||z>box.max.z||X<box.min.x||Z<box.min.z)continue;
    const det=orient(a,b,c);
    if(down?det<1.e-8:det>-1.e-8)continue;
    faces.push({a,b,c,x,z,X,Z,det,k});
  }
  return faces;
}
function orient(a,b,p){
  return (b.x-a.x)*(p.z-a.z)-(b.z-a.z)*(p.x-a.x);
}
function clip(vertices,a,b){
  const kept=[];
  for(let i=0;i<vertices.length;i++){
    const p=vertices[i],q=vertices[(i+1)%vertices.length];
    const u=orient(a,b,p),v=orient(a,b,q);
    if(u>=0)kept.push(p);
    if((u>=0)!==(v>=0))kept.push(p.clone().lerp(q,u/(u-v)));
  }
  return kept;
}

// Restrict both the initial graph solve and final contact test to the
// triangles under the disc. Heights here are in the assembled world.
export function patch(o,supports){
  const box=new T.Box3().setFromObject(o,true);
  box.min.multiplyScalar(1000);box.max.multiplyScalar(1000);
  const seats=supports.flatMap(mesh=>footprint(mesh,box,false));
  function height(p){
    let y=-Infinity;
    for(const s of seats){
      if(p.x<s.x||p.z<s.z||p.x>s.X||p.z>s.Z)continue;
      const {a,b,c,det}=s;
      const u=orient(b,c,p)/det,v=orient(c,a,p)/det,w=1-u-v;
      if(u>=-1e-9&&v>=-1e-9&&w>=-1e-9)y=max(y,u*a.y+v*b.y+w*c.y);
    }
    return y;
  }
  return {box,seats,height};
}

// Only a compliant underside with +Y vertical in its local frame.
// Project positive corrections, which cannot reopen earlier contacts.
export function seatOn(o,{box,seats},margin=.006){
  const g=o.geometry,I=g.index.array,attr=g.attributes.position;
  const lift=new Float32Array(attr.count);
  let constraints=0,adjustments=0;
  for(const {a,b,c,x,z,X,Z,k,det} of footprint(o,box,true)){
    const A=I[k],B=I[k+1],C=I[k+2];
    for(const s of seats){
      if(x>s.X||X<s.x||z>s.Z||Z<s.z)continue;
      const polygon=clip(clip(clip([s.a,s.b,s.c],a,b),b,c),c,a);
      for(const p of polygon){
        constraints++;
        const u=max(0,orient(b,c,p)/det);
        const v=max(0,orient(c,a,p)/det);
        const w=max(0,orient(a,b,p)/det);
        const depth=p.y+margin-u*(a.y+lift[A])-v*(b.y+lift[B])-w*(c.y+lift[C]);
        if(depth<=1e-8)continue;
        const step=depth/(u*u+v*v+w*w);
        lift[A]+=u*step;lift[B]+=v*step;lift[C]+=w*step;
        adjustments++;
      }
    }
  }
  for(let i=0;i<lift.length;i++)if(lift[i])attr.setY(i,attr.getY(i)+.001*lift[i]);
  return {constraints,adjustments};
}
