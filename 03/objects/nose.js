// Flexible nose pads on the back of the frame. On the closed book the
// forward corners of the pads help support the tilted front.
import * as T from '../../vendor/three.module.js';
import {Skin,group,mesh,repeat,tau} from '../forms.js';
import {join,soften} from '../mill.js';
import {part} from './pivot.js';
import {point,filament} from './filament.js';
import {mount} from './panto.js';
export const pitch=.111;
export const fromFront=(q,direction=false)=>{
  const co=Math.cos(pitch),si=Math.sin(pitch);
  return point(q.x,(direction?0:11.84)+q.y*co-q.z*si,q.z*co+q.y*si);
};
function mould(g,m,side){
  const s=new Skin();
  const rings=[];
  for(const [h,r] of [
    [-1.317,0],[-1.299,.162],[-1.25,.343],[-1.147,.561],[-1.04,.68],
    [-.877,.791],[-.651,.899],[-.376,.966],[-.213,.988],[-.142,.992],
    [-.099,.999],[-.021,1],[.018,.994],[.116,.987],[.362,.953],
    [.579,.894],[.798,.79],[.873,.743],[.927,.669],[.938,.63],[.938,.56],[.938,0]
  ]){
    if(!r){rings.push(Array(60).fill(s.add(0,h,0,0,0)));continue}
    rings.push(repeat(60,(_,f)=>{
      const v=r*Math.sin(tau*f);
      const u=r*Math.cos(tau*f)*(1+.105*v)+side*.037*v*v;
      return s.add(3.03*u,h,6.329*v,u,v);
    }));
  }
  join(s,rings);
  const o=mesh(g,m,soften(s.geometry()));
  const p=o.geometry.attributes.position,v=point(0,0,0);
  let y=Infinity;
  for(let i=0;i<p.count;i++)y=Math.min(y,v.fromBufferAttribute(p,i).applyQuaternion(g.quaternion).y);
  g.position.y=.000006-y;
}
export function cushion(g,set,silicone,side){
  const pad=group(g,'Nose pad',10.323*side,0,-.643,-.121*side);
  pad.rotation.z=-side*.716;
  pad.rotation.x=.088;
  mould(pad,silicone,side);
  const plate=part(pad,set.brass,'Plaquette',[
    [0,.944],[1.569,.944],[1.612,.977],[1.623,1.035],[1.554,1.167],[1.448,1.221],[1.18,1.233],[0,1.233]
  ],48);
  plate.scale.z=1.965;
  part(pad,set.aged,'Pad socket',[
    [0,1.239],[.966,1.239],[1.014,1.258],[1.038,1.364],[.998,1.454],[.878,1.499],
    [.751,1.569],[.69,1.672],[.688,1.723],[.759,1.817],[.773,1.923],[.735,2.033],
    [.667,2.094],[.564,2.111],[0,2.111]
  ],32);
  const {o,d,r}=mount(side,true);
  const begin=fromFront(o),t=fromFront(d,true);
  const n=point(0,1,0).applyQuaternion(pad.quaternion);
  const end=pad.position.clone().multiplyScalar(1000).addScaledVector(n,2.117);
  const path=new T.CatmullRomCurve3([
    begin.addScaledVector(t,.006),begin.clone().addScaledVector(t,.451),
    point(4.908*side,7.922,-3.56),point(5.112*side,6.135,-3.334),
    point(6.922*side,5.411,-2.638),point(9.313*side,5.919,-1.97),
    point(11.435*side,6.791,-.935),point(12.731*side,6.63,-.51),
    point(13.088*side,5.618,-.371),
    end.clone().addScaledVector(n,.853),end.clone().addScaledVector(n,.202),end
  ]);
  filament(g,set.clean,'Pad arm',path,t,n.negate(),u=>{
    const a=r*(.902+.098*Math.exp(-u*36)+.092*Math.exp((u-1)*47));
    return [a,a];
  },67,22);
}
