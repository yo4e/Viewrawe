import {warp} from './warp.js';
// Coordinates are millimetres on the floor. Rows of two-ended knots
// stop short of the warp border at either end. The cut appearance and
// the more distant woven surface read the same map of dyed thread.
import * as T from '../../vendor/three.module.js';
import {material,group,mesh,Skin,tau,rnd,clamp,mix,smooth} from '../forms.js';
export const layout={width:2492,depth:2132,columns:680,rows:584,cx:40,cz:220};
const {width,depth,columns,rows,cx,cz}=layout;
const {abs,min,max,sin,cos,pow,hypot,sqrt,round}=Math;

// This texture is the drawing authored for the original room, resampled
// as 680 by 584 dye assignments. The backbone, nap, irregularity and all
// incident light are independent of the colours in the design.
export function chart(painting){
  if(!painting.image||typeof document==='undefined')return new T.Texture();
  const c=document.createElement('canvas');
  c.width=columns;c.height=rows;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='medium';
  ctx.drawImage(painting.image,0,0,columns,rows);
  const bytes=ctx.getImageData(0,0,columns,rows).data;
  const dye=new T.DataTexture(new Uint8Array(bytes.buffer),columns,rows,T.RGBAFormat);
  dye.colorSpace=T.SRGBColorSpace;
  dye.minFilter=T.LinearMipmapLinearFilter;dye.magFilter=T.NearestFilter;
  dye.anisotropy=8;dye.generateMipmaps=true;dye.needsUpdate=true;
  return dye;
}

export function supports(root){
  root.updateMatrixWorld(true);
  const marks=[];
  root.traverse(o=>{
    if(!o.isMesh||!['Felt','Glide'].includes(o.name))return;
    const box=new T.Box3().setFromObject(o,true);
    const p=box.getCenter(new T.Vector3()).multiplyScalar(1000);
    if(abs(p.x-cx)>width*.5||abs(p.z-cz)>depth*.5)return;
    marks.push({x:p.x,z:p.z,y:1000*box.min.y,r:o.name==='Glide'?20.1:12.14});
  });
  return marks;
}
export function loom(marks){
  // The warp is imperfect but continuous. Keep the top, the bound
  // perimeter and the warp ends in exactly the same coordinate frame.
  function shape(x,z){
    const edgeX=width*.5-abs(x),edgeZ=depth*.5-abs(z);
    const twist=z*.0169,fold=x*.01612;
    const corner=1.-smooth((edgeX+edgeZ)/71);
    const wear=corner*corner*(10.41+1.823*cos(.043*x+z*.033));
    const u=x*(1.-wear*2/width)+1.471*sin(twist)+.738*sin(z*.0547)+cx;
    const v=z*(1.-wear*2/depth)+1.861*cos(fold)+.53*cos(x*.043)+cz;
    const undulation=.139*sin(.022*u+.021*v)+.17*cos(u*.012-v*.025);
    const floor=.023+.059*sin(.071*u-.023*v)+.121*cos(u*.02311+.0413*v);
    const lift=corner*1.019+.312*(1.-smooth(edgeZ/14))*(.5+.5*cos(x*.023));
    const blanket=floor+lift;
    const footpath=1.-smooth(abs(x-.189*z-277.)/431);
    const ends=1.-smooth(min(edgeZ,edgeX)/9.89);
    const intact=4.91+.11*cos(u*.064-v*.0067)+.421*undulation-.368*footpath-.68*ends;
    let y=blanket+intact,compression=0;
    for(const m of marks){
      if(abs(m.x-u)>53||abs(m.z-v)>53)continue;
      const d=hypot(u-m.x,v-m.z)-m.r;
      const weight=1.-smooth((d+3.461)/16.961);
      y=mix(y,m.y+.328,weight);
      compression=max(compression,weight);
    }
    return {x:u,y,z:v,floor:blanket,anchor:blanket+2.009,compression,footpath};
  }
  return shape;
}

export function blanket(shape){
  const nu=columns/2,nv=rows/2;
  const s=new Skin(),colour=[];
  for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++){
    const u=i/nu,v=j/nv;
    const node=shape(width*(u-.5),depth*(v-.5));
    const {x,y,z,compression,footpath,anchor}=node;
    const k=s.add(x,y,z,u,v);
    colour.push(y-anchor,compression,footpath);
    if(i&&j){
      const a=k-nu-2,b=k-nu-1,c=k-1;
      if((i+j)%2)s.index.push(a,c,b,b,c,k);
      else s.index.push(a,k,b,a,c,k);
    }
  }
  const g=s.geometry();
  g.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  return g;
}

export function carpet(root,mat,painting,solved){
  const marks=supports(root);
  const g=group(root,'Madder wool');
  const shape=loom(marks);
  const dye=painting.isTexture?painting:chart(painting);
  const m=material(mat,'tufted','plain',0xffffff,
    {roughness:.926,vertexColors:true,map:dye},0x804633);
  m.userData.pileBed=true;
  const bed=mesh(g,m,blanket(shape));
  bed.name='Pile';
  warp(g,mat,shape,layout,solved);return {bed,shape,marks,g};
}
