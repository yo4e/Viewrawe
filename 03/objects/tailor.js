// A padded case. The decorative welt, the shallow trench under it, the
// top and boxing panels all use one mapping from rest to stuffed shape.
// All dimensions and both seam coordinates are in mm.
import * as T from '../../vendor/three.module.js';
import {Skin,mesh} from '../forms.js';
import {framePath,fill} from '../loft.js';
import {cord} from '../cord.js';
import {soften,join} from '../mill.js';
const {hypot,sin,cos,abs,PI,exp}=Math;
export const bell=x=>exp(-x*x);
export function pillow(g,cloth,piping,name,model,{
  width,span,depth,r,edge,turn=edge,nx,nz,nr=11,wall=5,positive=true,negative=true,
  angle=.68,gauge=3.1,sub=2,angular=10
}){
  const a=width*.5-r,b=span*.5-r,h=depth*.5;
  if(r<=edge||h<=turn||a<=0||b<=0)throw Error('Pillow bounds '+name);
  const s=new Skin(),yarn=new Skin(),dye=[];
  const loop=framePath(a,b,r,nx,nz,nr);
  const tape=framePath(a,b,r,nx*sub,nz*sub,nr*sub);
  function ringCurve(t,sign){
    return [edge*(1-cos(t)),(h-turn*(1-sin(t)))*sign];
  }
  function add(x,y,z,dist=64,t=0){
    const [X,Y,Z,pull=0]=model(x,y,z);
    // Smooth compression controls nap direction, independent of material.
    dye.push(x*.001,z*.001,pull);
    return [X,Y,Z,dist,t];
  }
  function wrapPlate(sign){
    return fill(s,a,b,nx,nz,nr,(x,z)=>add(x,h*sign,z),sign>0);
  }
  function line(inset,level,dist){
    const ring=loop(inset);
    let length=0;
    return ring.map(([x,z],i)=>{
      if(i)length+=hypot(x-ring[i-1][0],z-ring[i-1][1]);
      return s.add(...add(x,level,z,dist,length));
    });
  }
  function side(sign,corded){
    const rows=[],steps=[];
    for(let i=0;i<=11;i++)steps.push(i*PI/22);
    if(corded){
      const pivot=ringCurve(angle,sign);
      for(const offset of [-2.21,-1.32,-.74,-.37,0,.37,.74,1.32,2.21]){
        const t=angle+offset*gauge/hypot(edge*sin(angle),turn*cos(angle));
        if(t>0&&t<PI/2)steps.push(t);
      }
      const [inset,level]=pivot;
      const ring=tape(inset);
      let length=0;
      cord(yarn,ring.map(([x,z],i)=>{
        const [a,b]=ring[(i+1)%ring.length],p=model(x,level,z);
        const [X,Z]=ring[(i+ring.length-1)%ring.length];
        const advance=new T.Vector3(...model(a,level,b)).sub(new T.Vector3(...model(X,level,Z)));
        // Follow the deformed cross section, not an unbent average normal.
        const [q1,y1]=ringCurve(angle+.017,sign),[q0,y0]=ringCurve(angle-.017,sign);
        const dx=b-Z,dz=X-a,k=1/hypot(dx,dz);
        const through=(d,y)=>new T.Vector3(...model(x+(inset-d)*k*dx,y,z+(inset-d)*k*dz));
        const cross=through(q1,y1).sub(through(q0,y0));
        const N=cross.cross(advance).normalize().multiplyScalar(sign);
        const P=new T.Vector3(...p).addScaledVector(N,gauge*.254);
        if(i)length+=hypot(x-X,z-Z);
        return {p:P.toArray(),n:N.toArray(),r:gauge*(1+.022*sin(length*.092)),t:length};
      }),angular,true);
    }
    const speed=hypot(edge*sin(angle),turn*cos(angle));
    const sorted=steps.sort((a,b)=>a-b).filter((v,i,j)=>!i||v-j[i-1]>.011);
    for(const f of sorted){
      const [u,y]=ringCurve(f,sign);
      const dist=corded?(f-angle)*speed:64;
      const indent=.624*gauge*bell(dist/(.846*gauge));
      rows.push(line(u+indent*cos(f),y-indent*sign*sin(f),dist));
    }
    if(r-edge>1.4)rows.push(line((edge+r)*.5,h*sign,48));
    rows.push(wrapPlate(sign));
    return rows;
  }
  const rows=side(-1,negative).reverse();
  for(let i=1;i<wall;i++){
    const t=i/wall,f=sin(PI*t);
    rows.push(line(-f*2.76,(h-turn)*(2*t-1),-48));
  }
  rows.push(...side(1,positive));
  join(s,rows);
  const geom=soften(s.geometry());
  geom.setAttribute('color',new T.Float32BufferAttribute(dye,3));
  const face=mesh(g,cloth,geom);face.name=name;
  if(yarn.index.length){
    const welt=mesh(g,piping,soften(yarn.geometry()));welt.name=name+' | welt';
  }
  return face;
}
