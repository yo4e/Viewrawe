import * as T from '../../vendor/three.module.js';
import {Skin,mesh,tau,repeat,smooth} from '../forms.js';
import {join,soften} from '../mill.js';
import {annulus} from './pivot.js';
import {hinge} from './eyejoint.js';
import {filament,point} from './filament.js';

function ear(g,m,at,d,sign){
  const s=new Skin(),n=32;
  const frame=t=>at.clone().addScaledVector(d,t);
  const centre=new T.CatmullRomCurve3([
    frame(0),frame(4.49),point(-27*sign,2.07,3.73+sign*12.912),
    point(-34*sign,2.004,4.58+sign*13.99),point(-43*sign,1.828,5.84+sign*15.6),
    point(-52*sign,1.752,6+sign*18.9),point(-60*sign,1.752,6.35+sign*23.76),
    point(-65*sign,1.752,6.92+sign*28.05)
  ]);
  const rings=[];
  function add(p,axis,f,w,h){
    const A=axis.clone().cross(point(0,1,0)).normalize();
    const B=A.clone().cross(axis);
    if(!w){rings.push(Array(n).fill(s.add(p.x,p.y,p.z,f,0)));return}
    rings.push(repeat(n,(_,u)=>{
      const v=Math.cos(u*tau);
      const a=p.clone().addScaledVector(A,w*v).addScaledVector(B,h*Math.sin(u*tau));
      return s.add(a.x,a.y,a.z,f,v);
    }));
  }
  // The round brass core seats in the straight drilled part of the tip.
  for(const [t,r] of [[3.907,0],[3.907,.802],[3.838,.862],[.114,.862],[.037,.883],[0,.937],
    [0,1.096],[.055,1.17],[.158,1.237],[.314,1.27]]){
    add(frame(t),d,.001*t,r,r);
  }
  for(let j=0;j<=72;j++){
    const f=.018+.928*j/72;
    const p=centre.getPoint(f);
    const dist=smooth((f-.369)/.382);
    const w=1.276+.106*smooth(f/.162)+1.355*dist;
    const h=1.272+.046*smooth(f/.162)+.428*dist;
    if(f>=.729)p.y=1.752;
    const a=centre.getTangent(f);
    if(f>=.729){a.y=0;a.normalize()}
    add(p,a,f,w,h);
  }
  for(let j=1;j<=13;j++){
    const t=j/13*Math.PI*.5;
    const f=.946+.054*Math.sin(t),q=j===13?0:Math.cos(t);
    add(centre.getPoint(f),centre.getTangent(f),f,2.737*q,1.746*q);
  }
  join(s,rings);
  const o=mesh(g,m,soften(s.geometry()));
  o.userData.tip={at,d};
}
export function temple(g,sign,set,acetate){
  const s=sign,b=hinge(g,s,set);
  const start=point(2*s,2.27,.14+s*8.5);
  const beyond=point(-17*s,2.16,2.58+s*11.5);
  const d=beyond.clone().sub(start).normalize();
  const at=t=>start.clone().addScaledVector(d,t);
  const path=new T.CatmullRomCurve3([
    b,b.clone().add(point(0,-.569,0)),point(61.472*s,4.568,-6.169),
    point(59.203*s,3.786,-5.649),point(53.14*s,3.17,-4.97),
    point(37*s,2.72,-3.26+2.9*s),point(20*s,2.41,-1.63+6.1*s),start,
    at(7.2),at(14),at(17.8),at(19.51)
  ]);
  filament(g,set.brass,'Temple core',path,point(0,-1,0),d,t=>{
    const a=.648+.164*smooth((t-.176)/.206)-.07*smooth((t-.966)/.034);
    return [a,a];
  },112,24);
  const o=annulus(g,set.clean,'Ferrule',[
    [.918,0],[1.011,0],[1.138,.047],[1.172,.118],[1.184,.227],[1.184,.32],
    [1.153,.36],[1.153,.414],[1.19,.469],[1.194,.876],[1.219,.921],
    [1.23,1.036],[1.206,1.097],[1.16,1.13],[.896,1.13],[.865,1.05],[.865,.063]
  ],32);
  o.position.copy(at(14.847)).multiplyScalar(.001);
  o.quaternion.setFromUnitVectors(point(0,1,0),d);
  ear(g,acetate,at(15.983),d,s);
}
