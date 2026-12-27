// A transverse section through xylem. Coordinates in mm. Small radial
// groups, plus isolated vessels. Only the cross section needs storage.
// The shader shears it along the board to produce longitudinal grooves.
import {field,noise} from '../matter.js';
import {rnd} from '../forms.js';

export const side=16.64;

export function section(){
  const rng=rnd(421892);
  const buckets=Array.from({length:32*32},()=>[]);
  const tile=(u,v)=>(u&31)+((v&31)<<5);
  const wrap=x=>x-side*Math.floor(x/side);
  const distance=d=>d-side*Math.round(d/side);
  const list=[];
  function place(x,y,r){
    x=wrap(x);y=wrap(y);
    const i=Math.floor(32*x/side),j=Math.floor(32*y/side);
    for(let v=j-1;v<=j+1;v++)for(let u=i-1;u<=i+1;u++)for(const b of buckets[tile(u,v)]){
      const dx=distance(x-b.x),dy=distance(y-b.y);
      if(dx*dx+dy*dy<(b.r+r+.012)**2)return false;
    }
    const p={x,y,r,h:r*(.88+.38*rng()),colour:.61+.39*rng()};
    buckets[tile(i,j)].push(p);list.push(p);
    return true;
  }
  for(let k=0;k<1867;k++){
    const r=.0375+.0675*(rng()+rng()+rng())/3;
    let x=side*rng(),y=side*rng();
    if(!place(x,y,r))continue;
    const count=rng();
    for(let j=0;j<(count<.131?2:count<.434?1:0);j++){
      const s=r*(.71+.332*rng());
      x+=r+s+.023+.041*rng();y+=.079*(rng()-.5);
      if(!place(x,y,s))break;
    }
  }
  return list;
}

export function tubes(){
  const w=512,rng=rnd(11413),n=noise(rng,256),h=new Float32Array(w*w);
  const scale=w/side;
  for(const {x,y,r,h:ry,colour} of section()){
    const X=x*scale,Y=y*scale;
    for(let j=Math.floor(Y)-6;j<=Y+6;j++)for(let i=Math.floor(X)-6;i<=X+6;i++){
      const a=(i-X)/(scale*r),b=(j-Y)/(scale*ry);
      const q=Math.min(1,Math.max(0,1.51-a*a-b*b));
      const k=(i&511)+((j&511)<<9);
      h[k]=Math.max(h[k],colour*q*q*(3-2*q));
    }
  }
  return field(w,(x,y,c)=>{
    const v=h[x+w*y],m=n(x*.5,y*.5,256);
    const speck=(rng()+rng()-1)*.287+m*.413+.144*n(x*.15625,y*.21875,80,112);
    c[0]=v;
    c[1]=-.823*v+.18*speck;
    c[2]=.501+speck;
  },1.12);
}
