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
export function cane(g,m,path,radii,name,kind=0,n=11,per=4,seed=0,profile=null){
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
    const q=i/per,k=min(path.length-2,floor(q)),r=profile?profile(p.y):mix(radii[k],radii[k+1],q-k);
    const v=kind===5?kind+q/16:kind+t*.82;
    const cue=kind===5?exp(-((min(1.,abs(q-Math.round(q)))*8)**2)):0;
    rings.push(repeat(n,(_,j)=>{
      const a=j*tau;
      const groove=kind===2?pow(max(0,cos(a)),19)*.567:0;
      const l=r*(1.+.193*cue-groove+.029*sin(3*a+seed+t*2.81)+.016*cos(5*a+seed*.53));
      const b=p.clone().addScaledVector(across,l*cos(a)).addScaledVector(axis,l*sin(a));
      return s.add(b.x,b.y,b.z,seed+(kind===5?.04*cos(3*a):0),v);
    }));
  }
  rings.unshift(Array(n).fill(s.add(...path[0].toArray(),seed,kind)));
  rings.push(Array(n).fill(s.add(...path.at(-1).toArray(),seed,kind+(kind===5?(path.length-1)/16:.82))));
  join(s,rings);
  const o=mesh(g,m,soften(s.geometry()));o.name=name;
  return o;
}
// Margins extend behind the insertion of the petiole. The leading and
// trailing poles are single paired vertices, so both sides close at the tip.
export function cordate(g,m,idx,centre,yaw,tilt,roll,L,B,seed){
  const {forward,across,normal}=basis(yaw,tilt,roll);
  const {pair,face,edge,finish}=lamina(seed,idx/32);
  const n=18,phi=seed*tau;
  const stations=[0,.008,.021,.036,.053,.078,.105,.146,.183,.221,.267,.303,.35,.395,
    .436,.48,.525,.57,.617,.664,.706,.753,.796,.847,.899,.937,.966,.985,.995,1];
  const sway=t=>.056*sin(4.11*t+phi)*t+.034*seed*t*t;
  const camber=t=>.0194*sin(t*5.22)-.143*t*t+.062*seed*t*t;
  let prior;
  for(const t of stations){
    const w=pow(max(0.,sin(PI*pow(t,.618))),.858)*(1.+.159*sin(t*6.17));
    const hollow=(.218+.108*seed)*(1.-exp(-34.*t))*exp(-t*7.384);
    function vertex(u){
      const q=abs(u),d=u*w;
      const margin=1.+.086*sin(t*3.29+phi)*u+.035*sin(t*22.37+phi)*q*q;
      const crease=exp(-.23*(d*B)**2);
      const along=(t-.036-q*q*hollow)*L*(1.-.031*t*t);
      const side=B*d*margin+L*(sway(t)-sway(.036)+.086*t*t*sin(phi+2.316*t));
      const ripple=.021*sin(11.147*t+phi+2.*u)*q*q;
      const bend=-.069*t*u+.119*sin(t*6.39+phi)*t*q+.031*cos(t*19+phi)*u
        +.171*sin(t*8.46+phi)*u*t+.042*cos(phi+u+7.33*t)*q;
      const rollUp=(.196+.093*sin(phi)-.139*t)*q*q+ripple+bend-.079*crease;
      const lift=L*(camber(t)-camber(.036)+.163*t**3*cos(phi+.821))+B*(w*rollUp+.079*.463308);
      const p=centre.clone().addScaledVector(forward,along).addScaledVector(across,side).addScaledVector(normal,lift);
      const thickness=.222+.191*(1.-t)+.752*crease*(1.-t)+.643*exp(-q*q*6.-t*t*44.);
      return pair(p,normal,thickness,d,t);
    }
    const row=t===0||t===1?Array(n+1).fill(vertex(0)):
      repeat(n+1,i=>vertex(Math.sin((i/n-.5)*PI)*.783+.217*(i/n-.5)*2));
    if(prior){
      for(let i=0;i<n;i++)face(prior[i],row[i],row[i+1],prior[i+1]);
      edge(prior[0],row[0]);edge(row[n],prior[n]);
    }
    prior=row;
  }
  return finish(g,m,'Blade '+idx);
}
