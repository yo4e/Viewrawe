import * as T from '../../vendor/three.module.js';
import {Skin,mesh,tau,repeat,smooth} from '../forms.js';
import {join,soften} from '../mill.js';
import {annulus} from './pivot.js';
import {hinge} from './eyejoint.js';
import {filament,point} from './filament.js';

function ear(g,m,at,d,sign,bend){
  const s=new Skin(),n=32;
  const frame=t=>at.clone().addScaledVector(d,t);
  const centre=new T.CatmullRomCurve3([
    frame(0),frame(4.49),...(bend??[point(-27*sign,2.07,3.73+sign*12.912),
    point(-34*sign,2.004,4.58+sign*13.99),point(-43*sign,1.828,5.84+sign*15.6),
    point(-52*sign,1.752,6+sign*18.9),point(-60*sign,1.752,6.35+sign*23.76),
    point(-65*sign,1.752,6.92+sign*28.05)])
  ]);
  // Ease the inner bow onto the book with a horizontal tangent. A
  // Catmull-Rom segment by itself can overshoot its two flat knots.
  function rest(f){
    const v=centre.getPoint(f),a=centre.getTangent(f);
    if(!bend){
      if(f>=.729){v.y=1.752;a.y=0;a.normalize()}
    }else if(f>.423){
      const width=.241,r=(f-.423)/width,w=1-smooth(r);
      const speed=centre.getPoint(f+.00001).distanceTo(centre.getPoint(f-.00001))/.00002;
      const h=v.y-1.752;
      a.y=a.y*w-h*6*r*Math.max(0,1-r)/(width*speed);
      a.normalize();v.y=1.752+h*w;
    }
    return [v,a];
  }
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
    const [p,a]=rest(f);
    const dist=bend?smooth((f-.344)/.32):smooth((f-.369)/.382);
    const w=1.276+.106*smooth(f/.162)+1.355*dist;
    const h=1.272+.046*smooth(f/.162)+.428*dist;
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
  return o;
}
// Rotating a temple about the through-pin changes x and y, never z.
// Both hooks must fall toward the *same* lower edge of the lenses.
// The first arm closes nearer the lenses. The second rests below it,
// and both return to the book on the broad part of the acetate.
function folded(g,s,set){
  const inner=s>0;
  const angle=-s*(Math.PI*.5-(inner?.081:.194));
  const {b,d,axis,tongue}=hinge(g,s,set,angle);
  const stations=inner?[
    [56,7.65,-6.40],[45,6.86,-6.78],[25,6.38,-7.46],
    [2,6.14,-8.40],[-17,5.99,-9.10]
  ]:[
    [56,6.92,-7.18],[45,4.98,-10.36],[25,3.72,-12.21],
    [2,2.87,-12.76],[-17,2.38,-12.98]
  ];
  const curve=stations.map(([x,y,z])=>point(s*x,y,z));
  const bend=(inner?[
    [27,5.58,-9.04],[34,5.06,-8.12],[42,3.74,-5.48],
    [50,1.752,-1.25],[59,1.752,4.82],[67,1.752,11.94]
  ]:[
    [27,2.11,-12.92],[34,1.97,-12.49],[42,1.84,-10.60],
    [50,1.752,-5.85],[59,1.752,2.37],[67,1.752,11.37]
  ]).map(([x,y,z])=>point(-s*x,y,z));
  return {b,initial:d,axis,tongue,angle,bend,curve};
}
// Retain the original path to reproduce the unmodified 512-A input.
function study(g,s,set){
  const b=hinge(g,s,set);
  return {b,initial:point(0,-1,0),curve:[
    point(61.472*s,4.568,-6.169),point(59.203*s,3.786,-5.649),point(53.14*s,3.17,-4.97),
    point(37*s,2.72,-3.26+2.9*s),point(20*s,2.41,-1.63+6.1*s),
    point(2*s,2.27,.14+s*8.5),point(-17*s,2.16,2.58+s*11.5)
  ]};
}
export function temple(g,s,set,acetate,fold=true){
  const {b,initial,curve,bend,angle,axis,tongue}=fold?folded(g,s,set):study(g,s,set);
  const start=curve.at(-2),d=curve.at(-1).clone().sub(start).normalize();
  const at=t=>start.clone().addScaledVector(d,t);
  const path=new T.CatmullRomCurve3([
    b,b.clone().addScaledVector(initial,.569),...curve.slice(0,-1),
    at(7.2),at(14),at(17.8),at(19.51)
  ]);
  const rod=filament(g,set.brass,'Temple core',path,initial,d,t=>{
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
  const tip=ear(g,acetate,at(15.983),d,s,bend);
  if(fold)for(const part of [tongue,rod,o,tip])part.userData.fold={s,axis,angle};
}
