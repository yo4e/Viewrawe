import * as T from '../../vendor/three.module.js';
// Roll onto the oblique supporting plane with the lowest centre of
// mass in a small cone. Vertices define the support. No box proxy.
export function rest(geometry){
  const P=geometry.attributes.position,I=geometry.index;
  const p=[],centre=new T.Vector3(),cp=centre.clone();
  for(let i=0;i<P.count;i++)p.push(new T.Vector3().fromBufferAttribute(P,i));
  let v=0;
  for(let i=0;i<I.count;i+=3){
    const [a,b,c]=[0,1,2].map(k=>p[I.getX(i+k)]);
    const vol=a.dot(cp.crossVectors(b,c));
    v+=vol;centre.addScaledVector(a,vol).addScaledVector(b,vol).addScaledVector(c,vol);
  }
  centre.multiplyScalar(.25/v);
  const n=new T.Vector3(),up=new T.Vector3(0,1,0);
  let low=Infinity,A=0,B=0;
  for(let step=.31;step>1.e-6;step*=.5){
    const a=A,b=B;
    for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
      const u=a+i*step,w=b+j*step;
      if(u*u+w*w>.774)continue;
      n.set(u,1,w).normalize();
      let h=1;
      for(const q of p)h=Math.min(h,n.dot(q));
      const level=centre.dot(n)-h;
      if(level<low){low=level;A=u;B=w}
    }
  }
  n.set(A,1,B).normalize();
  // A narrow sliver of the hull may be missed by the angular search.
  // Resolve the final supporting triangle, including static stability.
  const near=p.slice().sort((a,b)=>n.dot(a)-n.dot(b)).slice(0,56);
  const tri=new T.Triangle(),face=new T.Vector3(),mass=new T.Vector3();
  let stable=Infinity,match;
  for(let i=0;i<near.length-2;i++)for(let j=i+1;j<near.length-1;j++)for(let k=j+1;k<near.length;k++){
    tri.set(near[i],near[j],near[k]);tri.getNormal(face);
    if(face.y<0)face.negate();
    if(face.y<.36)continue;
    const intercept=face.dot(near[i]);
    const depth=face.dot(centre)-intercept;
    if(depth>=stable||depth<=0)continue;
    mass.copy(centre).addScaledVector(face,-depth);
    if(!tri.containsPoint(mass))continue;
    if(p.some(q=>face.dot(q)<intercept-1.e-11))continue;
    n.copy(face);stable=depth;match=[i,j,k].map(d=>p.indexOf(near[d]));
  }
  return {match,centre};
}
