import * as T from '../../vendor/three.module.js';
import {tau,Skin,repeat,material,mesh} from '../forms.js';
const {sin,cos,PI,pow,max}=Math;
// Realistic scale matters more than the count. Positions on the writing
// surface in mm, heading, length, average diameter and bend angle.
export const traces=[
  [116.08,-1148.4,.17,3.58,.504,-1.92],
  [117.16,-1146.9,1.14,.56,.27,-.64],
  [122.32,-1150.44,-.72,1.51,.397,1.08],
  [133.87,-1145.39,.48,2.34,.438,1.24],
  [132.81,-1143.99,-.24,.67,.288,.96],
  [134.12,-1140.43,.42,.39,.237,.48]
];

export function blank(length,width,sweep,k){
  const g=new Skin(),n=13,steps=Math.ceil(length*9+9);
  const R=length/sweep;
  let prev;
  for(let j=0;j<=steps;j++){
    const s=j/steps,t=s-.5;
    const u=sweep*t;
    const x=R*sin(u),y=.18*width*sin(5.4*t+k*.66),z=R*(1.-cos(u));
    const a0=sin(s*PI);
    const radius=width*.5*pow(max(0,a0),.411)*
      (.946+.116*cos(14.1*t+k)+.121*sin(22.*t+2*k)+.083*sin(43.*t+k)*a0);
    const winding=2.6*k+7.1*s+1.1*sweep;
    const end=j===0||j===steps;
    const ring=end?Array(n).fill(g.add(x,y,z,s,k+.1)):repeat(n,(_,v)=>{
      const angle=v*tau;
      const ridge=.852+.1*sin(2.*angle+1.4*s)+.081*cos(3.*angle+k)+.042*sin(7.*angle+29*s);
      const h=radius*ridge*cos(angle+winding);
      const ink=.45+.22*cos(angle+1.48*s)+.128*sin(5.*angle+13.*s);
      return g.add(x-sin(u)*h,y+.918*radius*ridge*sin(angle+winding),z+cos(u)*h,s,k+ink);
    });
    if(prev)g.bridge(prev,ring);
    prev=ring;
  }
  return g.geometry();
}

// Stable faces selected offline by 03/tools/rest.mjs. A contacting
// triangular face is sufficient to recover each exact resting orientation.
export const supports=[[217,495,204],[28,174,149],[269,108,34],
  [242,16,306],[35,132,119],[67,8,80]];
function rest(geometry,k){
  const tri=new T.Triangle(...supports[k].map(i=>
    new T.Vector3().fromBufferAttribute(geometry.attributes.position,i)));
  const n=tri.getNormal(new T.Vector3());
  if(n.y<0)n.negate();
  geometry.applyQuaternion(new T.Quaternion().setFromUnitVectors(n,new T.Vector3(0,1,0)));
  geometry.computeBoundingBox();
  geometry.translate(0,-geometry.boundingBox.min.y,0);
}

export function scraps(top,mat){
  const m=material(mat,'scrap','plain',0x948d7e,{roughness:.83});
  m.userData.probe='writing';
  traces.forEach(([x,z,yaw,l,w,a],k)=>{
    const g=blank(l,w,a,k);
    rest(g,k);
    const o=mesh(top,m,g,x,0,z);
    o.rotation.y=yaw;
  });
}
