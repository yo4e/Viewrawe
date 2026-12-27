import * as T from '../../vendor/three.module.js';
import {Skin,mesh,turn,repeat,smooth} from '../forms.js';
import {cord} from '../cord.js';
import {soften} from '../mill.js';
import {pillow,bell} from './tailor.js';
const {abs,PI,hypot,sin,cos,atan2,pow,max,min}=Math;
export const topHalf=75,deckZ=80;
export function seat(x,h,z){
  const u=x/282,v=z/327,up=smooth((h+12)/86);
  const corners=bell((abs(x)-237)/43)*bell((z-216)/84);
  const edge=bell((z-282)/42);
  const pinch=edge*(5.73*bell((x-163-.433*(z-282))/9.447)+2.954*bell((x-211+.31*(z-277))/6.63)
    +4.61*bell((x+129+.35*(z-283))/7.63)+3.14*bell((x+233+.69*(z-288))/11.8));
  const stretch=3.78*bell((z-200+.81*(abs(x)-217))/14.14)+3.71*bell((z-185+.49*(abs(x)-210))/5.477);
  const gathered=bell((abs(x)-257)/40)*(4.773*bell((z-51+.72*(x-258))/12.13)
    +2.128*bell((z-67+.718*(x-253))/7.819)+4.321*bell((z+114-.67*(x-242))/11.2));
  const dent=5.363*bell((x+23)/156)*bell((z-94)/174);
  const loft=19.88*(1-u*u)*(1-v*v)-dent-2.61*corners-stretch*corners-pinch-gathered;
  const body=(1-up)*bell(h/68)*bell((abs(x)-232)/94);
  const along=sin(.083*x+.037*z)+.435*sin(.216*x-.072*z);
  const X=x*(1+.005*cos(z*.022))-.0137*x*bell((h-5)/42);
  const Y=366.4+h+9.63*v+up*loft+up*edge*.94*along+1.78*body;
  const Z=deckZ+z+10.91*v*(1-u*u)+.9*bell(h/77)*edge*along;
  return [X,Y,Z,min(1.,.118*pinch+.076*gathered+.037*dent+.129*stretch*corners)];
}

export const armHalf=208,armW=82,armR=64,armZ=5,armLength=380;
export const crown=z=>609+243*pow((384-z)/766,3)+10.31*cos(.008*z);
export function arm(sign,x,h,z){
  const f=(armHalf-z)/(2*armHalf),u=x/armW;
  const grips=5.27*bell((h-248+.713*x)/14.61)+3.765*bell((h-266+.553*x)/9.93)
    +4.363*bell((h+151-.35*x)/9.414)+1.613*bell((h+166-.31*x)/5.92);
  const front=bell((h-332)/66);
  const crease=(grips+front*(.383*sin(x*.22+h*.146)+.27*sin(x*.13-h*.217)))*bell((f-.924)/.142);
  const dip=4.16*bell((h-64)/102)*bell((x-11*sign)/29)*f;
  const swell=5.416*sin(PI*f)-crease*.84;
  const X=sign*(351+10.18*f)+x+u*swell+sign*1.8*sin(h*.013)*f;
  const Y=209+f*(crown(h)-209)+(15.76*(1-u*u)+1.31*cos(x*.033+h*.024)-crease)*f-dip;
  const Z=armZ+h+front*(5.24*max(0.,1-u*u)*sin(f*PI)+.883*sin(.082*z+.037*x));
  const pressure=.065*grips+.028*dip+.31*front*bell((abs(u)-.91)/.114);
  return [X,Y,Z,pressure];
}

function rib(g,kit,sign,side){
  const s=new Skin();
  // Continue around the rolled edge, into the welt on the front panel.
  // Return the rear end under the fabric. Never leave a cut tube in air.
  const sample=(h,inset,buried=0)=>{
    const r=armR-inset-buried;
    const theta=5*PI/32;
    const x=side*(armW-armR+cos(theta)*r),z=-armHalf+armR-sin(theta)*r;
    const p=arm(sign,x,h,z);p[0]+=side*.942;p[1]+=.59;
    return {p,n:[side*.88,.45,0],r:2.638*(1+.018*sin(.147*h)),t:h};
  };
  const samples=repeat(103,(i,q)=>{
    const h=-348+i*696/102;
    return sample(h,-2.76*cos(PI*.5*h/348));
  });
  for(const t of [.11,.24,.362,.466,.565,.653,.682]){
    const h=348+32*sin(t),rim=32*(1-cos(t));
    samples.push(sample(h,rim,.83*smooth((t-.49)/.191)));
    samples.unshift(sample(-h,rim,6.344*smooth((t-.33)/.52)));
  }
  cord(s,samples,10);
  mesh(g,kit.cord,soften(s.geometry())).name='Arm welt';
}

const tuftCentre=126,tuftRow=-23;
export const buttonAt=sign=>back(tuftCentre*sign,68,tuftRow);
function strain(x,z){
  const sign=x<0?-1:1;
  const dx=abs(x)-tuftCentre,dz=z-tuftRow;
  const rad=hypot(dx,dz);
  const theta=atan2(dz,dx);
  const kink=sin(rad*.029+sign*.614);
  // Multiple pulls terminate at different radii. Decrease the angular
  // frequency at the very centre to avoid a singular normal at the knot.
  let pleat=0;
  const channels=[[.32,70,10,9.62],[1.19,114,14.4,10.98],[2.22,121,13.7,12.64],
    [3.18,102,11.73,10.2],[4.21,121,14.747,12.261],[5.24,89,14.93,10.328]];
  for(const [phase,length,girth,pull] of channels){
    const d=theta-phase-.139*kink-.153*sin(.52+phase*3.41+sign*.782)-.157*rad/length;
    const across=rad*sin(d),along=rad*cos(d);
    const t=max(.5,along/length);
    const bank=bell((across-girth*.77)/(girth*t))*.29;
    pleat+=(bell(across/(girth*(.27+.633*t)))-bank)*bell(along/length)*smooth((along-7)/22)*pull;
  }
  const dimple=39.71*bell(max(0,rad-9.5)/42.77)+10.61*bell(rad/107.73);
  const rim=3.12*bell((rad-12.87)/3.64);
  const bed=6.113*bell((z-217)/47)*bell((abs(x)-136-.52*(z-213))/10.43)
    +5.67*bell((z+219)/43)*bell((abs(x)-184-.37*(z+196))/7.413)
    +3.23*bell((z+210)/32)*bell((abs(x)-202-.42*(z+207))/9.46)
    +5.414*bell((z-198)/39)*bell((abs(x)-191+.67*(z-193))/8.23);
  return [dimple+pleat+bed+rim,min(1,.015*dimple+.055*pleat+.056*rim+.056*bed)];
}
export function back(x,h,z){
  const u=x/297,v=-z/271,front=smooth((h+18)/81);
  const [pull,shade]=h> -18?strain(x,z):[0,0];
  const loft=43.286*(1-u*u)*(1-v*v);
  const gather=sin(16.13*u+3.72*v)+.714*sin(26.934*u-1.63*v);
  const tight=bell((abs(z)-239)/34);
  const X=x*(1-.0133*v)+1.29*sin(z*.034)*bell((abs(x)-266)/54);
  const Y=690-z+9.*v*(1-u*u)+1.128*gather*pow(v,4);
  const Z=h-237+.2*z+41.7*u*u+front*(loft-pull+1.019*gather*tight)
    -smooth(-h/67)*11.39*(1-u*u)*(1-v*v);
  return [X,Y,Z,shade];
}
function button(g,mat,sign){
  const anchor=buttonAt(sign);
  const boss=turn([[0,-6],[4.79,-6],[5.76,-4],[5.89,.21],[7.45,1.77],
    [10.661,2.236],[11.761,2.773],[12.891,3.911],[13.216,5.071],[13.351,6.63],
    [13.216,7.267],[12.887,7.984],[12.016,8.624],[11.778,8.706],[11.231,8.677],
    [10.96,8.446],[10.446,8.66],[9.09,9.514],[7.36,10.147],[5.63,10.565],[3.87,10.921],
    [2.31,11.047],[.76,11.162],[0,11.18]],48,(r,y,a)=>{
    const pinch=(sin(17*a+sign)+.47*cos(41*a))*.117*bell((y-5)/2.6);
    return [cos(a)*(r+pinch),y,sin(a)*(r+pinch),r,y];
  });
  const o=mesh(g,mat,soften(boss),anchor[0],anchor[1],anchor[2]);
  o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),new T.Vector3(-sign*.033,.187,1).normalize());
  o.name='Covered button';
  return o;
}

export function cushions(g,kit){
  const {face,side,cord:rope}=kit;
  pillow(g,side,rope,'Foot boxing',(x,h,z)=>[
    x,224.56+h+.00131*x+.467*cos(x*.02),z-13+.016*z*cos(.005*x),.05
  ],{width:850,span:802,depth:148,r:54,edge:33,turn:37,nx:29,nz:27,positive:false,gauge:3.234});
  pillow(g,side,rope,'Frame back',(x,h,z)=>{
    const u=x/412,v=-z/377;
    return [x*(1+.0134*v),577-z-22*u**4,h-356+.176*z+52.31*u*u,.06];
  },{width:824,span:754,depth:132,r:68,edge:52,turn:46,negative:true,positive:false,
      nx:34,nz:31,gauge:3.1});
  for(const sign of [-1,1]){
    pillow(g,side,rope,sign<0?'Left arm':'Right arm',(x,h,z)=>arm(sign,x,h,z),
      {width:armW*2,span:armHalf*2,depth:armLength*2,r:armR,edge:32,turn:32,nx:5,nz:23,
       nr:16,wall:65,negative:false,gauge:2.888});
    for(const dir of [-1,1])rib(g,kit,sign,dir);
  }
  pillow(g,face,rope,'Seat cushion',seat,{width:564,span:654,depth:150,r:64,edge:50,turn:48,
    gauge:3.473,nx:48,nz:50,nr:14});
  pillow(g,face,rope,'Back cushion',back,{width:594,span:542,depth:136,r:74,edge:49,turn:48,
    gauge:3.246,nx:104,nz:96,nr:18,angle:.6697});
  for(const sign of [-1,1])button(g,kit.button,sign);
}
