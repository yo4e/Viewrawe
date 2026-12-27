// Geometry of a single jersey course, measured in millimetres. The extrema
// at t=0 and 1 are shared between neighbouring wales. Opposite ends match
// in position, tangent, frame, ply phase and radius.
import * as T from '../../vendor/three.module.js';
import {tau,mix} from '../forms.js';
const {sin,cos,sqrt,min,max,abs,PI,hypot,floor,ceil}=Math;
export const knit={w:7.3,c:6.16,h:9.4,depth:2.46,a:5.25,r:1.52};
const {w,c,h,depth,a,r}=knit;

// Cubic half-loop with a raised front leg. The previous and following
// courses thread through the eye of this one at different depths.
export function loop(t){
  const sign=t<=.5?1:-1,u=sign>0?t*2:2-2*t;
  const Y=PI*u;
  const p=(.5*u+a*u*(u-1)*(u-.5))*w;
  return new T.Vector3(sign>0?p:w-p,-.5*h*cos(Y),-.5*depth*cos(Y*2));
}
export function axes(t){
  const sign=t<=.5?1:-1,u=sign>0?t*2:2-2*t;
  const T0=new T.Vector3(w*(.5+a*(3*u*(u-1)+.5)),sign*.5*h*PI*sin(PI*u),
    sign*PI*depth*sin(tau*u)).normalize();
  const S=new T.Vector3(-T0.y,T0.x,0).normalize();
  const B=T0.clone().cross(S);
  return {p:loop(t),T:T0,S,B};
}

const lengthSteps=256;
let lengths,volume;
export function spanAt(t){
  if(!lengths){
    let last=loop(0);
    lengths=[0];
    for(let i=1;i<=lengthSteps;i++){
      const p=loop(i/lengthSteps);
      lengths[i]=lengths[i-1]+p.distanceTo(last);last=p;
    }
  }
  const x=t*lengthSteps,k=min(lengthSteps-1,floor(x));
  return mix(lengths[k],lengths[k+1],x-k);
}

// Along radius U, the perpendicular bisector between two centreline
// samples p and q lies at |q-p|² / (2 dot(q-p,U)). Squeeze only in the
// direction of an adjacent strand. No rigid circular tubes passing through
// each other, and no change in thickness from one LOD to the next.
const steps=96,rays=24;
function envelope(){
  const template=Array.from({length:steps},(_,i)=>loop(i/steps));
  const out=new Float32Array(steps*rays);
  for(let i=0;i<steps;i++){
    const {p,S,B}=axes(i/steps);
    const near=[];
    for(let v=-1;v<=1;v++)for(let u=-1;u<=1;u++){
      for(let j=0;j<steps;j++){
        const q=template[j],x=q.x+u*w-p.x,y=q.y+v*c-p.y,z=q.z-p.z;
        const d=x*x+y*y+z*z;
        if(d>4.1*r*r||d<1e-9)continue;
        const d1=S.x*x+S.y*y,d2=B.x*x+B.y*y+B.z*z;
        near.push([d*.5,d1,d2]);
      }
    }
    for(let j=0;j<rays;j++){
      const u=cos(j*tau/rays),v=sin(j*tau/rays);
      let q=r;
      for(const [d,x,y] of near){
        const b=x*u+y*v;
        if(b>.0)q=min(q,d/b);
      }
      out[rays*i+j]=q;
    }
  }
  return out;
}
export function profile(t,theta){
  if(!volume)volume=envelope();
  const y=t*steps,x=(theta/tau+1)*rays;
  const i=floor(y),j=floor(x),get=(i,j)=>volume[(i%steps)*rays+(j%rays)];
  return mix(mix(get(i,j),get(i,j+1),x-j),mix(get(i+1,j),get(i+1,j+1),x-j),y-i);
}

export function strand(t,theta){
  const {p,T:along,S,B}=axes(t);
  const dir=S.clone().multiplyScalar(cos(theta)).addScaledVector(B,sin(theta));
  const s=spanAt(t),phase=3*theta-9*tau*s/spanAt(1);
  const radius=profile(t,theta)*(.996-.046*(.5-.5*cos(phase))**3);
  const position=p.addScaledVector(dir,radius);
  return {position,dir,along,s,radius,theta};
}

const models=new Map();
export function loopMesh(n=48,arc=9){
  const id=1024*n+arc;
  if(models.has(id))return models.get(id);
  const P=[],N=[],UV=[],I=[],F=[];
  const smax=spanAt(1);
  for(let i=0;i<=n;i++){
    const f=i/n;
    for(let j=0;j<arc;j++){
      const theta=tau*j/arc;
      const {position,dir,along,s,radius}=strand(f,theta);
      // The chords of two polygonal loops can cross even if their smooth
      // envelopes are disjoint. Allow for the chord error at each level.
      // Keep the terminal rings identical across resolutions.
      const epsilon=.012+min(1.,min(f,1.-f)*24.)*36/(n*n);
      position.addScaledVector(dir,-radius*epsilon);
      P.push(...position.toArray());
      N.push(...dir.toArray());
      F.push(...along.toArray());
      UV.push(s/smax,cos(theta),sin(theta));
      if(i<n){
        const x=i*arc+j,y=i*arc+(j+1)%arc;
        I.push(x,y,x+arc,y,y+arc,x+arc);
      }
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,array] of [['position',P],['normal',N],['along',F],['wind',UV]])
    g.setAttribute(name,new T.Float32BufferAttribute(array,3));
  g.setIndex(I);models.set(id,g);
  return g;
}
