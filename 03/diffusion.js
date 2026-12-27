// A few millimetres of diffusion through a covered floret. Use the
// same kernel and its own glume, never another ear behind or beside it.
// Store radiant flux and its first normal moment in three axial bins.
// Like the source irradiance, the output uses a square-root transfer.
import * as T from '../vendor/three.module.js';
const stride=13;
export function diffuseSeeds(groups){
  const store=new Map(),elements=[];
  for(const {geometry:g,material:m} of groups){
    const f=m.userData.finish,leaf=f==='glume';
    if(!leaf&&f!=='straw')continue;
    const {bounce,normal,uv,color}=g.attributes;
    const values=new Uint8Array(bounce.count*3);
    g.setAttribute('insideFlux',new T.BufferAttribute(values,3,true));
    for(let i=0;i<bounce.count;i++){
      if(!leaf&&uv.getY(i)<1.9)continue;
      const key=Math.floor(leaf?color.getX(i):color.getZ(i));
      const along=leaf?uv.getY(i)*.797:(uv.getY(i)-2.)/.878;
      let sums=store.get(key);
      if(!sums)store.set(key,sums=new Float32Array(3*stride));
      const t=Math.max(.0,Math.min(1.9999,2.*along));
      const a=Math.floor(t)*stride,d=t%1;
      const x=normal.getX(i),y=normal.getY(i),z=normal.getZ(i);
      elements.push({a,d,x,y,z,i,sums,values});
      if(leaf&&color.getZ(i)===0)continue;
      for(let s=0;s<2;s++){
        const j=a+stride*s,w=(s?d:1.-d)*(leaf?.881:1.);
        sums[j]+=w;
        for(let c=0;c<3;c++){
          const e=4.*bounce.getComponent(i,c)**2*w,o=j+1+4*c;
          sums[o]+=e;sums[o+1]+=e*x;sums[o+2]+=e*y;sums[o+3]+=e*z;
        }
      }
    }
  }
  for(const {a,d,x,y,z,i,sums,values} of elements){
    for(let c=0;c<3;c++){
      let e=0;
      for(let h=0;h<2;h++){
        const j=a+stride*h,m=j+1+4*c;
        const moment=x*sums[m+1]+y*sums[m+2]+z*sums[m+3];
        e+=(h?d:1.-d)*(sums[m]-.813*moment)/Math.max(1.e-6,sums[j]);
      }
      values[3*i+c]=Math.min(255,Math.round(127.5*Math.sqrt(Math.max(e,0))));
    }
  }
  return store.size;
}
