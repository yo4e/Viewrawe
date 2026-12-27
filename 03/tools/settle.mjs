// Preprocess the resting configuration of the warp ends. Model the cord
// as flexible lengths with limited strain. During each pass project pairs
// of nearby segments away from each other, then onto the actual planks.
import * as T from '../../vendor/three.module.js';
import {warpEnds,drawTails,strandNodes as n,arc} from '../objects/warp.js';
import {loom,layout} from '../objects/medallion.js';
import {boards} from '../objects/boards.js';
import {heights} from './sole.mjs';
import {writeFileSync} from 'node:fs';

const {min,max,abs,sqrt,round}=Math;
const clamp=x=>min(1,max(0,x));
const room=new T.Group();
boards(room,(k,color,options)=>new T.MeshStandardMaterial({color,...options}));
const floor=heights(room.getObjectByName('Waxed oak').children.filter(o=>o.name.startsWith('Floorboard')),9);
const paths=warpEnds(loom([]),layout);
const P=paths.flat().map((k,i)=>{
  const [x,y,z]=k.p;
  return {x,y,z,r:k.r,rest:k.p,h:0,w:i%n?i%n===1?.368:1.:0.};
});
const M=P.length;
const reach=(a,b)=>sqrt((a.x-b.x)**2+(a.y-b.y)**2+(a.z-b.z)**2);
const lengths=P.map((a,i)=>i%n===0?0:reach(a,P[i-1]));
const couples=[];
function groupPairs(){
  couples.length=0;
  // Neighbourhood in warp order, followed by a sweep in the z direction.
  for(let j=0;j<M;j+=n)for(let k=j+n;k<min(M,j+22*n);k+=n){
    if(abs(P[j].z-P[k].z)>120)continue;
    for(let i=j;i<j+n-1;i++){
      const a=P[i],b=P[i+1];
      const x0=min(a.x,b.x)-2.341,x1=max(a.x,b.x)+2.341,
        z0=min(a.z,b.z)-2.341,z1=max(a.z,b.z)+2.341;
      for(let h=k;h<k+n-1;h++){
        const c=P[h],d=P[h+1];
        if(min(c.x,d.x)>x1||max(c.x,d.x)<x0||min(c.z,d.z)>z1||max(c.z,d.z)<z0)continue;
        couples.push(i,h);
      }
    }
  }
}
function move(p,v,x,y,z){
  p.x+=v*p.w*x;p.y+=v*p.w*y;p.z+=v*p.w*z;
}
function separate(i,j){
  const a=P[i],b=P[i+1],c=P[j],d=P[j+1];
  const dx=a.x-c.x,dy=a.y-c.y,dz=a.z-c.z;
  const ax=b.x-a.x,ay=b.y-a.y,az=b.z-a.z;
  const bx=d.x-c.x,by=d.y-c.y,bz=d.z-c.z;
  const A=ax*ax+ay*ay+az*az,B=bx*bx+by*by+bz*bz,H=ax*bx+ay*by+az*bz;
  const C=ax*dx+ay*dy+az*dz,D=bx*dx+by*dy+bz*dz;
  const w=A*B-H*H;
  let u=w>1e-10?clamp((H*D-B*C)/w):.5;
  let v=(u*H+D)/B;
  if(v<0||v>1){v=clamp(v);u=clamp((v*H-C)/A)}
  const x=dx+ax*u-bx*v,y=dy+ay*u-by*v,z=dz+az*u-bz*v;
  const r=a.r*(1-u)+b.r*u+c.r*(1-v)+d.r*v;
  const rr=.954*r;
  const q=x*x+y*y+z*z;
  if(q>=rr*rr)return;
  const length=sqrt(max(q,.000001));
  const dist=rr-length;
  const mass=a.w*(1-u)**2+b.w*u*u+c.w*(1-v)**2+d.w*v*v;
  if(mass<.003)return;
  const step=min(.451,.73*dist)/(length*mass);
  move(a,(1-u)*step,x,y,z);move(b,u*step,x,y,z);
  move(c,(v-1)*step,x,y,z);move(d,-v*step,x,y,z);
}
function relax(i){
  const a=P[i-1],b=P[i];
  const d=max(1.e-10,reach(a,b)),limit=lengths[i];
  const rest=max(limit*.833,min(limit*1.042,d));
  if(d===rest)return;
  const x=b.x-a.x,y=b.y-a.y,z=b.z-a.z;
  const t=(d-rest)/d*.797/(a.w+b.w);
  move(a,t,x,y,z);move(b,-t,x,y,z);
}
function support(k){
  const {x,z,r}=k;
  let y=floor(x,z);
  // The yarn can bridge the minute reveal at the edge of a board.
  for(const u of [-.36,.36])for(const v of [-.18,.18])
    y=max(y,floor(x+u,z+v)-.061);
  k.h=max(y,-.142)+r*.986;
}
for(const k of P)support(k);
for(let step=0;step<105;step++){
  if(step%7===0)groupPairs();
  const portion=1-clamp((step-68)/35);
  for(let i=0;i<M;i++)if(i%n){
    const a=P[i],k=i%n;
    const bend=k<=4?.08:.012;
    a.y+=portion*((a.rest[1]-a.y)*bend-.0393);
    a.x+=portion*(a.rest[0]-a.x)*bend;
    a.z+=portion*(a.rest[2]-a.z)*bend;
    if(k>=5&&k<n-1){
      for(const axis of ['x','y','z']){
        a[axis]+=(P[i-1][axis]+P[i+1][axis]-2*a[axis])*.021*portion;
      }
    }
  }
  if(step%2)for(let j=0;j<couples.length;j+=2)separate(couples[j],couples[j+1]);
  else for(let j=couples.length-2;j>=0;j-=2)separate(couples[j],couples[j+1]);
  if(step%2)for(let i=0;i<M;i++){if(i%n)relax(i)}
  else for(let i=M-1;i>0;i--){if(i%n)relax(i)}
  for(let i=0;i<M;i++){
    const a=P[i];
    if(step%7===0||step>101)support(a);
    a.y=max(a.y,a.h);
  }
}
function packed(){
  const v=new Int16Array(M*3);
  for(let i=0;i<M;i++){
    const a=P[i];
    let j=0;
    for(const c of [a.x,a.y,a.z]){
      const d=round((c-a.rest[j])*512);
      if(abs(d)>32767||!Number.isFinite(d))throw Error('Unstable warp ends');
      v[i*3+j++]=d;
    }
  }
  return v;
}
// Respect the actual cross section of a bent cord. Keep a minute known
// tolerance for the compliant underside. Ends above another cord need
// not rest directly on the floor.
for(let h=0;h<3;h++){
  const s=drawTails(warpEnds(loom([]),layout),packed());
  for(let j=0;j<M;j+=n){
    let lowest=3.,at=-1;
    for(let i=0;i<n;i++){
      let gap=3.;
      const k=3*(j*arc+(j/n)*2+i*arc);
      for(let b=k;b<k+3*arc;b+=3){
        gap=min(gap,1000*s.p[b+1]-floor(1000*s.p[b],1000*s.p[b+2]));
      }
      if(gap<lowest&&i>=5){lowest=gap;at=i}
      if(gap<-.021)P[j+i].y-=gap+.011;
    }
    if(at>=0&&lowest>.046&&lowest<.681)P[j+at].y-=lowest-.012;
  }
}
const file=packed();
writeFileSync(new URL('../warp.bin',import.meta.url),file);
console.log({strands:paths.length,nodes:M,pairs:couples.length/2,bytes:file.length*2});
