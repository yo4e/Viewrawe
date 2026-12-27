// A steam-bent crest, seven turned spindles and two continuous back stays.
// Millimetres. -Z is toward the desk. The shell and finish coordinates are
// generated separately so the wood grain follows every change of direction.
import * as T from '../../vendor/three.module.js';
import {material,mesh,repeat,smooth,mix,group} from '../forms.js';
import {cradle,pad,datum,taper} from './saddle.js';
import {stock,workshop,circle} from './bent.js';
import {alloys,slottedScrew,revolving} from './brasses.js';
import {comb,socketAt} from './comb.js';
import {fair} from './turning.js';
import {pressed,disc,spun} from './load.js';
import {path,soften} from '../mill.js';
const {cos,sin,PI,hypot}=Math;
const R=317,aPost=.674;
const crestY=t=>856+18*cos(t/122);
const crest=(x,t,z)=>{
  const a=t/R,r=R+z-.118*x;
  return [sin(a)*r,crestY(t)-x,cos(a)*r-57];
};

const front=(x,y,z,sign)=>{
  const q=(y-23)/362;
  return [sign*(204-16*q)+x,y,-202+33*q+z];
};
const back=(x,y,z,sign)=>{
  const a=sign*(aPost*smooth((y-435)/370)-.061*sin(y*.006));
  const lo=smooth((y-13)/389);
  const hi=smooth((y-530)/287);
  const xx=211-29*lo+6*smooth((y-383)/135)+(R*sin(aPost)-188)*hi;
  const zz=248-37*lo+7.83*smooth((y-295)/96)*(1.-smooth((y-459)/65))+4*sin((y-402)*.011)*smooth((y-402)/109)
    +(R*cos(aPost)-57-215)*hi;
  return [xx*sign+cos(a)*x+sin(a)*z,y,zz+cos(a)*z-sin(a)*x];
};
const rounded=(profile,n=26)=>fair(profile,.024).map(([y,r])=>[y,r?circle(r,n):null]);
function rearShape(){
  const section=path(40,39,10,5);
  return [[20,null],[20,section(7.41)],[26.23,section(6.91)],[27.12,section(6.76)],[28.51,section(6.36)],[31,section(5.81)],...repeat(37,i=>{
    const y=44+i*21;
    const swell=6.06*(1.-smooth(y/388))-.26;
    return [y,section(swell+4.95*smooth((y-528)/297))];
  }),[818,section(5.24)],[821,section(5.74)],[821,null]];
}
function frontShape(){
  return rounded([[19,0],[19,13.65],[25,13.78],[27.16,14.42],[29,14.55],[31,14.39],[34,13.83],
    [35,13.73],[36.4,13.143],[37.76,13.12],[39.51,13.51],[43.13,13.58],
    [72,13.71],[96,14.12],[125,14.65],[149,15.28],[173,15.88],[192,16.08],[199.3,16.074],
    [202,15.817],[203.4,15.39],[204.76,15.74],[206,15.18],[207.5,14.946],[209.63,15.63],
    [211.29,17.13],[213.16,17.487],[214.69,17.012],[216.87,15.113],[219.11,14.653],
    [224.83,14.321],[231.4,14.721],[239.1,15.627],[250.41,17.877],[262.36,19.541],
    [267.31,19.766],[274.65,19.58],[279.76,18.43],[286.93,15.45],[290.14,14.69],
    [293.62,14.39],[297.63,14.68],[300.5,15.78],[302.13,17.46],[303.763,19.17],
    [305.74,19.77],[307.63,19.55],[309.5,18.41],[311.41,16.46],[312.75,16.28],
    [314.11,17.66],[315.49,19.326],[316.93,20.51],[319.81,20.86],[347,20.95],
    [371,20.92],[384.63,20.79],[384.63,0]],72);
}
function shoes(g,a,axis,rear){
  const [x,y,z]=axis(0,3.14,0);
  const pad=mesh(g,a.pad,disc(0,1.974,14.39,x*.061+z*.022),x,y,z);
  pad.name='Felt';
  const r=rear?18.56:15.62;
  const seat=rear?19.994:18.994,well=rear?16.966:14.2;
  const cup=revolving(g,a.shoe,0,0,0,[[0,5.12],[r-1.78,5.12],[r-1,5.26],[r-.2,5.77],[r,6.74],
    [r,9.36],[r-.14,10.04],[r-.71,10.87,.54],[r-.737,11.51,.57],[r-.21,12.17],
    [r-.061,13.58],[r,21.2],[r-.106,22.19],[r-.718,23.01,.74],[r-.66,23.38,.41],
    [r+.053,24.1],[r+.14,25.213],[r-.074,25.88],[r-.49,26.29],[r-.74,26.35,.38],
    [well+.26,26.34,.53],[well+.12,26.21,.68],[well+.08,25.91,.91],
    [well-.112,seat+.18,.96],[well-.239,seat,.97],[0,seat,.98]],1,80);
  const pos=cup.geometry.attributes.position;
  for(let i=0;i<pos.count;i++){
    const [u,v,w]=axis(pos.getX(i)*1000,pos.getY(i)*1000,pos.getZ(i)*1000);
    pos.setXYZ(i,u*.001,v*.001,w*.001);
  }
  soften(cup.geometry);cup.name='Ferrule';
}

function pins(g,hardware,s){
  const a=s*aPost;
  const [x,y,z]=crest(14,R*a,18.51);
  const pin=group(g,'Crest bolt',x,y,z,a);
  pin.rotation.order='YXZ';pin.rotation.x=-.118;
  revolving(pin,hardware.old,0,0,0,[[0,-.42],[6.073,-.42,.752],[6.27,-.054,.476],
    [6.23,.28,.071],[5.82,.624],[5.48,.714],[4.83,.731,.182],[4.52,.43,.827],[0,.43,.841]]);
  slottedScrew(pin,hardware,0,0,.64,s*.738+.13,4.48);
}

export function writer(g,mat){
  const hardware=alloys(mat);
  hardware.pad=pressed(mat);hardware.shoe=spun(mat);
  const walnut=material(mat,'bent','wood',0x814324,{roughness:.343,vertexColors:true});
  delete walnut.userData.project;
  const bow=material(mat,'bent','wood',0x894827,{roughness:.332,vertexColors:true});
  delete bow.userData.project;
  const plank=workshop(g,walnut);
  plank(stock(632,93,37,10.748,13,8.64,7),crest,bow,'Crest');
  const bored=material(mat,'bored','wood',0x814324,{roughness:.354,vertexColors:true});
  delete bored.userData.project;
  mesh(g,bored,comb()).name='Comb rail';
  for(const s of [-1,1]){
    const fore=(x,y,z)=>front(x,y,z,s);
    const aft=(x,y,z)=>back(x,y,z,s);
    plank(frontShape(),fore,walnut,'Front post');
    plank(rearShape(),aft,walnut,'Back post');
    shoes(g,hardware,fore,false);shoes(g,hardware,aft,true);
    pins(g,hardware,s);
    const A=fore(0,166,0),B=aft(0,166,0);
    const len=hypot(B[0]-A[0],B[2]-A[2]);
    plank(rounded([[0,0],[0,9],[19,9],[21,9.094],[26,8.73],[40,8.527],[70,8.94],
      [110,9.76],[150,10.34],[190,10.82],[223,10.694],[270,10.114],[320,9.476],
      [len-44,8.69],[len-22,9.08],[len,9.16],[len,0]],44),
    (x,t,z)=>[mix(A[0],B[0],t/len)+x,166-z,mix(A[2],B[2],t/len)],walnut,'Stretcher');
    // Aprons are cut to the same underside as the seat pan.
    plank(stock(378,21.9,51,3.86,25,1.66),(x,t,z)=>{
      const ZZ=18+t,X=s*(187-5*t/189)+x;
      return [X,datum(X/taper(ZZ),ZZ)-42.5-z,ZZ];
    });
    plank(stock(376,51,23,4.09,22,1.36),(x,t,z)=>{
      const ZZ=(s===1?192:-169)+z;
      return [t,datum(t/taper(ZZ),ZZ)-42.59-x,ZZ];
    });
  }
  plank(rounded([[-201,0],[-201,9.43],[-170,9.56],[-152,9.22],[-114,10.193],[-68,11.71],[0,12.396],
    [64,11.67],[117,10.184],[151,9.226],[172,9.56],[202,9.43],[202,0]],48),
  (x,t,z)=>[t,166-x,14+z],bow,'Cross stay');

  for(let i=-3;i<=3;i++){
    const u=i/3,p=socketAt(i),q=crest(27,162*u,0);
    const h=q[1]-p[1];
    const spindle=rounded([[0,0],[0,8.044],[22.67,8.044],[23.69,8.082],[24.141,8.32],[24.97,8.41],[26,8.21],[30.2,8.051],[34.62,7.242],[36.64,7.13],
      [38.2,7.57],[39.25,8.047],[40.49,7.97],[41.13,7.56],[42.85,6.995],
      [56.66,6.394],[89,5.69],[119,5.338],[151,5.12],[197,5.278],[223,5.554],[243,5.927],
      [h-53,6.17],[h-38,6.72],[h-33.61,7.16],[h-31.19,7.41],[h-29.78,7.596],[h-22,7.616],[h,7.612],[h,0]],40);
    plank(spindle,(x,t,z)=>{
      const f=Math.max(0,(t-24)/(h-24)),bow=sin(f*PI);
      return [mix(p[0],q[0],f)+x+3.81*u*bow,p[1]+t,mix(p[2],q[2],f)-24.73*bow+z];
    },walnut,'Baluster');
  }

  const pan=cradle(),p=pan.attributes.position,uv=pan.attributes.uv;
  const c=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    c[i*3]=uv.getX(i)*.001+.113;
    c[i*3+1]=p.getY(i);c[i*3+2]=p.getZ(i);
    uv.setXY(i,cos(.28),-sin(.28));
  }
  pan.setAttribute('color',new T.BufferAttribute(c,3));
  mesh(g,bow,pan).name='Seat pan';
  pad(g,mat);
}
