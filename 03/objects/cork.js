import * as T from '../../vendor/three.module.js';
import {tau,rnd,smooth,mix,Skin,repeat} from '../forms.js';
// Packing centres in three dimensions, including one halo layer outside
// each cut. The eight y rows are stacked vertically in a WebGL2 texture.
const random=rnd(927163);
const bytes=Uint8Array.from({length:128*128*8*4},()=>Math.floor(256*random()));
export function packing(){
  const t=new T.DataTexture(bytes,128,128*8);
  t.needsUpdate=true;
  return t;
}
const {sin,cos,floor,sqrt,max,min}=Math;
export const pitch=[1.47,1.131,1.47];
export function chips(x,y,z){
  const p=x/pitch[0],q=y/pitch[1],r=z/pitch[2];
  const u=p+.173*sin(2.31*r+.91*q)+.081*sin(4.53*q-3.08*r);
  const v=q+.149*sin(1.71*p+1.75*r)+.104*cos(3.38*p-3.13*r);
  const w=r+.167*cos(1.92*p-1.44*q)+.088*sin(3.34*q+4.14*p);
  const X=floor(u),Y=floor(v),Z=floor(w);
  let a=100,b=100,id=0;
  for(let j=Y-1;j<=Y+1;j++)for(let k=Z-1;k<=Z+1;k++)for(let i=X-1;i<=X+1;i++){
    const n=4*((i&127)+128*((k&127)+128*(j&7)));
    const dx=u-i-.5-.727*(bytes[n]/255-.5),dy=v-j-.5-.727*(bytes[n+1]/255-.5),dz=w-k-.5-.727*(bytes[n+2]/255-.5);
    const t=dx*dx+dy*dy+dz*dz-.272*(bytes[n+3]/255-.5);
    if(t<a){b=a;a=t;id=n}
    else if(t<b)b=t;
  }
  const joint=1-smooth((b-a)/.161);
  const grit=bytes[id]/255,press=bytes[id+2]/255;
  const lift=.114*(.5-grit)-.082*joint-.19*joint*smooth((press-.79)/.21);
  return {id,joint,grit,press,lift};
}
const lip=[
  [53.7,0],[54.5,0],[54.85,.026],[55.16,.1],[55.48,.24],
  [55.68,.392],[55.846,.594],[55.967,.838],[56,1.12],
  [56,1.42],[56,1.72],[56,2.02],[56,2.32],[56,2.62],
  [56,2.92],[55.99,3.18],[55.97,3.45],[55.92,3.66],
  [55.836,3.892],[55.7,4.18],[55.57,4.372],[55.35,4.58],
  [55.109,4.693],[54.82,4.78],[54.41,4.83],[54.12,4.85]
];
export function coaster(n=1152){
  const form=new Skin();
  let old;
  const rows=[[0,0],[25,0],[49,0],...lip];
  for(let i=0;i<36;i++)rows.push([53.725-.65*i,4.85]);
  rows.push([30.45,4.85],[30,4.85],[28,4.85],[26,4.85],[22,4.85],[8,4.85],[0,4.85]);
  for(let i=0;i<rows.length;i++){
    const [r,y]=rows[i];
    let ring;
    if(r===0)ring=Array(n).fill(form.add(0,y,0,r,y));
    else{
      const [r0,y0]=rows[i-1],[r1,y1]=rows[i+1];
      const ds=Math.hypot(r1-r0,y1-y0);
      const dr=(y1-y0)/ds,dy=(r0-r1)/ds;
      ring=repeat(n,(_,t)=>{
        const a=tau*t,c=cos(a),s=sin(a);
        const p=chips(c*r,y,s*r);
        const w=smooth((r-52)/3.8);
        const wear=w*(.066*sin(34*a+.31*y)+.095*cos(14*a)+.048*sin(84*a+.79*y)+.045*cos(a*178-y*.713));
        const h=p.lift*mix(.53,1,w)*smooth((r-30.47)/4)*smooth(y/.55);
        const R=r+dr*h+wear;
        return form.add(R*c,y+dy*h,R*s,r,y);
      });
    }
    if(old)form.bridge(old,ring);
    old=ring;
  }
  const g=form.geometry();
  // Vertex normals describe the compressed form. Resolve the final
  // cell-scale height changes again at the shading point.
  const N=g.attributes.normal,avg=N.array.slice();
  for(let i=1;i<rows.length-1;i++)for(let k=0;k<n;k++){
    const t=(i-1)*n+1,l=t+k;
    const w=[t+(k+n-1)%n,t+(k+1)%n];
    const v=new T.Vector3().fromBufferAttribute(N,l).multiplyScalar(2.4);
    for(const j of w){
      v.x+=avg[j*3];v.y+=avg[j*3+1];v.z+=avg[j*3+2];
    }
    v.normalize();
    N.setXYZ(l,v.x,v.y,v.z);
  }
  return g;
}
