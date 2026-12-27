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

// The petiole feeds one continuous midrib. Its lateral branches approach
// the margin without crossing the outline or running into the opposite side.
export function pinnate(_,index,draw){
  const random=rnd(33729+119*index);
  const xy=(d,t)=>[.837*d,1.856*(t-.5)];
  function bank(t){
    return Math.max(.0001,Math.sin(Math.PI*Math.min(1,t)**.618))**.858*(1.+.159*sin(t*6.17));
  }
  const centre=t=>.0047*sin(t*11.64+index*2.)*sin(t*3.14);
  draw(t=>xy(centre(t),t),83,.0161,.0007,.96);
  for(const sign of [-1,1]){
    const parts=11+index%2;
    const arm=[];
    for(let i=0;i<parts;i++){
      const fraction=i/parts;
      const t=.028+.942*fraction+(random()-.5)*.027;
      const reach=max(.0,1-t)*(.073+fraction*.311)+random()*.053;
      const top=min(.982,t+reach);
      const bend=.0072*(random()-.4);
      const curve=q=>{
        const v=mix(t,top,q*(1.349-.349*q))+.007*sin(q*6.483+i+index)*q+q*bend;
        const d=sign*(q+.026*sin(v*11.35+index)*q)*bank(v);
        return xy(centre(v)+d,v);
      };
      arm.push(curve);
      draw(curve,42,.00633*(1.-.578*fraction),.00069,.629+random()*.16);
      if(i)for(let j=0;j<7;j++){
        const u=.026+.131*j+.031*random();
        const p=arm[i-1](u),q=curve(min(.99,u+.127+random()*.108));
        const x0=arm[i-1](min(1.,u+.139));
        const mid=blend(x0,q,.297);
        const sprout=f=>blend(blend(p,mid,f),blend(mid,q,f),f);
        draw(sprout,12,.00241,.00041,.376);
        for(let b=0;b<3;b++){
          const m=.231+.18*b+random()*.063;
          const a=sprout(m),to=curve(min(1.,u+.084*b));
          draw(f=>blend(a,to,.68*f),4,.0011,.00029,.213);
        }
      }
    }
  }
}
