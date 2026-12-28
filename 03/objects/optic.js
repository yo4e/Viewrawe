// Small, positive-power reading lenses. Cut each sphere to the same
// outline as the metal channel in panto.js. Dimensions are in mm.
import {Skin,group,mesh,material,tau,repeat,mix} from '../forms.js';
import {brassSet} from './lamp.js';
import {segments as n,front,back,outline,rim} from './panto.js';
import {pitch,cushion} from './nose.js';
import {temple} from './temple.js';
export {rim};
const {sqrt}=Math;
export function lens(){
  const s=new Skin();
  let prev;
  function next(ring){
    if(prev)s.bridge(prev,ring);prev=ring;
  }
  next(Array(n).fill(s.add(0,back(0),0,0,1)));
  for(let i=1;i<=17;i++)next(repeat(n,(_,t)=>{
    const [x,z]=outline(t*tau),f=i/17,r=Math.hypot(x,z)*f;
    return s.add(x*f,back(r),z*f,f,1);
  }));
  for(const v of [.025,.975])next(repeat(n,(_,t)=>{
    const [x,z]=outline(t*tau),r=Math.hypot(x,z);
    return s.add(x*1.00085,mix(back(r),front(r),v),z*1.00085,1,.5);
  }));
  for(let i=17;i>0;i--)next(repeat(n,(_,t)=>{
    const [x,z]=outline(t*tau),f=i/17,r=Math.hypot(x,z)*f;
    return s.add(x*f,front(r),z*f,f,0);
  }));
  next(Array(n).fill(s.add(0,front(0),0,0,0)));
  const g=s.geometry(),p=g.attributes.position,N=g.attributes.normal,uv=g.attributes.uv;
  for(let i=0;i<p.count;i++){
    if(uv.getY(i)===.5)continue;
    const behind=uv.getY(i)>0;
    const radius=behind?-170:100;
    const x=p.getX(i)*1000/radius,z=p.getZ(i)*1000/radius;
    N.setXYZ(i,x,(behind?-1:1)*sqrt(1-x*x-z*z),z);
  }
  return g;
}


export function spectacles(g,mat,fold=true){
  const metal=brassSet(mat),fix=brassSet(mat);
  const channel=material(mat,'optical','metal',0xdbae65,{metalness:.88,roughness:.263});
  const tortoise=material(mat,'acetate','plain',0x512e18,{roughness:.232});
  const silicone=material(mat,'pad','plain',0xdaa874,{roughness:.398});
  const frontMount=group(g,'Rims',0,11.84,0);
  frontMount.rotation.x=pitch;
  const lensGeometry=lens();
  mesh(frontMount,channel,rim());
  channel.userData.inFront=true;
  for(const sign of [-1,1]){
    const frame=group(frontMount,'Eyewire',33*sign,0,0,-.059*sign);
    const glass=material(mat,'reader','plain',0x111819,{
      roughness:.076,transparent:true,depthWrite:false,opacity:1});
    Object.assign(glass.userData,{reflector:'reader',inFront:true});
    mesh(frame,glass,lensGeometry);
    cushion(g,fix,silicone,sign);
    temple(g,sign,metal,tortoise,fold);
  }
}
