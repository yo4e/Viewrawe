// A small, independent vertical probe for the underside of the tassels,
// doors and feet. All measurements are in mm on the assembled scene.
import * as T from '../../vendor/three.module.js';
export function heights(list,pitch=18){
  const cells=new Map();
  const hash=(x,z)=>x+z*65536;
  const I=x=>Math.floor(x/pitch);
  for(const o of list){
    o.updateWorldMatrix(true,false);
    const g=o.geometry,index=g.index.array,attribute=g.attributes.position;
    const p=Array.from({length:attribute.count},(_,i)=>
      new T.Vector3().fromBufferAttribute(attribute,i).applyMatrix4(o.matrixWorld).multiplyScalar(1000));
    for(let i=0;i<index.length;i+=3){
      const a=p[index[i]],b=p[index[i+1]],c=p[index[i+2]];
      const x0=I(Math.min(a.x,b.x,c.x)),x1=I(Math.max(a.x,b.x,c.x));
      const z0=I(Math.min(a.z,b.z,c.z)),z1=I(Math.max(a.z,b.z,c.z));
      const u=b.clone().sub(a),v=c.clone().sub(a);
      const den=u.x*v.z-u.z*v.x;
      if(den>=-.000001)continue;
      const t={a,u,v,den,id:index[i]};
      for(let x=x0;x<=x1;x++)for(let z=z0;z<=z1;z++){
        const k=hash(x,z);
        if(!cells.has(k))cells.set(k,[]);
        cells.get(k).push(t);
      }
    }
  }
  return (x,z,accept=null,limit=Infinity)=>{
    const emit=cells.get(hash(I(x),I(z)));
    if(!emit)return -Infinity;
    let y=-Infinity;
    for(const {a,u,v,den,id} of emit){
      if(accept&&!accept(id))continue;
      const dx=x-a.x,dz=z-a.z;
      const s=(dx*v.z-dz*v.x)/den,t=(u.x*dz-u.z*dx)/den;
      if(s>=0&&t>=0&&s+t<=1){
        const l=a.y+u.y*s+v.y*t;
        if(l<=limit)y=Math.max(y,l);
      }
    }
    return y;
  };
}
