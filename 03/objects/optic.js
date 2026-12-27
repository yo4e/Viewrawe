// Small, positive-power reading lenses. Radii and centre thickness in mm.
// Their noncircular outline is cut from the same pair of spheres as the
// transmitted ray uses in shaders/optic.js.
import * as T from '../../vendor/three.module.js';
import {Skin,group,mesh,material,tau,repeat,mix,smooth} from '../forms.js';
import {soften,join,cylinder,strand,block,plate} from '../mill.js';
import {brassSet} from './lamp.js';
const {sin,cos,sqrt,PI,abs}=Math;
const n=112;
const front=r=>2.95+sqrt(100**2-r*r)-100;
const back=r=>.4+sqrt(170**2-r*r)-170;
function outline(a){
  const z=sin(a);
  return [25.43*cos(a)*(1-.054*z),21.04*z*(1-.128*z)];
}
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

export function rim(){
  const s=new Skin(),rows=[];
  // A brass channel wraps around both faces. The lip sits just in front
  // of the cut edge; the opening itself follows the panto contour.
  for(const [dr,gap,lip] of [
    [.024,0,.04],[-.164,0,-.022],[-.217,0,-.101],[-.194,0,-.187],
    [-.088,0,-.276],[.21,0,-.322],[.68,0,-.325],[.965,0,-.26],[1.136,0,-.082],
    [1.21,.08,.011],[1.23,.34,0],[1.177,.47,0],[1.17,.54,0],[1.23,.71,0],
    [1.217,.923,0],[1.125,1,.109],[.964,1,.254],[.724,1,.316],[.192,1,.327],
    [-.094,1,.307],[-.23,1,.237],[-.273,1,.157],[-.232,1,.079],[-.143,1,.036],[.024,1,-.016]
  ]){
    rows.push(repeat(n,(_,t)=>{
      const a=t*tau,[x,z]=outline(a);
      const [X,Z]=outline(a-.0001),[U,V]=outline(a+.0001);
      const scale=dr/Math.hypot(V-Z,U-X);
      const r=Math.hypot(x,z),y=mix(back(r),front(r),gap)+lip;
      return s.add(x+scale*(V-Z),y,z-scale*(U-X),gap,dr);
    }));
  }
  join(s,rows);s.bridge(rows.at(-1),rows[0]);
  return soften(s.geometry());
}

function arm(g,sign,metal,acetate){
  const {brass,aged,clean}=metal;
  const s=sign;
  const p=group(g,'Folded temple',62*s,7.92,-6.395);
  // Three barrel knuckles and a screw. The hinge pin is parallel to the
  // lens' local vertical axis; the folded pieces rest under the rims.
  for(const j of [-1,0,1]){
    const tube=cylinder(p,j?brass:aged,0,0,1.633*j,1.55,1.586,26);
    tube.rotation.x=PI/2;
  }
  const pin=cylinder(p,clean,0,0,2.571,1.24,.294,25);
  pin.rotation.x=PI/2;
  block(p,aged,0,0,2.728,1.69,.18,.056,.024).rotation.z=.47;
  const path=[[62*s,7.51,-6.3],[61.98*s,5.84,-6.11],[59.5*s,3.91,-5.64],
    [53.14*s,3.17,-4.97],[37*s,2.72,-3.26+2.9*s],[20*s,2.41,-1.63+6.1*s],
    [2*s,2.27,.14+s*8.5],[-17*s,2.16,2.58+s*11.5]];
  strand(g,brass,.819,path,44,12);
  const end=[path.at(-2),path.at(-1),[-33*s,2.01,4.47+s*13.8],
    [-43*s,1.816,5.84+s*15.6],[-52*s,1.744,6+s*18.9],
    [-60*s,1.742,6.35+s*23.76],[-65*s,1.742,6.92+s*28.05]];
  const curve=new T.CatmullRomCurve3(end.map(v=>new T.Vector3(...v)));
  const skin=new Skin();
  const start=.132;
  const band=curve.getPoint(start-.002),axis=curve.getTangent(start);
  const collar=cylinder(g,clean,band.x,band.y,band.z,1.124,.594,22);
  collar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),axis);
  const rings=[];
  for(const v of [start,start+.001,start+.005,start+.012,...repeat(26,(_,t)=>mix(start+.02,.97,t)),.97,.983,.993]){
    const p=curve.getPoint(v),d=curve.getTangent(v);
    const dist=smooth((v-.554)/.23);
    const size=(.74+.26*smooth((v-start)/.013))*(1-.54*smooth((v-.969)/.035));
    const y=(1.31+.432*dist)*size,z=(1.38+1.373*dist)*size;
    rings.push(repeat(18,(_,t)=>{
      const a=t*tau;
      return skin.add(p.x-d.z*z*sin(a),p.y+y*cos(a),p.z+d.x*z*sin(a),v,cos(a));
    }));
  }
  const a=curve.getPoint(start),b=curve.getPoint(1);
  rings.unshift(Array(18).fill(skin.add(a.x,a.y,a.z,start,0)));
  rings.push(Array(18).fill(skin.add(b.x,b.y,b.z,1,0)));
  join(skin,rings,true);mesh(g,acetate,soften(skin.geometry()));
}

export function spectacles(g,mat){
  const metal=brassSet(mat),temple=brassSet(mat),fix=brassSet(mat);
  const {clean,brass,aged}=metal;
  const channel=material(mat,'optical','metal',0xdbae65,{metalness:.88,roughness:.263});
  const tortoise=material(mat,'acetate','plain',0x512e18,{roughness:.232});
  const silicone=material(mat,'pad','plain',0xdaa874,{roughness:.398});
  const frontMount=group(g,'Rims',0,11.84,0);
  frontMount.rotation.x=.111;
  const lensGeometry=lens(),rimGeometry=rim();
  for(const sign of [-1,1]){
    const frame=group(frontMount,'Eyewire',33*sign,0,0,-.059*sign);
    const glass=material(mat,'reader','plain',0x111819,{
      roughness:.076,transparent:true,depthWrite:false,opacity:1});
    glass.userData.reflector='reader';
    mesh(frame,glass,lensGeometry);
    mesh(frame,channel,rimGeometry);
    const blockX=sign*26.97;
    plate(frame,brass,blockX,-2.61,-7.71,6.18,2.7,4.89,.96,.52);
    block(frame,aged,28.36*sign,-3.12,-7.69,2.98,3.92,4.71,.607);
    cylinder(frame,aged,26.98*sign,.11,-7.71,1.32,.37,21);
    cylinder(frame,clean,26.98*sign,.338,-7.71,1.079,.156,24);
    block(frame,aged,26.98*sign,.426,-7.71,1.59,.031,.214).rotation.y=.51;
    strand(frame,fix.clean,.614,[[-25.56*sign,0,-2.25],[-26.97*sign,-1.41,-2.52],
      [-26.71*sign,-5.32,-2.16],[-24.42*sign,-7.35,-.57],[-21.26*sign,-8.13,1.19]],22);
    const pad=group(frame,'Nose pad',-22.43*sign,-9.688,.95,-.22*sign);
    pad.rotation.z=-sign*.74;
    const o=mesh(pad,silicone,new T.SphereGeometry(.001,26,16));
    o.scale.set(2.88,1.21,5.639);
    plate(pad,fix.brass,0,.89,0,3.68,.67,6.48,1.76,.272);
    cylinder(pad,fix.aged,0,1.69,0,.79,.51,18);
    // Cast the small solder saddle onto the inward edge of the channel.
    const joiner=mesh(frontMount,brass,new T.SphereGeometry(.001,22,12),8.71*sign,-.173,-8.51);
    joiner.scale.set(1.203,1.275,1.98);
    joiner.rotation.y=-sign*.328;
    arm(g,sign,temple,tortoise);
  }
  strand(frontMount,brass,1.164,[
    [-9.38,-.53,-8.08],[-7.31,.286,-8.77],[-5.09,.831,-10.14],
    [-2.67,1.14,-11.77],[0,1.238,-12.19],[2.67,1.14,-11.77],
    [5.09,.831,-10.14],[7.31,.286,-8.77],[9.38,-.53,-8.08]
  ],49,18);
  frontMount.traverse(o=>{if(o.isMesh&&o.parent.name!=='Nose pad'&&o.material!==fix.clean)o.material.userData.inFront=true});
}
