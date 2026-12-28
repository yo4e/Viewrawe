// Cylindrical chart of the ACTUAL smoothed inner lip. q = h + r - 40
// is monotone through the undercut and around the crown. Millimetres.
// The solid exterior beyond the crest is extended horizontally: no ray
// from inside the vessel which crosses there has cleared the opening.
import * as T from '../vendor/three.module.js';
export const columns=448,step=8,rows=15*step+1,slopes=64;
const {atan2,hypot,min,max,round,floor,ceil}=Math;
export function shoulder(groups){
  const {geometry:g}=groups.find(o=>o.material.userData.finish==='stoneware');
  const {position:p,bounce:flux}=g.attributes;
  const I=g.index.array;
  const u=new Float64Array(p.count),v=new Float64Array(p.count),r=new Float64Array(p.count);
  for(let i=0;i<p.count;i++){
    const x=1000*(p.getX(i)-.15),z=1000*(p.getZ(i)+1.39);
    u[i]=atan2(z,x)*columns/(2*Math.PI)-.5;
    r[i]=hypot(x,z);
    v[i]=step*(1000*(p.getY(i)-.84953)+r[i]-40);
  }
  const table=new Float32Array(columns*(rows+slopes+1)*4);
  for(let i=0;i<I.length;i+=3){
    const a=I[i],b=I[i+1],c=I[i+2];
    if(min(r[a],r[b],r[c])>44||max(v[a],v[b],v[c])<0)continue;
    const x=u[a],y=v[a];
    let ex=u[b]-x,fx=u[c]-x;
    ex-=round(ex/columns)*columns;fx-=round(fx/columns)*columns;
    const ey=v[b]-y,fy=v[c]-y;
    const den=ex*fy-ey*fx;
    if(Math.abs(den)<1e-10)continue;
    const left=ceil(x+min(0,ex,fx)),right=floor(x+max(0,ex,fx));
    const top=max(0,ceil(y+min(0,ey,fy))),bottom=min(rows-1,floor(y+max(0,ey,fy)));
    for(let j=top;j<=bottom;j++)for(let k=left;k<=right;k++){
      const s=((k-x)*fy-(j-y)*fx)/den,t=(ex*(j-y)-ey*(k-x))/den,w=1-s-t;
      if(min(s,t,w)<-1.e-6)continue;
      const id=4*((k+columns)%columns+j*columns);
      const d=w*r[a]+s*r[b]+t*r[c];
      if(table[id+3]&&table[id+3]<d)continue;
      table[id+3]=d;
      for(let l=0;l<3;l++)table[id+l]=w*flux.getComponent(a,l)**2+
        s*flux.getComponent(b,l)**2+t*flux.getComponent(c,l)**2;
    }
  }
  for(let k=0;k<columns;k++){
    let crest=0;
    for(let j=0;j<rows;j++){
      const id=4*(k+j*columns),h=j/step+40-table[id+3];
      if(crest<9&&(table[id+3]<38||table[id+3]>46))throw Error('Incomplete cup section '+k+'/'+j);
      if(table[id+3]&&h>9&&h>crest)crest=h;
      else if(crest>9){
        table[id+3]=j/step+40-crest;
        for(let l=0;l<3;l++)table[id+l]=table[id-4*columns+l];
      }
    }
    // Support point for a family of outgoing directions. Maximise
    // k*h-(1-k)*r, or equivalently k*q-r, in the radial cross-section.
    let start=0;
    for(let i=0;i<=slopes;i++){
      const m=i/slopes;
      let peak=-Infinity,index=0;
      for(let j=start;j<rows;j++){
        const value=m*(j/step)-table[4*(k+j*columns)+3];
        if(value>peak+1e-5){peak=value;index=j}
      }
      table[4*(k+(rows+i)*columns)+3]=index/step;
      start=index;
    }
  }
  const bytes=new Uint16Array(table.length);
  for(let i=0;i<table.length;i++){
    const offset=i<4*columns*rows&&i%4===3?40:0;
    bytes[i]=T.DataUtils.toHalfFloat(table[i]-offset);
  }
  const map=new T.DataTexture(bytes,columns,rows+slopes+1,T.RGBAFormat,T.HalfFloatType);
  map.wrapS=T.RepeatWrapping;
  map.minFilter=map.magFilter=T.LinearFilter;
  map.needsUpdate=true;
  return map;
}
