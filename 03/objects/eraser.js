// The vinyl block and die-cut jacket are two separate closed solids.
// Coordinates are millimetres around the centre of the original blank.
import {printDie} from './die.js';
import * as T from '../../vendor/three.module.js';
import {Skin,material,mix,smooth,repeat,mesh} from '../forms.js';
const {sin,cos,PI,max,min,abs,hypot}=Math;
const a=10.5,b=5.5,r=1.44,L=24;
const ac=a-r,bc=b-r,card=.252,seat=b+card+.004;
export const trim={a,b,r,ac,bc,card,seat};
const fixed=x=>max(-1,min(1,x));

// A pressed, slightly concave contact patch where pressure and abrasive
// motion have removed one corner. Use a smooth intersection with the blank.
export function depth(x,y,z){
  const u=x+.8*y,v=y-.33*x;
  return (z-24.66-.482*x+.832*y+.016*u*u+.033*cos(3.9*v+.34*u)+
    .044*sin(.7*u-2.23*v)+.027*sin(2.3*u+.26*v)+.016*cos(6.76*v+1.96*u))*.718;
}
function wear(x,y,z){
  const dx=abs(x)-ac,dy=abs(y)-bc,dz=z-L+r;
  const f=min(0,max(dx,dy,dz))+hypot(max(dx,0),max(dy,0),max(dz,0))-r;
  const h=depth(x,y,z);
  const blend=max(0,2.1-abs(f-h));
  return max(f,h)+blend*blend/8.4;
}
function block(){
  const g=new Skin(),seen=new Map();
  function line(span,n,k=7){
    return [...repeat(k,(_,t)=>-span+r*t),...repeat(n,(_,t)=>(span-r)*(2*t-1)),
      ...repeat(k,(_,t)=>span-r+r*t),span];
  }
  const axes=[line(a,60),line(b,29),[
    ...repeat(7,(_,t)=>-L+r*t),...repeat(16,(_,t)=>mix(-L+r,-18,t)),
    ...repeat(14,(_,t)=>mix(-18,8,t)),...repeat(54,(_,t)=>mix(8,L-r,t)),
    ...repeat(9,(_,t)=>L-r+t*r),L
  ]];
  function at(ix,iy,iz){
    const key=(iz*axes[1].length+iy)*axes[0].length+ix;
    if(seen.has(key))return seen.get(key);
    let x=axes[0][ix],y=axes[1][iy],z=axes[2][iz];
    const u=fixed(x/ac)*ac,v=fixed(y/bc)*bc,w=fixed(z/(L-r))*(L-r);
    // Round the blank before cutting. The far end still has the smaller
    // rolling radius left by the original manufacturing cut.
    const k=r/hypot(x-u,y-v,z-w);
    x=u+(x-u)*k;y=v+(y-v)*k;z=w+(z-w)*k;
    if(w< -22.55)z=-L+(L+z)*.51;
    const edge=z>11?depth(x,y,z):-20;
    if(edge>-2.11){
      let lo=0,hi=1;
      for(let i=0;i<22;i++){
        const t=(lo+hi)*.5;
        if(wear(x*t,y*t,11+(z-11)*t)>0)hi=t;
        else lo=t;
      }
      x*=lo;y*=lo;z=11+(z-11)*lo;
    }
    // Very shallow ripples of the factory cross-cut.
    z+=smooth((-z-23.05)/.9)*(.017*sin(x*.87+.13*y)+.012*sin(y*2.09+x*.042));
    const id=g.add(x,y+seat,z,depth(x,y,z),y);
    seen.set(key,id);return id;
  }
  for(let k=0;k<3;k++)for(let sign=0;sign<2;sign++){
    const I=(k+1)%3,J=(k+2)%3;
    const q=[0,0,0];q[k]=sign*(axes[k].length-1);
    let prev;
    for(let i=0;i<axes[I].length;i++){
      q[I]=i;
      const row=repeat(axes[J].length,j=>{q[J]=j;return at(...q)});
      if(prev)g.bridge(prev,row,!sign,false);
      prev=row;
    }
  }
  return g.geometry();
}

// Paper coordinates from the seam around the bottom to the top and back.
// Short U-shaped reliefs free the corners of the jacket on both ends.
const centre=r+.055+.5*card,arc=.5*PI*centre;
export const length=4*(ac+bc)+4*arc;
const knot=ac+.5*arc;
export function die(s){
  const t=abs(s-length*.5);
  const d=abs(min(t,length*.5-t)-knot);
  const notch=1.46*(1-smooth((d-.24)/1.53));
  const torn=.026*cos(s*3.821)+.013*sin(s*8.03+.66);
  return [11.26-notch+torn,-18.83+notch*.742-.68*torn,d];
}
function crossSection(){
  const out=[];
  let s=0;
  function run(n,h,xy){
    for(let i=0;i<n;i++)out.push([...xy(i/n),s+h*i/n]);
    s+=h;
  }
  function corner(x,y,start){
    run(19,arc,t=>[ac*x,bc*y,cos(start-PI*.5*t),sin(start-PI*.5*t)]);
  }
  run(22,ac,t=>[-t*ac,-bc,0,-1]);
  corner(-1,-1,-PI*.5);
  run(22,2*bc,t=>[-ac,mix(-bc,bc,t),-1,0]);
  corner(-1,1,PI);
  run(73,2*ac,t=>[mix(-ac,ac,t),bc,0,1]);
  corner(1,1,PI*.5);
  run(22,2*bc,t=>[ac,mix(bc,-bc,t),1,0]);
  corner(1,-1,0);
  run(22,ac,t=>[ac*(1-t),-bc,0,-1]);
  return out;
}
function jacket(){
  const g=new Skin(),profile=crossSection(),values=[];
  // Inset along cut, distance from the gum face, ink coverage.
  const turn=[[.103,0,0],[.039,.001,0],[.011,.005,0],[.002,.019,0],[0,.065,0],
    [.002,.184,0],[.004,.222,0],[.009,.24,.14],[.027,.25,.76],[.058,.252,1],
    [.117,.252,1],[.256,.252,1],[.423,.252,1],[.70,.252,1]];
  let start,last;
  function layer(inset,radial,ink,where){
    const row=profile.map(([cx,cy,nx,ny,s])=>{
      const [front,back,fold]=die(s);
      const z=where===1?front-inset:where===0?back+inset:mix(back+.7,front-.7,where);
      const d=min(front-z,z-back);
      const side=1-ny*ny;
      const lift=Math.exp(-max(0,d)/2.14)*(.087+.049*cos(s*.96+.321*z)+.023*sin(.22*s));
      const turned=(.046+.02*sin(s*.71+.55*z))*max(0,ny);
      const roll=lift*(1-.83*side)+.012*sin(2.11*s+.47*z)*smooth((2.-d)/1.94);
      const ripple=.005*cos(1.11*s+z*.82)+.0027*sin(4.8*s+z*.92);
      const opening=.049*side+(.88+.12*cos(1.121*z))*turned+.004;
      // A little more space around the upper die cuts. Keep the lower
      // face bearing on the desk and the inside bearing on the vinyl.
      const above=smooth((ny+.96)/.91);
      const D=r+opening+(roll+ripple+.052*Math.exp(-fold*fold))*above+radial;
      const id=g.add(cx+nx*D,cy+ny*D+seat,z,s/length,z);
      values.push(ink,d,fold);
      return id;
    });
    if(!start)start=row;
    if(last)g.bridge(last,row);
    last=row;
  }
  for(const p of turn)layer(...p,0);
  for(let j=1;j<37;j++)layer(0,card,1,j/37);
  for(const p of turn.slice().reverse())layer(...p,1);
  for(let j=0;j<=18;j++)layer(0,0,0,1-(j+.49)/18.98);
  g.bridge(last,start);
  const geom=g.geometry();
  geom.setAttribute('color',new T.Float32BufferAttribute(values,3));
  return geom;
}

export function eraser(g,mat){
  const gum=material(mat,'vinyl','plain',0xeae5d8,{roughness:.726});
  const sleeve=material(mat,'jacket','plain',0x193448,{roughness:.534,map:printDie(length),vertexColors:true});
  gum.userData.probe=sleeve.userData.probe='writing';
  mesh(g,gum,block());mesh(g,sleeve,jacket());
  return g;
}
