// Local Loop refinement on an oriented, closed index mesh. Each edge
// supplies one index to both incident faces, also at a transition to a
// protected area (a support or a known line of contact). Lengths in mm.
import {Skin} from '../forms.js';
export function fair(control,strength){
  const {p,uv,index}=control,n=p.length/3;
  const w=Float32Array.from({length:n},(_,i)=>strength(
    p[i*3]*1000,p[i*3+1]*1000,p[i*3+2]*1000,i));
  const cells=new Map(),valence=new Uint16Array(n),ring=new Float64Array(p.length);
  const out=new Skin(),I=out.index;
  out.p=p.slice();out.uv=uv.slice();
  for(let i=0;i<index.length;i+=3)for(let j=0;j<3;j++){
    const a=index[i+j],b=index[i+(j+1)%3],c=index[i+(j+2)%3];
    if(w[a]>0){
      valence[a]++;
      for(let t=0;t<3;t++)ring[3*a+t]+=p[3*b+t];
    }
    if(!w[a]&&!w[b])continue;
    const k=Math.min(a,b)*n+Math.max(a,b);
    const d=cells.get(k);
    if(d===undefined){cells.set(k,c);continue}
    const f=(w[a]+w[b])/16;
    const pos=out.p.length/3;
    for(let t=0;t<3;t++)out.p.push((.5-f)*(p[3*a+t]+p[3*b+t])+f*(p[3*c+t]+p[3*d+t]));
    for(let t=0;t<2;t++)out.uv.push((.5-f)*(uv[2*a+t]+uv[2*b+t])+f*(uv[2*c+t]+uv[2*d+t]));
    cells.set(k,pos);
  }
  for(let i=0;i<n;i++){
    if(!w[i])continue;
    const v=valence[i],beta=(.625-(.375+.25*Math.cos(2*Math.PI/v))**2)*w[i];
    for(let t=0;t<3;t++)out.p[3*i+t]=(1-beta)*p[3*i+t]+beta*ring[3*i+t]/v;
  }
  const half=(a,b)=>cells.get(Math.min(a,b)*n+Math.max(a,b))??-1;
  for(let i=0;i<index.length;i+=3){
    let a=index[i],b=index[i+1],c=index[i+2];
    let x=half(a,b),y=half(b,c),z=half(c,a);
    if(Math.max(x,y,z)<0){I.push(a,b,c);continue}
    if(Math.min(x,y,z)>=0){
      I.push(a,x,z,x,b,y,z,y,c,x,y,z);
      continue;
    }
    // Rotate so the first split immediately follows an unsplit edge.
    if(y>=0&&x<0){[a,b,c]=[b,c,a];[x,y,z]=[y,z,x]}
    else if(z>=0&&y<0){[a,b,c]=[c,a,b];[x,y,z]=[z,x,y]}
    if(y<0)I.push(a,x,c,x,b,c);
    else I.push(x,b,y,a,x,c,c,x,y);
  }
  return out;
}
