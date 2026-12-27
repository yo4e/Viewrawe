import * as T from '../../vendor/three.module.js';
import {tau,rnd} from '../forms.js';
const {sin,cos,pow,sign,sqrt}=Math;
const bell=x=>sign(x)*pow(Math.abs(x),.759);

// Exposed parts only. A knot in the foundation contributes two trimmed
// ends. The hidden turn around the warp is below the opaque backing.
// x,z measure transverse displacement from the root, y is axial length.
export function doubleKnot(sides){
  const P=[],Q=[],I=[];
  for(const hand of [-1,1]){
    let last=-1;
    for(const [h,r,s] of [[.044,.49,.16],[.641,.832,.32],[.876,.987,.62],[.979,.928,.976],[1.016,.589,1.]]){
      const start=P.length/3;
      for(let j=0;j<sides;j++){
        const angle=tau*j/sides;
        const x=bell(cos(angle))*r,z=bell(sin(angle))*r;
        P.push(x,h,z);Q.push(hand,s,0);
        if(last!==-1){
          const k=(j+1)%sides;
          I.push(last+j,start+j,start+k,last+j,start+k,last+k);
        }
      }
      last=start;
    }
    const j=P.length/3;
    P.push(0,1.053,0);Q.push(hand,1.,0);
    for(let k=0;k<sides;k++)I.push(last+k,j,last+(k+1)%sides);
  }
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('clump',new T.Float32BufferAttribute(Q,3));
  g.setIndex(I);
  g.computeVertexNormals();
  return g;
}

export function tips(count){
  const P=[],Q=[],F=[],I=[];
  const random=rnd(82859);
  for(let h=0;h<count;h++){
    const a=tau*random(),r=sqrt(random());
    const x=bell(cos(a))*r,z=bell(sin(a))*r;
    const bend=random()-.5,seed=random(),loose=random()**12;
    const height=1.+.27*random()+.428*loose;
    const k=P.length/3;
    for(let i=0;i<=3;i++){
      const t=i/3;
      for(const side of [-1,1]){
        P.push(x,.62+(height-.62)*t,z);
        Q.push(h%2?1:-1,t,h);
        F.push(side,bend,seed);
      }
      const j=k+i*2;
      if(i<3)I.push(j,j+1,j+2,j+1,j+3,j+2);
    }
  }
  const g=new T.BufferGeometry();
  for(const [name,a] of [['position',P],['clump',Q],['loosen',F]])
    g.setAttribute(name,new T.Float32BufferAttribute(a,3));
  g.setIndex(I);return g;
}
