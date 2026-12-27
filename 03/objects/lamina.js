// A closed lamina. Pair front/back vertices even on the rim so the
// lighting pass can associate the two hemispheres after static batching.
import * as T from '../../vendor/three.module.js';
import {plan,spoke} from './rays.js';
import {Skin,material,mesh,repeat,tau,mix} from '../forms.js';
import {soften,join} from '../mill.js';
const {sin,cos,abs,pow,exp,max,min,floor,PI}=Math;
export const V=(...a)=>new T.Vector3(...a);
export function leafMaterial(mat,species,hex){
  const m=material(mat,species,'plain',hex,{roughness:.394,vertexColors:true});
  m.userData.lamina=true;
  return m;
}
export function lamina(seed,tint){
  const s=new Skin(),colour=[];
  function pair(p,N,w,u,v){
    const a=p.clone().addScaledVector(N,w*.39),b=p.clone().addScaledVector(N,-w*.61);
    const i=s.add(a.x,a.y,a.z,u,v);
    s.add(b.x,b.y,b.z,u,v);
    colour.push(seed,tint,1,seed,tint,0);
    return i;
  }
  function face(a,b,c,d=c){
    s.quad(a,b,c,d);
    s.quad(a+1,d+1,c+1,b+1);
  }
  function edge(a,b){s.quad(a,a+1,b+1,b)}
  function finish(g,m,label){
    const geo=soften(s.geometry());
    geo.setAttribute('color',new T.Float32BufferAttribute(colour,3));
    const o=mesh(g,m,geo);o.name=label;
    return o;
  }
  return {pair,face,edge,finish};
}
// Local forward slopes down with gravity. Twist around forward to face
// either the aperture or a free gap in the canopy.
export function basis(yaw,tilt,roll=0){
  const forward=V(cos(yaw)*cos(tilt),-sin(tilt),sin(yaw)*cos(tilt));
  const across=V(sin(yaw),0,-cos(yaw)).applyAxisAngle(forward,roll);
  const normal=V().crossVectors(forward,across);
  return {forward,across,normal};
}

export function coin(g,m,idx,centre,yaw,tilt,roll,r,seed){
  const {forward,across,normal}=basis(yaw,tilt,roll);
  const {pair,face,edge,finish}=lamina(seed,idx/17);
  const fan=plan(seed),n=fan.length*8,angles=repeat(n,i=>i/8);
  const phi=seed*tau;
  const centreID=pair(centre.clone().addScaledVector(normal,-.402),normal,1.926,0,0);
  let prior=Array(n).fill(centreID);
  for(const t of [.041,.088,.162,.26,.359,.457,.57,.689,.801,.891,.95,.985,1]){
    const row=angles.map(k=>{
      const j=floor(k),along=k-j;
      const a=mix(spoke(fan,j,t),spoke(fan,j+1,t),along);
      const alpha=a+phi;
      const x=cos(alpha),z=sin(alpha);
      const offset=.093*x+.049*sin(a*3+phi)-.026*cos(a*5-phi)+.019*sin(a*7+phi);
      const dist=r*t*(1.+offset+.007*sin(19*a-phi));
      const env=pow(t,1.48);
      const bulge=.052*cos(a*2+.61)+.024*sin(a*5+phi)+.056*sin(a+phi);
      const bend=.065*sin(PI*t)-.106*t*t+env*bulge+.112*max(-x,0)**3*env;
      const channel=pow(.5+.5*cos(along*tau),3.4);
      const shape=dist*(1.+.032*sin(3.*a+t*4.71+phi)*env);
      const u=shape*x,v=shape*z;
      const groove=channel*(1.-t)*.411;
      const lift=r*(bend+.017*env*sin(9*a+t*5.11+phi)+.009*t*sin(a*4+phi))-.381*exp(-t*t*62)-groove*.536;
      const p=centre.clone().addScaledVector(forward,u).addScaledVector(across,v).addScaledVector(normal,lift);
      return pair(p,normal,.323+.083*(1.-t)+.377*channel*(1.-t)+1.081*exp(-t*t*78),cos(a)*t,sin(a)*t);
    });
    for(let j=0;j<n;j++){
      const k=(j+1)%n;
      face(prior[j],row[j],row[k],prior[k]);
      if(t===1)edge(row[j],row[k]);
    }
    prior=row;
  }
  return finish(g,m,'Peltate '+idx);
}

// Transport a rib across each station without spinning it when the
// tangent happens to be vertical. Control point spacings need not match.
export function cane(g,m,path,radii,name,kind=0,n=11,per=4,seed=0){
  const s=new Skin();
  const curve=new T.CatmullRomCurve3(path);
  const count=(path.length-1)*per;
  let across;
  const rings=[];
  for(let i=0;i<=count;i++){
    const t=i/count,p=curve.getPoint(t),dir=curve.getTangent(t);
    if(!across)across=V().crossVectors(dir,abs(dir.y)>.89?V(1,0,0):V(0,1,0)).normalize();
    else across.addScaledVector(dir,-dir.dot(across)).normalize();
    const axis=V().crossVectors(across,dir);
    const q=i/per,k=min(path.length-2,floor(q)),r=mix(radii[k],radii[k+1],q-k);
    const v=kind+t*.82;
    rings.push(repeat(n,(_,j)=>{
      const a=j*tau;
      const groove=kind===2?pow(max(0,cos(a)),19)*.567:0;
      const l=r*(1.-groove+.029*sin(3*a+seed+t*2.81)+.016*cos(5*a+seed*.53));
      const b=p.clone().addScaledVector(across,l*cos(a)).addScaledVector(axis,l*sin(a));
      return s.add(b.x,b.y,b.z,seed,v);
    }));
  }
  rings.unshift(Array(n).fill(s.add(...path[0].toArray(),seed,kind)));
  rings.push(Array(n).fill(s.add(...path.at(-1).toArray(),seed,kind+.82)));
  join(s,rings);
  const o=mesh(g,m,soften(s.geometry()));o.name=name;
  return o;
}
