import {rug} from './rug.js';
import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';
import {bureau} from './bureau.js';
import {seats} from './seats.js';
import {props} from './props.js';
import {dress} from './dress.js';

export function study(mat) {
  const root=new T.Group(),V=(...a)=>new T.Vector3(...a);
  let seed=489;
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  function add(m,g,x=0,y=0,z=0,p=root){
    const ob=new T.Mesh(g,m); ob.position.set(x,y,z);p.add(ob);return ob;
  }
  function block(m,x,y,z,w,h,d,r=0,p=root){
    return add(m,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),x,y,z,p);
  }
  function stick(m,a,b,r,R=r,n=10,p=root) {
    const d=b.clone().sub(a), o=add(m,new T.CylinderGeometry(R,r,d.length(),n),0,0,0,p);
    o.position.lerpVectors(a,b,.5);
    o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
    return o;
  }
  const lime=mat('plaster',0xe0cda9),cream=mat('plaster',0xf1e4cb);
  const oak=mat('wood',0x956340),smoked=mat('timber',0x825535),dark=mat('wood',0x573826);
  const patina=mat('metal',0xbd8943,{roughness:.34});
  const iron=mat('metal',0x453528,{roughness:.55});
  const sash=mat('wood',0xe5d7b4,{roughness:.53});
  const floor=mat('floor',0x936340);
  const slope=1.1,ridge=3.062,ang=Math.atan(slope);
  // Only the inward face of the floor/ceiling receives transport samples.
  function panel(m,x,y,z,w,h,ax,ay=0,az=0,pitch=.093) {
    const ob=add(m,new T.PlaneGeometry(w,h,Math.ceil(w/pitch),Math.ceil(h/pitch)),x,y,z);
    ob.rotation.set(ax,ay,az,'ZXY');ob.userData.pitch=10;
    return ob;
  }
  panel(floor,0,0,.11,3.88,4.16,-Math.PI/2,0,0,.034);
  for(const sign of [-1,1]) {
    const a=-sign*ang;
    panel(cream,sign*.96,ridge-.96*slope,.11,2.89,4.18,Math.PI/2,0,a);
    panel(lime,sign*1.92,.482,.11,4.14,.98,0,-sign*Math.PI/2);
    block(smoked,sign*1.841,.931,.11,.18,.16,4.16,.006);
    block(dark,sign*1.894,.081,.11,.052,.162,4.16,.004);
    block(oak,sign*1.886,.163,.11,.05,.025,4.16,.005);
    for(const z of [-1.88,-.59,.69,2.10]){
      block(smoked,sign*.944,ridge-.944*slope-.069,z,2.75,.138,.136,.007).rotation.z=a;
      block(smoked,sign*1.835,.465,z,.156,.93,.135,.005);
      for(let j=0;j<2;j++)
        stick(iron,V(sign*(1.834-.015*j),.74+j*.12,z),V(sign*1.742,.74+j*.12,z),.019,.016,6);
    }
    block(smoked,sign*.965,1.924,.11,.127,.12,4.115,.004).rotation.z=a;
  }
  block(smoked,0,2.903,.11,.207,.206,4.15,.008);
  for(const z of [-1.94,2.16]){
    const flip=z>0?Math.PI:0;
    function wall(x0,x1,y0,y1){
      panel(lime,(x0+x1)/2,(y0+y1)/2,z,x1-x0,y1-y0,0,flip);
    }
    // Hidden edges extend above the roof to seal the sun shadow volume.
    if(z<0){
      wall(-1.94,-.81,0,3.14);wall(.51,1.94,0,3.14);
      wall(-.81,.51,0,1.15);wall(-.81,.51,2.14,3.14);
    }else{
      wall(-1.94,.512,0,3.14);wall(1.18,1.94,0,3.14);
      wall(.512,1.18,0,.827);wall(.512,1.18,1.624,3.14);
      for(const x of [.524,1.164]){
        block(oak,x,1.23,2.194,.078,.89,.2,.004);
        block(sash,x+(x>.8?-.052:.052),1.223,2.202,.045,.799,.065,.003);
      }
      for(const y of [.842,1.613]){
        block(oak,.844,y,2.19,.757,.077,.213,.004);
        block(sash,.844,y+(y>1.2?-.048:.048),2.202,.566,.048,.065,.003);
      }
      block(sash,.844,1.225,2.202,.522,.037,.068,.003);
      block(sash,.844,1.225,2.202,.036,.641,.068,.002);
      block(oak,.844,.818,2.129,.78,.046,.278,.006);
    }
    block(dark,0,.067,z-Math.sign(z)*.019,3.8,.134,.038,.004);
    block(smoked,0,2.389,z-Math.sign(z)*.082,1.16,.14,.144,.006);
    block(smoked,0,2.626,z-Math.sign(z)*.082,.14,.39,.14,.006);
  }
  // Recessed casement with stepped stops, sill, bronze stay and latch.
  for(const s of [-1,1]){
    block(oak,-.15+s*.672,1.65,-1.981,.094,1.137,.215,.005);
    block(dark,-.15+s*.709,1.65,-1.893,.022,1.092,.046,.004);
    block(sash,-.15+s*.615,1.645,-1.994,.059,.994,.087,.003);
    for(const y of [1.185,2.105]){
      block(sash,-.15+s*.307,y,-1.99,.593,.067,.084,.003);
    }
    block(sash,-.15+s*.023,1.645,-1.985,.047,.881,.086,.002);
    for(const y of [1.634]){
      block(sash,-.15+s*.316,y,-1.986,.542,.034,.047,.002);
    }
    for(const y of [1.326,1.933])
      stick(patina,V(-.15+s*.611,y,-1.938),V(-.15+s*.611,y+.074,-1.938),.008);
  }
  block(oak,-.15,2.171,-1.985,1.466,.098,.237,.005);
  block(oak,-.15,1.127,-1.897,1.51,.056,.37,.005);
  block(dark,-.15,1.09,-1.862,1.335,.052,.21,.006);
  block(patina,-.124,1.55,-1.935,.031,.077,.009,.003);
  stick(patina,V(-.124,1.56,-1.936),V(-.124,1.56,-1.902),.009);
  stick(patina,V(-.124,1.56,-1.902),V(-.141,1.476,-1.89),.006,.011);
  // Closed panel door on the opposite gable.
  block(dark,-.12,1,2.127,1.01,2,.062,.005);
  block(oak,-.12,.976,2.09,.862,1.952,.047,.004);
  for(const x of [-.32,.08])for(const [y,h] of [[.424,.544],[1.349,.968]]){
    block(dark,x,y,2.058,.315,h,.024,.004);
    block(oak,x,y,2.045,.29,h-.03,.027,.008);
    block(smoked,x,y,2.035,.254,h-.066,.031,.007);
  }
  block(patina,.226,.952,2.05,.066,.216,.024,.006);
  add(patina,new T.SphereGeometry(.036,24,16),.226,.998,1.986);
  stick(patina,V(.226,.998,2.05),V(.226,.998,1.985),.014);
  dress({block,panel,stick,V,root,add,mat,oak,patina,dark,rand});
  rug({block,panel,stick,V,root,add,mat,oak,patina,dark,rand});
  bureau(root,mat); seats(root,mat); props(root,mat);
  return root;
}
