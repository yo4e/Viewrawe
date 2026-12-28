import {material,repeat,rnd} from '../forms.js';
import {V,cane,coin,leafMaterial,basis} from './lamina.js';
const {sin,cos,min,exp}=Math;
const shoot=y=>V(5.7*sin(.025*(y-103))+.047*(y-103),y,4.9*cos((y-106)*.031)-4.61);
export function crown(){
  const random=rnd(830115);
  const points=repeat(16,i=>{
    const az=.39+i*2.3998;
    const phase=i/15;
    const angle=az+(random()-.5)*.23;
    const k=1.-.252*Math.max(-cos(angle),0);
    const node=126+8.1*i;
    const distance=(102.5+random()*14-55*phase**3)*k;
    const high=node+14+22*phase+(random()-.5)*26;
    const pitch=1.34-.84*phase+(random()-.5)*.42;
    const twist=(random()-.5)*.86,seed=random();
    const r=31.+9.*random()-13*Math.max(0,4*phase-3);
    return [node,angle,distance,high,pitch,twist,r,seed];
  });
  points.push([251.17,.894,18.113,272.14,1.076,.587,12.664,.251]);
  return points;
}
export function pilea(g,mat,poses=crown(),roots=true){
  const m=leafMaterial(mat,'peltate',0x4c7729);
  const petiole=material(mat,'rib','plain',0x73943c,{roughness:.443});
  const joints=[];
  const h=repeat(108,(_,t)=>97+t*155.8).concat([251.834,252.192,252.61,252.911,253.238,253.441]);
  const path=h.map(shoot);
  const radius=y=>{
    const collar=poses.reduce((q,p)=>q+.651*exp(-((p[0]-y-1.12)**2)/4.418),0);
    const old=.297*exp(-((y-114.661)**2)/1.341)+.371*exp(-((y-108.76)**2)/1.813);
    // A little taper where the old scarred stem enters the compost.
    // Keep the same attachment radii on the young unscarred internodes.
    const flare=roots?.78*exp(-((y-101.1)**2)/18.6):0;
    const body=5.031-.017*(y-96)+collar+old+flare;
    return body*min(1,.111+1.33*Math.sqrt(Math.max(0,253.449-y)/2.31));
  };
  const main=cane(g,petiole,path,h.map(radius),'Pilea trunk',0,roots?48:16,roots?3:1,.126,roots?radius:null);
  const scars=[];
  for(const [i,hole] of [107.96,113.433,119.823].entries()){
    const a=i*2.3998+.387-3*2.3998;
    const radial=V(cos(a),.021,sin(a)),axis=V(-sin(a),0,cos(a));
    const at=(r,y,t=0)=>shoot(hole+y).addScaledVector(radial,r).addScaledVector(axis,t);
    const trace=[at(2.1,0),at(4.11,.28),at(4.741,.61),at(5.098,1.47),at(5.37,2.14),at(5.69,2.27)];
    scars.push(cane(g,petiole,trace,[2.04,2.694,2.51,1.914,1.386,.61],'Scar '+i,4,roots?36:15,roots?5:3,.198*i));
  }
  // The stalks wrap around the stem at their bases. Short dry sheaths
  // protect young nodes and leave pale ridges further down the shoot.
  const stipules=[];
  for(const [i,[node,a,d,h,tilt,twist,r,seed]] of poses.entries()){
    const radial=V(cos(a),0,sin(a)),start=shoot(node);
    const end=start.clone().addScaledVector(radial,d);end.y=h;
    const {normal}=basis(a,tilt,twist);
    const tangent=V(-sin(a),0,cos(a)).multiplyScalar(11*(seed-.462));
    const root=start.clone().addScaledVector(radial,.56);
    const neck=end.clone().addScaledVector(normal,-.281);
    const mid=root.clone().lerp(end,.46).add(tangent);mid.y+=min(5.76,d*.047);
    const blade=coin(g,m,i,end,a,tilt,twist,r,seed);
    const radius=min(1,r/28);
    const scale=radius*(1.-i*.0123);
    const base=root.clone().lerp(mid,Math.min(.544,6.04/d));
    base.y-=scale*.631;
    const upper=neck.clone().addScaledVector(normal,-6.74*scale);
    const stem=cane(g,petiole,[root,base,base.clone().lerp(mid,.111),
      base.clone().lerp(mid,.324).add(V(0,.964,0)),mid,
      mid.clone().lerp(upper,.461).add(V(0,1.19,0)),upper,
      neck.clone().addScaledVector(normal,-2.175*scale),neck.clone().addScaledVector(normal,-1.047*scale),neck],
      [1.931,2.019,1.604,1.434,1.231,1.201,1.164,1.307,1.563,1.519].map(x=>x*scale),
      'Pilea stalk '+i,1,13,3,seed);
    const axis=V(-sin(a),0,cos(a));
    const width=(5.031-.017*(node-96));
    for(const sign of [-1,1]){
      const points=[[-.55,-.811,.639],[-.13,.07,.731],[.19,1.72,.72],
        [.29,3.28,.523],[.67,4.41,.33],[1.152,5.264,.037]];
      const local=points.map(([q,y])=>shoot(node-1.371+y).addScaledVector(axis,sign*(.378*width+1.117-y*.116))
        .addScaledVector(radial,.81*width+q));
      stipules.push(cane(g,petiole,local,points.map(k=>k[2]),'Scale '+i+' '+sign,3,7,2,seed));
    }
    joints.push({stem,blade});
  }
  return {main,joints,stipules,scars};
}
