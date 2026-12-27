// Thrown stoneware. The pulled handle and body are one oriented surface
// of genus one, including the recessed bottom, foot and interior.
import {fair} from './fair.js';
import {coaster} from './cork.js';
import {capillary} from './capillary.js';
import * as T from '../../vendor/three.module.js';
import {Skin,tau,repeat,mix,smooth,rnd,mesh,material} from '../forms.js';
const {sin,cos,abs,exp,pow,max,min,sqrt,PI}=Math;
const sides=224,half=11,arc=half*8;
const da=tau/sides;
const high=74,low=30;
const coffeeY=79.53;
function throwRadius(y,a){
  const z=y-17,t=z/70;
  // Slightly open belly with shallow, helical throwing marks.
  const wave=sin(a*3+.47)+sin(7*a+y*.097)*.34;
  return 39.7+4.48*t+2.83*sin(t*PI)+.078*sin(z*1.1+wave*.19)
    +.047*cos(z*1.83+wave*.5)+.092*sin(z*.48+a+.19*sin(3*a))+.08*sin(2*a+z*.21);
}
function wander(y,a){
  return .155*sin(5*a+y*.04)+.258*cos(3*a+y*.02)+.16*sin(2*a-y*.06)+.039*sin(11*a-y*.04);
}
function lip(a){return .39*sin(2*a+.19)+.226*sin(3*a)+.099*cos(6*a-.38)}
function radiusAt(y,a){return throwRadius(y,a)+wander(y,a)}
function outer(y,a){
  const r=radiusAt(y,a);
  return [r*cos(a),y,r*sin(a),1,0];
}
function wall(y,a){
  return 40.65-.069*(y-coffeeY)+.036*sin(y*1.74+a)+wander(y,a);
}
export function body(refine=true){
  const skin=new Skin(),rows=new Map();
  const wrap=i=>(i+sides)%sides;
  let prev;
  function join(row){
    if(prev)skin.bridge(prev,row);
    prev=row;
  }
  function pole(y,amount){
    join(Array(sides).fill(skin.add(0,y,0,amount,0)));
  }
  function course(fn){
    join(repeat(sides,i=>skin.add(...fn(i*da))));
  }
  pole(7.3,0);
  for(const [r,y,t=0,d=0] of [
    [17,7.3],[25,7.19],[26,7.13],[26.8,6.98],[27.2,6.75],[27.48,6.34],
    [27.59,5.45],[27.79,5.08],[28.06,4.88],[28.42,4.85],[29.78,4.85],
    [30.08,4.92],[30.31,5.14],[30.55,5.98],[30.75,6.36],[31.27,6.63],
    [32.7,6.91],[33.6,7.19],[34.53,7.59],[35.54,8.25],
    [36.49,9.23,0,.2],[37.05,9.98,0,.54],[37.46,10.62,0,.84],
    [37.65,10.99,0,1],[37.79,11.12,.12,1],[38.02,11.2,.56,1],
    [38.18,11.36,.95,1],[38.28,11.65,1,1],[38.38,12.06,1,.92],
    [38.52,12.64,1,.79],[38.7,13.38,1,.54],[39.06,14.8,1,.29],[39.34,15.92,1,.09]
  ])course(a=>{
    const ripple=.69*sin(3*a)+.52*cos(a+.4)+.19*sin(7*a)+.124*cos(19*a)+.062*cos(41*a)
      -1.07*pow(.5+.5*cos(5*a+1.3),17);
    const yy=y+d*ripple;
    const rr=r+smooth((r-13)/22)*wander(y,a)+.34*d*ripple;
    return [rr*cos(a),yy,rr*sin(a),t,d*.37];
  });
  // Open two square collars in the parametric body. Their boundary rings
  // are also used as the first rings of the pulled clay.
  for(let y=17;y<=86;y++){
    const interior=abs(y-high)<half||abs(y-low)<half;
    const row=repeat(sides,i=>{
      if(interior&&min(i,sides-i)<half)return -1;
      return skin.add(...outer(y,i*da));
    });
    for(let i=0;i<sides;i++){
      const j=wrap(i+1);
      if(min(prev[i],row[i],prev[j],row[j])<0)continue;
      skin.quad(prev[i],row[i],row[j],prev[j]);
    }
    prev=row;rows.set(y,row);
  }
  const attachments=[];
  for(const cy of [high,low]){
    const sign=cy===high?1:-1;
    const edge=repeat(arc,(i,t)=>{
      const sector=Math.floor(i/half),s=i%half;
      const zs=[0,half,half,half,0,-half,-half,-half,0];
      const z=zs[sector]+(zs[sector+1]-zs[sector])*s/half;
      const k=(sector+2)%8;
      const y=sign*(zs[k]+(zs[k+1]-zs[k])*s/half);
      return {angle:z*da,y:y+cy,id:rows.get(y+cy)[wrap(z)],b:t*tau};
    });
    let old=edge.map(e=>e.id);
    function layer(fn){
      const next=edge.map(fn);
      skin.bridge(old,next,sign>0);old=next;
    }
    const rim=e=>{
      const {b}=e;
      const z=(cy===high?11.68:10.94)*sin(b)*(1+.05*cos(b));
      return [Math.asin(z/radiusAt(cy,0)),cy+sign*(9.6*cos(b)+.36*sin(b*2))];
    };
    for(const f of [.35,.72,1])layer(e=>{
      const [a,y]=rim(e);
      return skin.add(...outer(mix(e.y,y,f),mix(e.angle,a,f)));
    });
    // A squeezed coil. Use a cubic between tangencies on the wheel-thrown
    // wall and at the beginning of the pulled strap. V encodes pooling.
    for(let j=1;j<=12;j++)layer(e=>{
      const [a,y]=rim(e),f=j/12,g=1-f,b=e.b;
      const p=outer(y,a);
      const c=outer(mix(y,cy,.365),a*.73);
      const height=cy===high?5.77:5.26;
      const q=[cy===high?50.7:48.7,cy+sign*(height*cos(b)+.19*sin(b*2)),(cy===high?8.34:7.45)*sin(b)];
      const mid=[q[0]-(cy===high?4.83:4.54),q[1],q[2]];
      const pos=q.map((x,k)=>p[k]*g*g*g+3*c[k]*f*g*g+3*mid[k]*f*f*g+x*f*f*f);
      return skin.add(...pos,1,.76*sin(PI*f));
    });
    attachments.push(old);
  }
  const spine=new T.CatmullRomCurve3([
    [50.7,74,0],[55.1,74,0],[61.5,73.56,.27],[68.51,70.6,.47],
    [72.74,65.43,.39],[74.02,58.74,.31],[72.05,50.23,.14],[67.31,42.07,.02],
    [61.41,35.24,-.16],[55.19,31.45,-.15],[51.55,30.31,-.03],[48.7,30,0]
  ].map(p=>new T.Vector3(...p)));
  let old=attachments[0];
  for(let j=1;j<92;j++){
    const f=j/92,q=spine.getPointAt(f),d=spine.getTangentAt(f);
    const ring=repeat(arc,(i,t)=>{
      const b=t*tau;
      const lift=sin(f*PI);
      const yy=(mix(5.77,5.26,f)-.87*lift+.13*sin(f*tau))*cos(b)+.19*sin(b*2)
        -.38*lift*exp(-10*sin(b)**2)*max(cos(b),0);
      const z=(mix(8.34,7.45,f)-.74*lift+.20*sin(2*tau*f))*sin(b);
      return skin.add(q.x-d.y*yy,q.y+d.x*yy,q.z+z,1,0);
    });
    skin.bridge(old,ring,true);old=ring;
  }
  skin.bridge(old,attachments[1],true);
  course(a=>[radiusAt(87,a)*cos(a),87+.43*lip(a),radiusAt(87,a)*sin(a),1,0]);
  for(const [r,y,v] of [
    [44.31,87.65,0],[44.34,88.32,-.13],[44.25,88.99,-.29],[44.08,89.56,-.59],
    [43.82,90.1,-.81],[43.43,90.55,-.96],[42.91,90.83,-1],[42.35,90.97,-1],
    [41.85,90.98,-1],[41.28,90.88,-.94],[40.89,90.69,-.86],[40.55,90.38,-.63],
    [40.27,89.94,-.39],[40.09,89.45,-.16],[40,88.86,-.03],[39.98,88.17,0]
  ])course(a=>{
    const rr=r+wander(y,a);
    return [rr*cos(a),y+lip(a)*smooth((y-85)/3.5),rr*sin(a),1,v];
  });
  for(let y=87.5;y>=74;y-=.5)course(a=>{
    const r=wall(y,a);
    return [r*cos(a),y+lip(a)*smooth((y-83)/5),r*sin(a),1,0];
  });
  for(const [r,y] of [[41.18,70],[41.46,59],[41.23,52],[40.65,44],[39.36,35],
    [37.39,24],[35.77,19],[34,16.4],[31,14.4],[27,13],[20,12.3],[12,12]])course(a=>{
    const rr=r+wander(y,a);
    return [rr*cos(a),y,rr*sin(a),1,0];
  });
  pole(12,1);
  if(!refine)return skin.geometry();
  return fair(skin,(x,y,z)=>{
    const r=Math.hypot(x,z);
    const outside=smooth((r-41.5)/1.5);
    const top=smooth((y-83.04)/3.34);
    const foot=smooth((r-31.5)/2.16)*smooth((21-y)/4);
    const extent=max(smooth((x-46)/4),smooth((14.5-min(abs(y-low),abs(y-high)))/3.5));
    const roots=extent*smooth((x-34)/4)*smooth((17-abs(z))/4)*max(outside,smooth((53-y)/5));
    return max(top,foot,roots);
  }).geometry();
}

// Capillary rise toward the actual inner profile, not a circular disc.
// The flat centre reflects the scene. Microlenses meet the meniscus at
// the same height function used by the liquid.
export const wet=capillary();
const {rise}=wet;
export function wetRadius(a){
  const y=coffeeY+rise(0),f=2*y%1,y0=y-f/2;
  return mix(wall(y0,a),wall(y0+.5,a),f);
}
export function frothWidth(a){
  const hill=(p,m)=>pow(max(0,cos(a-p)),m);
  const w=.54+3.82*hill(-.48,12)+4.49*hill(3.61,7)+1.86*hill(2.54,140)+.65*hill(.14,36);
  return max(.02,w*(.92+.092*sin(a*31+.57*sin(12*a))+.118*cos(19*a)+.068*sin(49*a))+.4*sin(11*a+.19)+.19*sin(67*a));
}
export function caps(){
  const random=rnd(1937),all=[];
  // A few larger spheres seed irregular clusters. Reject overlaps in the
  // horizontal projection, including neighbouring drops on the steep lip.
  for(let j=0;j<4700;j++){
    const n=all.length;
    if(n>=675)break;
    const chance=random(),a=chance<.39?-.48+(random()+random()-1)*.78:
      chance<.68?3.61+(random()+random()-1)*.758:random()*tau;
    const w=frothWidth(a);
    const r=.079+(.765*pow(random(),3)+.062*random())*(n<60?1:n<202?.56:.264);
    let d=.64+r+pow(random(),1.44)*max(.04,w-1.26*r);
    if(random()<.062)d+=random()*1.652;
    if(d+r>w+1.98||w<.85&&random()<.88)continue;
    const R=wetRadius(a)-d,x=R*cos(a),z=R*sin(a);
    if(all.some(o=>(o.x-x)**2+(o.z-z)**2<(o.r+r+.008)**2))continue;
    const lift=.46+.391*random();
    all.push({x,z,d,r,lift});
  }
  return all;
}
function brew(g,mat){
  const liquid=material(mat,'brew','plain',0x301607,{roughness:.072},0x241106);
  liquid.userData.reflector='coffee';
  const pool=new Skin();
  let prev;
  const rings=[-.045,0];
  for(let d=0;d<39.7;)rings.push(d+=min(1.6,.044+.094*d));
  for(const d of rings){
    if(d>=40.45)continue;
    const ring=repeat(sides,i=>{
      const a=i*da,y=coffeeY+rise(d),r=mix(wetRadius(a),wet.R,smooth((d-28)/10))-d;
      return pool.add(cos(a)*r,y,sin(a)*r,d,frothWidth(a));
    });
    if(prev)pool.bridge(prev,ring);
    prev=ring;
  }
  pool.bridge(prev,Array(sides).fill(pool.add(0,coffeeY,0,wet.R,0)));
  const water=pool.geometry(),N=water.attributes.normal,P=water.attributes.position;
  for(let i=0;i<P.count-1;i++){
    const d=pool.uv[2*i];
    const a=da*(i%sides);
    // The derivative of distance from the irregular line of contact
    // has a small azimuthal component. Preserve it in specular reflection.
    const rho=(wetRadius(a+.001)-wetRadius(a-.001))/.002;
    const z=rho/Math.max(1,wetRadius(a)-d)*(1-smooth((d-28)/10));
    const s=wet.sine(d),k=1/sqrt(1+s*s*z*z);
    N.setXYZ(i,-s*k*(cos(a)+z*sin(a)),k*sqrt(1-s*s),-s*k*(sin(a)-z*cos(a)));
  }
  N.setXYZ(P.count-1,0,1,0);
  mesh(g,liquid,water);
  const film=material(mat,'bubble','plain',0x8f5024,{roughness:.085});
  film.userData.reflector='coffee';
  const foam=new Skin();
  for(const {x,z,d,r,lift} of caps()){
    const n=r>.42?20:r>.24?12:r>.135?9:7;
    const count=r>.42?8:r>.24?5:r>.135?4:3;
    const sphere=r*(1+lift*lift)/(2*lift),sweep=Math.asin(r/sphere);
    let old;
    for(let k=0;k<count;k++){
      const v=k/count,b=(1-v)*sweep,rr=sphere*sin(b);
      const ring=repeat(n,(_,t)=>{
        const u=x+rr*cos(t*tau),w=z+rr*sin(t*tau);
        const depth=wetRadius(Math.atan2(w,u))-Math.hypot(u,w);
        const y=rise(depth)+sphere*(cos(b)-cos(sweep));
        return foam.add(u,coffeeY+y-.018,w,v,r);
      });
      if(old)foam.bridge(old,ring);
      old=ring;
    }
    foam.bridge(old,Array(n).fill(foam.add(x,coffeeY+rise(d)+r*lift-.018,z,1,r)));
  }
  foam.attach(g,film);
}
export function kiln(g,mat){
  mesh(g,material(mat,'stoneware','plain',0xffffff,{roughness:.22},0xabc3b6),body());
  const cork=material(mat,'cork','plain',0xffffff,{roughness:.84},0xb78958);
  mesh(g,cork,coaster());
  brew(g,mat);
}
