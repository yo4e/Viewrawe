// Small continuous pigment field in the volume of a heat-pressed tip.
// Scalar density is sampled along the refracted ray, not a bitmap of
// a finish on the outside. All octaves close on the 3D tile.
import * as T from '../../vendor/three.module.js';
import {rnd,smooth,mix} from '../forms.js';
function lattice(random,n){
  const d=Float32Array.from({length:n*n*n},()=>random()-.5);
  const at=(x,y,z)=>d[((z&(n-1))*n+(y&(n-1)))*n+(x&(n-1))];
  return (a,b,c)=>{
    a*=n;b*=n;c*=n;
    const x=Math.floor(a),y=Math.floor(b),z=Math.floor(c);
    const u=smooth(a-x),v=smooth(b-y),w=smooth(c-z);
    const on=(i,j)=>mix(at(x,i,j),at(x+1,i,j),u);
    return mix(mix(on(y,z),on(y+1,z),v),mix(on(y,z+1),on(y+1,z+1),v),w);
  };
}
export function marbling(){
  const seed=rnd(199729),n=80;
  const [a,b,c,d]=[4,8,16,32].map(k=>lattice(seed,k));
  const bytes=new Uint8Array(n*n*n);
  for(let k=0;k<n;k++)for(let j=0;j<n;j++)for(let i=0;i<n;i++){
    const x=(i+.5)/n,y=(j+.5)/n,z=(k+.5)/n;
    const h=b(y,z,x)+.621*c(x,y,z)+.314*d(z,x,y);
    const px=x+.155*h+.117*a(y,z,x);
    const py=y+.107*c(y,z,x)-.12*h;
    const pz=z+.124*a(x,y,z)+.082*h;
    const q=a(px,py,pz)+.511*b(pz,px,py)+.294*c(py,pz,px)+.131*d(px,py,pz);
    bytes[(k*n+j)*n+i]=Math.round(smooth((q+.198)/.345)*255);
  }
  const tex=new T.Data3DTexture(bytes,n,n,n);
  tex.format=T.RedFormat;
  tex.wrapS=tex.wrapT=tex.wrapR=T.RepeatWrapping;
  tex.minFilter=T.LinearMipmapLinearFilter;tex.magFilter=T.LinearFilter;
  tex.generateMipmaps=true;tex.needsUpdate=true;
  return tex;
}
