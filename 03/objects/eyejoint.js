// Fine pin, threaded end hidden inside the last knuckle. Exposed slots
// are cut through the crown, with a narrow chamfer around the actual well.
import {Skin,mesh,group,tau,repeat} from '../forms.js';
import {cap,join,waist,soften,plate,path} from '../mill.js';
import {fromFront} from './nose.js';
import {mount} from './panto.js';
import {point} from './filament.js';
const {sin,cos,PI}=Math;
function fastener(g,m,length,rotation){
  const s=new Skin();
  const section=[[-length,.588],[-length+.044,.652],[-length+.101,.688],[-.156,.688],
    [-.055,.7],[-.018,.753],[0,.866],[.022,.935],[.072,.986],[.139,.989],
    [.197,.966],[.258,.906],[.302,.826],[.333,.679]];
  const rim=section.filter(([y])=>length>0||y>=0).map(([y,r])=>repeat(40,(_,t)=>s.add(r*cos(tau*t),y,r*sin(tau*t),0,0)));
  join(s,rim);cap(s,rim[0],[],1,-1);
  const slot=waist(s,path(1.26,.206,.078,6),[
    [.042,.025],[.067,.006],[.092,.003],[.276,0],[.302,-.009],[.333,-.041]
  ],0,0,()=>[0,0]);
  join(s,slot,true);cap(s,slot[0]);cap(s,rim.at(-1),[slot.at(-1)]);
  const o=mesh(g,m,soften(s.geometry()));
  o.name='Slotted pin';o.rotation.y=rotation;
  return o;
}

const radius=1.194;
function barrel(g,m,index){
  const s=new Skin(),u=index?1:-1;
  const contour=Array.from({length:35},(_,j)=>{
    const t=PI-.731+(PI+2*.731)*j/34;
    return [radius*cos(t),radius*sin(t)];
  });
  const station=[[.857,.902],[.836,.984],[.831,1.234],[.814,1.31],[.781,1.389],[.733,1.43],[.684,1.444]];
  contour.push(...station,...station.slice().reverse().map(([a,b])=>[-a,b]));
  if(u<0){contour.reverse();for(const p of contour)p[1]*=-1}
  const profile=[[-.763,.076],[-.752,.043],[-.718,.009],[-.679,0],[.679,0],[.718,.009],[.752,.043],[.763,.076]];
  const outer=profile.map(([z,d])=>contour.map(([x,y])=>s.add(x*(1-d),y*(1-d),z)));
  const inner=profile.map(([z,d])=>repeat(contour.length,(_,t)=>{
    const r=.728+.49*d;return s.add(r*cos(tau*t),r*sin(tau*t),z);
  }));
  join(s,outer,true);join(s,inner);
  cap(s,outer[0],[inner[0]],2,-1);cap(s,outer.at(-1),[inner.at(-1)],2,1);
  const o=mesh(g,m,soften(s.geometry()),0,0,index*1.594);
  o.name=index?'Fork':'Tongue';o.userData.annular=true;
}

export function hinge(g,side,set,angle=0){
  const {brass,aged,clean}=set;
  const at=fromFront(mount(side,false).o);
  const y=8.19,x=side*62.249;
  const h=group(g,'Folded temple',x,y,at.z);
  for(const i of [-1,0,1])barrel(h,i?brass:aged,i);
  const tongue=h.getObjectByName('Tongue');
  tongue.rotation.z=angle;
  // The frame terminal bears against the two flattened outer knuckles.
  const body=plate(h,brass,0,1.45,0,2.902,3.302,5.097,.546,.296,10);
  body.name='End piece';
  const shank=fastener(h,clean,4.655,side*.457);
  const pin=group(h,'Pivot',0,0,2.392);
  pin.add(shank);pin.rotation.x=PI/2;
  const screw=fastener(h,clean,0,-side*.762);
  screw.position.y=.001*(4.752+.006);
  if(!angle)return point(x,y-1.45,at.z);
  const axis=point(x,y,at.z),d=point(0,-1,0).applyQuaternion(tongue.quaternion);
  return {axis,d,b:axis.clone().addScaledVector(d,1.45),tongue};
}
