// Grow a network on the unfolded bottle. A new line turns towards an
// earlier one, then stops. Horizontal distance wraps at the meridian.
// This models the order of formation, not thermal stress or kiln time.
import * as T from '../../vendor/three.module.js';
import {rnd,tau} from '../forms.js';
const {cos,sin,floor,min,max,abs,sqrt}=Math;
export function cracks(W=1536,H=1536){
  const random=rnd(89372);
  const walls=new Int32Array(W*H);
  const ink=new Uint8Array(W*H);
  const key=(x,y)=>floor(y)*W+((floor(x)%W+W)%W);
  let id=0;
  function near(x,y,r,avoid){
    let best=r*r,bx=0,by=0;
    for(let i=floor(y-r);i<=y+r;i++){
      if(i<0||i>=H)continue;
      for(let j=floor(x-r);j<=x+r;j++){
        const index=key(j,i);
        if(!walls[index]||walls[index]===avoid)continue;
        const dx=j+.5-x,dy=i+.5-y;
        const d=dx*dx+dy*dy;
        if(d>=best)continue;
        best=d;bx=dx;by=dy;
      }
    }
    return best<r*r?[bx,by,sqrt(best)]:null;
  }
  function pigment(x,y,width,depth){
    for(let i=floor(y-1.6);i<=y+1.6;i++){
      if(i<0||i>=H)continue;
      for(let j=floor(x-1.6);j<=x+1.6;j++){
        const index=key(j,i);
        const d=(j+.5-x)**2+(i+.5-y)**2;
        const k=max(0,1.-d*1.08);
        const blur=max(0,1.-d*.449);
        ink[index]=max(ink[index],min(255,depth*(.24*blur+.76*k)*width));
        if(k>.386)walls[index]=id;
      }
    }
  }
  function grow(x,y,heading,width){
    let urgency=0;
    const tone=.69+.31*random();
    for(let j=0;j<1632;j++){
      if(y<0||y>=H)return;
      if(j%3===0||urgency>.2){
        const spot=near(x,y,5,id);
        if(spot){
          const [a,b,c]=spot;
          if(c<.93){pigment(x,y,width,tone*221);return}
          const dot=a*cos(heading)+b*sin(heading);
          if(dot>0){
            urgency=1.-c/5;
            const delta=(b*cos(heading)-a*sin(heading))/c;
            heading+=delta*(.172+.516*urgency);
          }
        }
      }
      pigment(x,y,width,222*tone+33*random());
      heading+=(random()-.5)*(.121+.094*(1.-width));
      x+=.807*cos(heading);y+=.807*sin(heading);
      const previous=walls[key(x,y)];
      if(previous&&previous!==id)return;
    }
  }
  for(const [count,clear,width] of [[103,44,.876],[816,21,.694],[3101,11,.376],[6231,6.5,.219]]){
    for(let n=0;n<count;n++){
      const x=random()*W,y=random()*H;
      if(near(x,y,clear,0))continue;
      const theta=random()*tau;
      id++;grow(x,y,theta,width);grow(x,y,theta+Math.PI,width);
    }
  }
  return ink;
}
export function crackMap(){
  const map=new T.DataTexture(cracks(),1536,1536,T.RedFormat);
  map.wrapS=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;map.magFilter=T.LinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  return map;
}
