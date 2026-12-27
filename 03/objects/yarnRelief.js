// Project both sides of the actual loop into periodic relief maps. The
// distant and near materials use the same cross-section, ply and pitch.
import {knit,loopMesh} from './stitch.js';
import {tile,clamp,mix,tau} from '../forms.js';
const {PI,floor,abs,min,max,sin,cos,pow,sqrt,atan2}=Math;
const size=256;
const idx=(x,y)=>(x&(size-1))+size*(y&(size-1));
export function relief(sign=1){
  const mesh=loopMesh(96,20),I=mesh.index.array;
  const {position:P,normal:N,wind:F,along:D}=mesh.attributes;
  const heights=new Float32Array(size*size).fill(-2.864);
  const shape=new Float32Array(size*size*3);
  const courses=new Float32Array(size*size);
  const tex=new Uint8ClampedArray(size*size*4);
  const pick=(p,i,k)=>p.getComponent(i,k);
  const X=i=>P.getX(i)*size/knit.w;
  const Y=i=>P.getY(i)*size/knit.c;
  let covered=0;
  for(let k=0;k<I.length;k+=3){
    const a=I[k],b=I[k+1],c=I[k+2];
    const x0=X(a),y0=Y(a),x1=X(b),y1=Y(b),x2=X(c),y2=Y(c);
    const dx1=x1-x0,dx2=x2-x0,dy1=y1-y0,dy2=y2-y0;
    const area=dx1*dy2-dx2*dy1;
    if(area*sign<=1.e-7)continue;
    const u0=floor(min(x0,x1,x2)),u1=floor(max(x0,x1,x2));
    const v0=floor(min(y0,y1,y2)),v1=floor(max(y0,y1,y2));
    for(let y=v0;y<=v1;y++)for(let x=u0;x<=u1;x++){
      const dx=x+.5-x0,dy=y+.5-y0;
      const t=(dy2*dx-dx2*dy)/area,p=(dx1*dy-dy1*dx)/area,s=1-t-p;
      if(s<0||t<0||p<0)continue;
      const sample=(attr,i)=>pick(attr,a,i)*s+pick(attr,b,i)*t+pick(attr,c,i)*p;
      const index=idx(x,y),z=sample(P,2)*sign;
      if(z<heights[index])continue;
      if(heights[index]<-2.7)covered++;
      heights[index]=z;
      // Signed displacement to the supplying course, not the nearest
      // row on the support. This keeps stripe boundaries knitted.
      courses[index]=-(y+.5)/size;
      const phase=3*atan2(sample(F,2),sample(F,1))-tau*9*sample(F,0);
      const valley=pow(.5-.5*cos(phase),3);
      const grad=.273*sin(phase);
      const nx=sample(N,0),ny=sample(N,1),nz=sample(N,2);
      const tx=sample(D,0),ty=sample(D,1),tz=sample(D,2);
      shape[index*3]=nx+grad*(ty*nz-tz*ny-.55*tx);
      shape[index*3+1]=ny+grad*(tz*nx-tx*nz-.55*ty);
      shape[index*3+2]=1.-.294*valley;
    }
  }
  const dirs=Array.from({length:12},(_,j)=>{
    const u=cos(tau*j/12),v=sin(tau*j/12);
    return [3,8,16,31,55,89].map(d=>[Math.round(u*d),Math.round(v*d),d*knit.c/size]);
  });
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const id=idx(x,y),h=heights[id];
    let light=0;
    for(const d of dirs){
      let top=0;
      for(const [u,v,l] of d)top=max(top,(heights[idx(x+u,y+v)]-h-.062)/l);
      light+=1/(1+top*top);
    }
    const ao=light/dirs.length;
    const tone=shape[id*3+2]*(.47+.53*ao)*(.634+.366*clamp((h+.561)/2.89));
    tex[4*id]=128+127*shape[id*3];
    tex[4*id+1]=128+127*shape[id*3+1];
    tex[4*id+2]=255*tone;
    tex[4*id+3]=128+122*courses[id];
  }
  return {texture:tile(tex,size),coverage:covered/(size*size)};
}
