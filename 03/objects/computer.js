// A fictional 320 mm notebook computer. A single milled upper shell with
// recessed keyboard, trackpad, two connector wells per edge and a jack.
// Frame local: x to the right, y up, z towards the open front edge.
import * as T from '../../vendor/three.module.js';
import {Skin,material,mesh,group,repeat,tau,smooth} from '../forms.js';
import {path,cap,join,waist,soften,plate} from '../mill.js';
import {part,annulus,pivotJoint} from './pivot.js';
import {keyboard} from './keyboard.js';

export function shell(){
  const s=new Skin(),n=14,edge=path(320,220,12,n);
  const fingers=[74,62,59,57,55,53,51,49,47,45,42,39,34];
  const extra=fingers.concat([0],fingers.slice().reverse().map(x=>-x));
  function outline(inset){
    const points=edge(inset);
    points.splice(n+1,0,...extra.map(x=>[x,110-inset]));
    return points;
  }
  const rows=waist(s,outline,[[3.82,.55],[3.82,.38],[3.92,.19],[4.12,.044],[4.38,0],
    [11.22,0],[11.46,.036],[11.68,.14],[11.87,.32],[11.989,.56],[12.03,.79],[12.03,.99]],
    0,0,(x,z)=>[x,z]);
  // The thumb cut is milled across the front lip. Terminate in a
  // broad, shallow curve, with one continuous rolled edge at the top.
  for(let k=5;k<rows.length;k++)for(let j=0;j<extra.length;j++){
    const v=rows[k][n+1+j];
    const depth=smooth((60-Math.abs(extra[j]))/22);
    s.p[3*v+2]-=.001*depth*[3.21,3.31,3.39,3.44,3.46,3.46,3.46][k-5];
  }
  for(let k=1;k<rows.length;k++){
    if(k!==5){s.bridge(rows[k-1],rows[k]);continue}
    const a=rows[4],b=rows[5];
    for(let i=0;i<a.length;i++){
      const j=(i+1)%a.length;
      if(j===0||j===2*(n+1)+extra.length)continue;
      s.quad(a[i],b[i],b[j],a[j]);
    }
  }
  cap(s,rows[0],[],1,-1);
  const holes=[];
  for(const [z,w,d,r,floor] of [[-32.5,280.59,110,5.26,9.21],[64.1,131.7,74.8,5.65,10.07],[-102.52,292.5,10.7,2.7,8.84]]){
    const hole=waist(s,path(w,d,r,12),[
      [12.03,-.612],[12.03,-.42],[11.996,-.267],[11.912,-.131],[11.755,-.028],[11.551,0],
      [floor+.27,0],[floor+.097,.049],[floor,.25],[floor,.34]
    ],0,z,(x,u)=>[x,u+z]);
    holes.push(hole[0]);join(s,hole);cap(s,hole.at(-1));
  }
  cap(s,rows.at(-1),holes);
  for(const side of [-1,1]){
    const j=side>0?0:2*(n+1)+extra.length,i=(j+rows[4].length-1)%rows[4].length;
    const wall=[rows[4][i],rows[4][j],rows[5][j],rows[5][i]],openings=[];
    for(const z of side===1?[-72,-52,-29]:[-72,-52]){
      const jack=z===-29;
      const opening=jack?()=>repeat(48,(_,t)=>[2.03*Math.cos(tau*t),2.03*Math.sin(tau*t)]):
        path(9.19,3.48,1.725,11);
      const ports=[[0,-.239],[0,-.19],[.043,-.096],[.15,-.02],[.285,0],[.566,0],[5.51,0],[5.79,.07]];
      const borders=ports.map(([inset,bevel])=>opening(bevel).map(([u,v])=>{
        const scale=jack?1-bevel/2.03:1;
        return s.add(side*(160-inset),7.69+v*scale,z+u*scale,z+u*scale,-200-inset);
      }));
      join(s,borders,side<0);
      openings.push(borders[0]);
      cap(s,borders.at(-1),[],0,side);
    }
    cap(s,wall,openings,0,side);
  }
  return soften(s.geometry());
}

// Pressed contacts lie proud of the flattened moulding. Sweep the spring
// along the insertion direction, easing the two ends down into a return.
function leaf(port,m,d,z){
  const s=new Skin();
  const pathY=[[-3.867,0],[-3.759,.012],[-3.16,.021],[-2.432,.022],[-1.9,.015],[-1.833,.012],[-1.766,0]];
  const sec=path(.044,.216,.0205,3);
  const rows=pathY.map(([y,h],j)=>sec(j===0||j===pathY.length-1?.009:0).map(([x,b])=>s.add(d*(.393+h)+x,y,z+b)));
  join(s,rows);cap(s,rows[0],[],1,-1);cap(s,rows.at(-1));
  mesh(port,m,soften(s.geometry())).name='Gold contact';
}

function base(g,mat){
  const alloy=material(mat,'anodized','metal',0xa4a4a6,{roughness:.387,metalness:.758});
  const casework=material(mat,'chassis','metal',0xbabbbd,{roughness:.33,metalness:.72});
  const lower=material(mat,'rubberFoot','plain',0x171719,{roughness:.61});
  for(const x of [-133,133])for(const z of [-89,89]){
    const foot=group(g,'Foot',x,0,z);
    part(foot,lower,'Silicone',[[0,0],[5.91,0],[6.17,.012],[6.505,.081],[6.723,.18],
      [6.903,.349],[6.98,.621],[6.98,1.461],[6.946,1.59],[6.889,1.652],[6.818,1.69],
      [6.786,1.724],[6.786,2.074],[0,2.074]],56);
    annulus(foot,alloy,'Socket',[[6.87,1.71],[7.277,1.71],[7.405,1.736],
      [7.49,1.818],[7.51,1.903],[7.499,2.019],[7.456,2.074],[6.84,2.074],[6.84,1.737]],64);
  }
  const s=new Skin(),bottom=waist(s,path(319.68,219.62,11.9,14),
    [[2.08,5.91],[2.08,5.4],[2.101,4.38],[2.18,3.25],[2.34,2.07],[2.59,1.09],
      [2.88,.43],[3.17,.09],[3.38,0],[3.57,.078],[3.628,.225],[3.628,.35]]);
  join(s,bottom);cap(s,bottom[0],[],1,-1);cap(s,bottom.at(-1));
  mesh(g,alloy,soften(s.geometry()));
  plate(g,lower,0,3.634,0,318.54,.18,218.69,11.41,.071,11);
  mesh(g,casework,shell());
  plate(g,lower,0,10.076,64.1,131.29,.936,74.38,5.42,.15);
  const glass=material(mat,'touchpad','plain',0xa1a1a3,{roughness:.48,metalness:.18});
  plate(g,glass,0,11.018,64.1,130.84,.918,73.95,5.27,.225,10);
  plate(g,lower,0,8.846,-102.52,291.4,.364,9.86,2.59,.129);
  const dark=mat('plain',0x0d0d11,{roughness:.56});
  const pins=mat('metal',0xbc9c64,{roughness:.34});
  for(const sign of [-1,1])for(const z of [-72,-52]){
    const port=group(g,'USB-C',sign*160,7.69,z);
    port.rotation.z=-sign*Math.PI/2;
    // Contact tongue sits behind the rolled outer rim, recessed from the surface.
    plate(port,dark,0,-5.78,0,.733,4.73,6.81,.339,.214,6);
    for(let j=0;j<12;j++)for(const d of [-1,1])
      leaf(port,pins,d,(j-5.5)*.5);
  }
  const jack=group(g,'Audio socket',160,7.69,-29);
  jack.rotation.z=-Math.PI/2;
  for(const y of [-.91,-2.39,-3.96]){
    const o=annulus(jack,alloy,'Contact ring',[
      [1.96,-.125],[2.024,-.125],[2.024,.125],[1.96,.125],[1.892,.099],
      [1.838,.055],[1.825,0],[1.838,-.055],[1.892,-.099]
    ],48);
    o.position.y=.001*y;
  }
  keyboard(g,mat);
  return {alloy,lower,dark};
}


export const computerPose={x:-436,z:-1317,yaw:.073,pivot:-102.52,height:13.55,tilt:-.251,lift:107.83};
const front=1.952;
export function glassPlane(){
  const {x,z,yaw,pivot,height,tilt,lift}=computerPose;
  const root=new T.Matrix4().makeRotationY(yaw).setPosition(x*.001,.77,z*.001);
  const axis=new T.Matrix4().makeRotationX(tilt).setPosition(0,height*.001,pivot*.001);
  const m=root.multiply(axis);
  const origin=new T.Vector3(0,lift*.001,front*.001).applyMatrix4(m);
  return {key:'panel',origin,normal:new T.Vector3(0,0,1).transformDirection(m),
    axis:new T.Vector3(1,0,0).transformDirection(m),w:.318,h:.203};
}
export function computer(g,mat,art){
  const {alloy,lower,dark}=base(g,mat);
  const {lift}=computerPose;
  const hinge=material(mat,'hinge','metal',0x6a6763,{metalness:.71,roughness:.34});
  const lid=pivotJoint(g,alloy,lower,dark,hinge,computerPose);
  const panel=group(lid,'LCD',0,lift,0);
  panel.rotation.x=Math.PI/2;
  plate(panel,alloy,0,-3.68,0,320,4.81,202.8,11.98,1.42,13);
  const gasket=new Skin();
  const seal=waist(gasket,path(319.12,202.11,11.36,12),
    [[1.136,.22],[1.207,.07],[1.36,0],[1.89,0],[2.07,.068],[2.15,.205],
      [2.15,.553],[2.09,.665],[1.93,.73],[1.207,.73],[1.136,.63]]);
  join(gasket,seal);
  gasket.bridge(seal.at(-1),seal[0]);
  mesh(panel,lower,soften(gasket.geometry())).userData.annular=true;
  plate(panel,dark,0,1.136,0,317.47,.53,200.42,10.62,.15,13);
  // Display, camera and inactive border live under one uninterrupted cover.
  const lcd=material(mat,'screen','plain',0x050608,{
    emissive:0xffffff,emissiveIntensity:.89,emissiveMap:art,roughness:.126
  });
  Object.assign(lcd.userData,{reflector:'panel',screen:true});
  plate(panel,lcd,0,1.672,0,317.1,front-1.672,200.21,10.23,.126,14,
    (x,z)=>[.5+x/304,.5-z/190]);
}
