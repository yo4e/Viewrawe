// Flat warp band and the rolled long sides. At each end four warps
// emerge together, turn through a knot, and fall on the boards separately.
import * as T from '../../vendor/three.module.js';
import {Skin,material,rnd,tau,repeat,mix,smooth} from '../forms.js';
import {cord} from '../cord.js';
const {sin,cos,max,min,abs}=Math;

function rolled(g,m,shape,layout){
  const {width,depth,columns,rows}=layout;
  const hem=new Skin(),roll=new Skin();
  for(const sign of [-1,1]){
    const band=[
      [0,0],[.38,.76],[.871,1.565],[1.24,1.873],
      [2.54,1.923],[4.81,1.894],[7.64,1.821],[10.823,1.81],[12.228,1.769],
      [13.869,1.913],[14.419,2.332],[14.462,3.179],[14.222,3.99]
    ];
    let row;
    for(let i=0;i<=columns;i++){
      const tile=shape((i/columns-.5)*width,sign*depth*.5);
      const current=band.map(([d,loss])=>{
        const {x,y,z,floor}=tile;
        const h=d<.99?y-loss:floor+max(.041,4.064-loss)+.062*sin(x*1.72);
        return hem.add(x,h,z+d*sign,width*i/columns,d);
      });
      if(row)hem.bridge(row,current,sign>0,false);
      row=current;
    }
    // A closed roll. Fold both cut ends under, then gather the
    // section into a small, round cap. Its inner flank is buried.
    row=null;
    const count=rows/2;
    const extra=[.64,1.724,3.277,6.67,10.29,13.22,14.131,14.686,14.992,15.173];
    for(let i=-extra.length;i<=count+extra.length;i++){
      const along=min(1,max(0,i/count));
      const tile=shape(sign*width*.5,depth*(along-.5));
      const dz=i<0?-extra[-i-1]:i>count?extra[i-count-1]:0;
      const {x,y,z,floor}=tile;
      const t=smooth(abs(dz)/2.7);
      const h=mix(y-floor,2.247,t);
      const fold=smooth((abs(dz)-13.629)/1.576);
      const pinch=(1.-fold*.924);
      const profile=[[-.477,h-.161],[.21,h+.027],[.824,4.083-.915*t],[2.19,3.46-.362*t],
        [3.39,2.723],[3.621,1.61],[3.216,.749],[2.318,.262],[.914,.141],[-.531,.132],[-.846,.81]];
      const current=Math.abs(dz)===extra.at(-1)?
        Array(profile.length).fill(roll.add(x+sign*1.425,floor+1.638,z+dz,along*depth+dz,5.)):
        profile.map(([r,j],k)=>roll.add(x+sign*mix(1.425,r,pinch),floor+mix(1.638,j,pinch),z+dz,along*depth+dz,k*1.012));
      if(row)roll.bridge(row,current,sign<0,true);
      row=current;
    }
  }
  hem.attach(g,m.band);roll.attach(g,m.cord);
}

export const strandNodes=12,arc=6;
export function warpEnds(shape,{width,depth,columns}){
  const rand=rnd(55713);
  const up=[0,1,0];
  const paths=[];
  for(const sign of [-1,1])for(let i=0;i<columns/2;i++){
    const X=(i+.5)*2/columns*width-width*.5;
    const {x,z,floor}=shape(X,sign*depth*.5);
    const edge=z+sign*12.482;
    const L=21.94+11.11*rand()+2.71*cos(x*.017+sign);
    const wind=2.84*sin(.0317*x+.46*sign)-3.33*cos(.042*x);
    const knot=4.224+1.816*rand();
    const shade=rand();
    const phase=tau*rand();
    const sway=.036+.173*rand();
    for(let k=0;k<4;k++){
      const fall=rand(),straw=rand(),lay=(k-1.5);
      const length=L*(.71+rand()*.331);
      const spread=wind+3.41*(rand()-.5)+lay*(1.537+rand()*.388);
      const ct=(k+.5)*.25*tau,angle=rand()*tau,slack=rand();
      const points=repeat(strandNodes,(j,t)=>{
        const u=j/11;
        const d=j<6?knot*j/5:knot+(length-knot)*(j-5)/6;
        const a=smooth((d-1.)/(knot*1.97));
        const b=smooth((d-knot+1.39)/(length-knot+1.39));
        const turn=ct+.37*cos(phase)+smooth(d/knot)*1.91;
        const offset=mix(lay*1.692,1.012*cos(turn),smooth(d/knot))*(1.-b);
        const comb=.804*sin(phase+d*.37+straw*2.4)+.737*sin(angle+d*.29);
        const x0=x+offset+spread*b+comb*(a+.148);
        const z0=edge+sign*d;
        const radius=(.709+.109*straw)*(.701+.314*smooth((length-d)/4.));
        const y0=mix(1.089+floor+.071*sin(turn)+smooth(d/4.1)*(.662+.768*sin(turn)),radius+.272+.113*cos(.078*x0+.113*z0),a);
        const curl=b*(.374+.68*fall+2.26*slack**6)*(.51+.5*sin(phase+.471*d+fall*3.86));
        return {p:[x0,max(radius*.86,y0+curl)+sway*sin(u*7.31),z0],r:radius,n:up,t:shade*67.13+d};
      });
      paths.push(points);
    }
  }
  return paths;
}

export function drawTails(paths,solved){
  if(solved&&solved.length!==paths.length*strandNodes*3)throw Error('Incorrect warp length');
  const s=new Skin();
  let q=0;
  for(const points of paths){
    if(solved)for(const {p} of points)for(let axis=0;axis<3;axis++)
      p[axis]+=solved[q++]/512;
    cord(s,points,arc,false,true);
  }
  return s;
}

export function warp(g,mat,shape,layout,solved){
  const make=(name,dye,amp,len)=>{
    const m=material(mat,name,'plain',dye,{roughness:.961});
    m.userData.fuzz={hue:m.color.toArray(),length:len,thickness:.000021,amp,tilt:1.036,density:.92};
    return m;
  };
  const palette={
    band:make('warpBand',0x97402b,.54,.000365),
    cord:make('sideBraid',0x72241b,.51,.000581),
    yarn:make('flax',0xd3b385,.561,.000619)
  };
  rolled(g,palette,shape,layout);
  drawTails(warpEnds(shape,layout),solved).attach(g,palette.yarn);
}
