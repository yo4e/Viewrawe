import {rnd,repeat,tau,mix} from '../forms.js';
const {sin,cos,floor,hypot,min,max}=Math;
// A set of gently curving radial paths shared by the relief and the ink.
// Large radiating ribs divide a peltate leaf into unequal sectors.
const templates=[8,9,7,8].map((n,index)=>{
  const rand=rnd(351+index*21);
  return repeat(n,()=>[.223*(rand()-.5),.298*(rand()-.5),rand()*tau,rand()]);
});
export const plan=seed=>templates[floor(seed*4)];
export function spoke(fan,i,t){
  const [phase,bend,key,k]=fan[(i+fan.length)%fan.length];
  return i*tau/fan.length+phase+bend*t+.047*sin(5.23*t+key)+.0109*sin(19.38*t+key*2)*t+.0027*sin(40.721*t+k*30);
}
const at=(a,r)=>[cos(a)*r,sin(a)*r];
const blend=(p,q,t)=>[mix(p[0],q[0],t),mix(p[1],q[1],t)];
function grow(fan,index,draw){
  const rng=rnd(9231+index*19);
  for(let i=0;i<fan.length;i++){
    const main=t=>at(spoke(fan,i,t),t);
    const weight=mix(.68,1.13,fan[i][3]);
    draw(main,73,.00961*weight,.000469,.89);
    for(const d of [-1,1]){
      const along=d>0?i:i-1;
      const edge=t=>mix(spoke(fan,along,t),spoke(fan,along+1,t),.42+.083*sin(t*5+index));
      for(let t=.083+rng()*.081;t<.91;t+=.082+rng()*.087){
        const u=min(.986,t+.167+.108*rng());
        const reach=.77+.47*rng(),bend=rng()*2+index;
        const secondary=k=>{
          const v=mix(t,u,k);
          const a=mix(spoke(fan,i,v),edge(v),reach*(1.33*k-.33*k*k));
          return at(a+.031*k*sin(k*4.31+bend)+.0041*k*sin(k*17.9+bend),v);
        };
        draw(secondary,18,.00319*(1.1-.567*t),.00053,.42+.173*rng());
        for(let j=0;j<4;j++){
          const a=.146+.184*j+rng()*.111,start=secondary(a),toward=secondary(a+.24);
          const dest=blend(toward,main(min(1,t+.276)),.116+rng()*.356);
          const ctrl=blend(start,main(t+.21),.25);
          draw(k=>blend(blend(start,ctrl,k),blend(ctrl,dest,k),k),5,.00142,.00021,.263);
        }
      }
    }
  }
}
// One network per channel. Mipmapping naturally fades unresolved
// capillaries. A finite stroke width plus a 1-pixel falloff avoids aliasing.
export function networkPixels(drawGraph=grow,size=768){
  const data=new Uint8ClampedArray(size*size*4);
  const C=size/2,s=C*.941;
  for(const [index,fan] of templates.entries()){
    function point(p){return [p[0]*s+C-.5,p[1]*s+C-.5]}
    function draw(fn,n,w0,w1,strength){
      let [x,y]=point(fn(0)),r=w0*s;
      for(let i=1;i<=n;i++){
        const k=i/n,R=mix(w0,w1,k)*s;
        const [u,v]=point(fn(k)),dx=u-x,dy=v-y;
        const b=max(r,R)+.74;
        const X0=max(0,floor(min(x,u)-b)),X1=min(size-1,max(x,u)+b);
        const Y0=max(0,floor(min(y,v)-b)),Y1=min(size-1,max(y,v)+b);
        const l=max(.00001,dx*dx+dy*dy);
        for(let j=Y0;j<=Y1;j++)for(let h=X0;h<=X1;h++){
          const t=max(0,min(1,((h-x)*dx+(j-y)*dy)/l));
          const radius=mix(r,R,t),dist=hypot(h-x-t*dx,j-y-t*dy);
          const f=max(0,min(1,.531+(radius-dist)/(.937+.273*radius)));
          const id=4*(j*size+h)+index;
          data[id]=max(data[id],strength*(1.-k*.194)*f*255);
        }
        x=u;y=v;r=R;
      }
    }
    drawGraph(fan,index,draw);
  }
  return data;
}
