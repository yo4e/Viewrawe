// Visible parts of a fixed cremone bolt. Both keeper and guides have
// real bores. The rack inside the housing is deliberately omitted.

import {group,mesh,Skin,repeat,tau,mix,smooth} from '../forms.js';
import {path,join,cap,soften} from '../mill.js';
import {alloys,slottedScrew,revolving} from './brasses.js';
const {sin,cos,abs}=Math;
const spindleZ=34.32,stileZ=-10.605;
export function plate(g,m,x,y,z,w,h,r,d,patina=0,edge=.57){
  const s=new Skin(),outline=path(w,h,r,6);
  const loops=[[0,edge],[edge*.33,edge*.19],[edge,0],[d-edge,0],
    [d-edge*.31,edge*.19],[d,edge],[d,edge+.163]]
    .map(([a,inset],i)=>outline(inset).map(([u,v])=>s.add(u,v,a,(i===0?.64:i===6?.094:.047)+patina,0)));
  join(s,loops,true);
  cap(s,loops[0],[],2,-1);cap(s,loops.at(-1),[],2,1);
  return mesh(g,m,soften(s.geometry()),x,y,z);
}

export function bored(g,m,x,y,z,back,w,h,front,hole=4.471,side=3.47,n=22){
  const d=front-back,s=new Skin(),shape=path(w,d,side,6);
  const span=h/2;
  const shell=[[-span,1.435],[-span+.33,.711],[-span+1.092,.107],[-span+1.817,.013],
    [-span+2.713,.1],[span-2.713,.1],[span-1.817,.013],[span-1.092,.107],[span-.33,.711],[span,1.435]];
  const outside=shell.map(([q,a])=>shape(a).map(([u,v])=>s.add(u,q,v+back+d/2,a*.076,q)));
  const inside=[[-span,hole+.59],[-span+.211,hole+.18],[-span+.62,hole],
    [span-.62,hole],[span-.211,hole+.18],[span,hole+.59]]
    .map(([q,r])=>repeat(n,(_,t)=>s.add(r*cos(tau*t),q,r*sin(tau*t),.53,q)));
  join(s,outside);join(s,inside,true);
  cap(s,outside[0],[inside[0]],1,-1);
  cap(s,outside.at(-1),[inside.at(-1)],1,1);
  const item=mesh(g,m,soften(s.geometry()),x,y,z);
  item.name='Guide';return item;
}

// Files leave shallow flutes on the two sides of the grip. The raised
// rims at each end are part of this casting, not intersecting balls.
function olive(g,brass,y,z){
  const s=new Skin();
  const side=[
    [0,13.662],[5.114,13.251],[11.48,11.612],[14.77,10.13],[20.54,9.11],[26.81,8.644],
    [30.38,8.77],[31.91,8.97],[32.59,9.31],[33.41,9.35],[34.14,9.21],
    [34.69,8.67],[35.44,7.42],[36.03,7.26],[36.42,7.77],[36.91,8.24],
    [37.49,8.23],[38.07,7.754],[38.49,6.4],[38.92,5.38],[39.72,5.13],
    [40.88,5.36],[41.82,5.433],[43.11,5.17],[44.14,4.31],[44.94,3.02],
    [45.51,1.47],[45.68,0]
  ];
  const rows=[...side.slice(1).reverse().map(([u,r])=>[-u,r]),...side].map(([u,r])=>{
    if(!r)return Array(48).fill(s.add(0,u,0,.11,0));
    const k=abs(u),t=smooth((k-8)/9)*(1.-smooth((k-29)/3));
    const o=.865-.043*t;
    return repeat(48,(_,v)=>{
      const a=tau*v,crest=.5+.5*cos(8*a);
      const d=r-(.848*crest**2-.27)*t;
      const age=.115+.44*t*(crest-.137)+.47*(1.-smooth((k-34)/1.3))*smooth((k-32)/1.52);
      return s.add(cos(a)*d,u,Math.max(-9.724,sin(a)*d*o+.00216*u*u),age,0);
    });
  });
  join(s,rows);
  const grip=mesh(g,brass,soften(s.geometry()),0,y,z);
  grip.name='Olive';return grip;
}

function lowerCollar(g,a,y){
  const profile=[[9.97,.0],[10.31,.13],[10.46,.663],[10.22,1.29],
    [9.667,1.44],[8.314,1.63],[7.41,2.11],[7.03,3.26],[7.27,4.32],
    [7.42,4.73],[7.24,5.33],[6.73,5.67],[5.23,5.67],[4.71,5.43],
    [4.49,4.61],[4.49,.28],[4.94,.0]];
  const s=new Skin(),rings=profile.map(([r,u],i)=>repeat(32,(_,t)=>
    s.add(r*cos(tau*t),u,r*sin(tau*t),i>12?.54:i===4?.39:.081,0)));
  join(s,rings);s.bridge(rings.at(-1),rings[0]);
  const o=mesh(g,a.cast,soften(s.geometry()),0,y,spindleZ);
  o.name='Foot socket';return o;
}

const shoulder=[ [0,0],[16.22,0],[16.71,.116],[17.09,.673],[17.14,1.352],
    [16.691,2.247],[15.993,2.51],[14.817,2.736],[14.243,3.351,.33],
    [13.883,4.67,.51],[13.13,5.02],[12.593,5.18],[12.173,5.86],
    [12.09,6.24],[11.637,6.91],[9.767,7.46],[8.139,8.711,.31],
    [7.61,10.21],[7.511,11.31],[7.561,17.71],[8.071,18.79],
    [9.173,19.62],[9.614,20.53],[9.526,21.26],[9.19,21.72],
    [7.216,22.11],[6.029,23.62],[6.107,24.61],[0,24.61] ];


export function cremone(g,a,{H,twin,width,height}){
  const y0=twin?-69.1:-24.63;
  const caseX=twin?22.29:-width/2+20.63;
  const l=group(g,'Cremone',caseX,0,0);
  const bearingY=H/2-2.49;
  const end=H/2-5;
  const shaft=revolving(l,a.pin,0,0,spindleZ,
    [[0,-end+.12],[3.16,-end+.12],[3.94,-end+.51],[4.097,-end+1.2],
      ...repeat(28,(_,t)=>[4.097,mix(-end+6.2,bearingY+6.72,t),.087]),
      [4.097,bearingY+6.72,.13],[3.914,bearingY+7.539],[3.473,bearingY+7.839],[0,bearingY+7.839]],1,24);
  shaft.name='Rod';
  const foot=lowerCollar(l,a,-end+.031);
  const cap=bored(l,a.old,0,bearingY,spindleZ,18.46-spindleZ,21.6,18.64,10.2);
  const guides=[foot,cap];
  for(const side of [-1,1]){
    const at=side*(height/2-81.27);
    const backing=plate(l,a.old,0,at,stileZ+.032,25.542,44.31,7.63,2.122);
    backing.name='Strike plate';
    for(const k of [-1,1])
      slottedScrew(l,a,0,at+15.45*k,stileZ+2.321,.372+side*.477+k*.831,2.571);
    const collar=bored(l,a.cast,0,at,spindleZ,stileZ+2.175-spindleZ,16.91,18.41,9.11,4.397,5.76);
    guides.push(collar);
  }
  const bed=plate(l,a.old,0,y0,stileZ+.032,39.07,143.1,17.32,2.63,.05,.681);
  bed.name='Backplate';
  const housing=bored(l,a.cast,0,y0,spindleZ,stileZ+2.712-spindleZ,38.12,88.71,10.31,4.28,4.349,36);
  guides.push(housing);
  for(const side of [-1,1]){
    slottedScrew(l,a,0,y0+side*60.1,stileZ+2.838,.52+side*1.27,3.178);
    plate(l,a.bright,0,y0+side*36.,44.566,24.26,1.76,.73,1.134,.03,.26);
  }
  const shoulderZ=44.574;
  const axle=revolving(l,a.bright,0,y0,shoulderZ,shoulder,2,48,.261);
  axle.scale.set(.841,.841,1.);
  const grip=olive(l,a.bright,y0,78.927);
  return {l,shaft,guides,grip,axle};
}


export function sleeve(g,m,lo,hi,r){
  const s=new Skin();
  const profile=[
    [r-.711,lo,.46],[r-.24,lo+.139,.21],[r,lo+.62,0],[r,lo+1.689,.07],
    [r-.284,lo+1.814,.56],[r-.387,lo+2.294,.61],[r,lo+2.731,.08],
    [r,hi-2.731,.08],[r-.387,hi-2.294,.61],[r-.284,hi-1.814,.56],
    [r,hi-1.689,.07],[r,hi-.62,0],[r-.24,hi-.139,.21],[r-.711,hi,.46],
    [3.362,hi,.38],[3.128,hi-.439,.63],[3.128,lo+.433,.52],[3.362,lo,.69]
  ];
  const rings=profile.map(([r,u,k])=>repeat(24,(_,v)=>s.add(r*cos(tau*v),u,r*sin(tau*v),k,u)));
  join(s,rings);s.bridge(rings.at(-1),rings[0]);
  const a=mesh(g,m,soften(s.geometry()));
  a.name='Knuckle';return a;
}

export function hinges(g,a,size){
  const list=[];
  for(const side of size.twin?[-1,1]:[1])for(const sign of [-1,1]){
    const x=side*(size.innerW/2-5.727),y=sign*(size.height/2-137);
    const h=group(g,'Lift-off hinge',x,y,-2.174);
    const profile=[
      [2.899,41.923,.69],[4.72,42.106,.37],[5.316,42.493,.0],[5.362,43.14,.0],
      [5.135,43.77,.071],[4.696,44.21,.147],[3.43,44.37,.416],[2.925,44.77,.43],
      [3.24,45.459,.246],[4.391,46.663,.071],[4.662,47.62,.0],[4.567,48.714,.0],
      [3.657,50.316,.0],[2.226,51.317,.0],[.991,51.761,.0],[0,51.856]
    ];
    revolving(h,a.bright,0,0,0,[...profile.slice().reverse().map(([r,y,t])=>[r,-y,t]),...profile],1,24);
    sleeve(h,a.cast,-41.89,-14.084,5.677);
    sleeve(h,a.bright,-13.901,13.901,5.699);
    sleeve(h,a.cast,14.084,41.89,5.677);
    plate(h,a.cast,-side*10.674,0,-8.387,23.412,82.17,5.11,2.664,.036,.717);
    for(const d of [-1,0,1]){
      slottedScrew(h,a,-side*(d?14.19:11.7),d*29.789,-5.541,
        .116+side*2.19+sign*.387+d*.824,2.749);
    }
    list.push(h);
  }
  return list;
}

export function fittings(mat,windows){
  for(const {g,size} of windows){
    const a=alloys(mat),key=size.twin?'cremone':'bolt';
    for(const m of Object.values(a))m.userData.probe=key;
    a.bright.userData.exclude=key;
    cremone(g,a,size);
    hinges(g,a,size);
  }
}
