// Drop pulls on pierced trunnions, and pierced oval keyhole plates.
// Axial dimensions are given before rotation into the front elevation.
import * as T from '../../vendor/three.module.js';
import {Skin,group,material,mesh,tau,turn,repeat,smooth} from '../forms.js';
import {keyProfile} from './joinery.js';
import {path,join,waist,cap,cylinder,soften} from '../mill.js';
const {cos,sin,PI}=Math;

export function alloys(mat){
  return {
    cast:material(mat,'chased','metal',0xc49252,{metalness:.87,roughness:.36}),
    bright:material(mat,'brushed','metal',0xe3b775,{metalness:.92,roughness:.263}),
    old:material(mat,'chased','metal',0x865329,{metalness:.779,roughness:.446}),
    depth:material(mat,'plainRecess','plain',0x1f140d,{roughness:.76}),
    pin:material(mat,'brushed','metal',0xc99857,{metalness:.84,roughness:.248})
  };
}

export function revolving(g,m,x,y,z,profile,axis=2,n=36,radial=0){
  const o=mesh(g,m,soften(turn(profile,n,(r,h,a,wear=0)=>{
    r+=radial*cos(16*a)*wear;
    return [cos(a)*r,h,sin(a)*r,wear,h];
  })),x,y,z);
  if(axis===2)o.rotation.x=PI/2;
  if(axis===0)o.rotation.z=-PI/2;
  return o;
}

// Closed annular section. Interior faces are retained around the pin.
function socket(){
  const s=new Skin();
  const points=[[-5.63,3.28],[-5.63,3.72],[-5.44,4.12],[-5.14,4.37],[-4.61,4.43],[-4.12,4.24],[-3.91,4.05],
    [-3.45,4.09],[-2.91,4.46],[-1.48,4.87],[0,4.99],[1.48,4.87],[2.91,4.46],[3.45,4.09],[3.91,4.05],
    [4.12,4.24],[4.61,4.43],[5.14,4.37],[5.44,4.12],[5.63,3.72],[5.63,3.28],[5.496,3.075],[-5.496,3.075]];
  const rows=points.map(([y,r])=>repeat(24,(_,t)=>s.add(r*cos(tau*t),y,r*sin(tau*t),r<3.44?.69:0,0)));
  join(s,rows);s.bridge(rows.at(-1),rows[0]);
  return soften(s.geometry()).rotateZ(-PI/2);
}

export function slottedScrew(g,a,x,y,z,angle=0,r=2.11){
  const h=group(g,'Slotted screw',x,y,z);
  h.rotation.z=angle;
  // A shallow milled groove in the head with two rolled lips.
  const s=new Skin();
  const slot=path((r-.562)*2,r*.204,r*.077,3);
  const outer= [[-.16,r-.082],[.02,r],[.18,r-.08],[.298,r-.194],[.389,r-.38],[.419,r-.431]]
    .map(([y,d])=>repeat(28,(_,t)=>s.add(d*cos(tau*t),y,d*sin(tau*t),0,0)));
  const well=waist(s,slot,[[.025,r*.032],[.071,r*.019],[.344,.0],[.419,-.036]],0,0,()=>[.93,0]);
  join(s,outer);join(s,well,true);
  cap(s,outer[0],[],1,-1);cap(s,well[0]);cap(s,outer.at(-1),[well.at(-1)]);
  mesh(h,a.pin,soften(s.geometry()).rotateX(PI/2));
  return h;
}

export function escutcheon(){
  const s=new Skin();
  const lip=[[.0,9.53,.58],[.033,10.24,.71],[.165,10.82,.34],[.34,11.03,.32],[.72,11.036,.196],
    [.98,10.83,.04],[1.14,10.39,0],[1.16,9.97,.18],[.97,9.73,.82],
    [1.02,9.41,.71],[1.35,9.17,.18],[1.77,8.73,.04],[1.94,8.13,.0],[2.06,6.52,.06]];
  const outline=lip.map(([y,r,k])=>repeat(64,(_,t)=>{
    const a=t*tau,w=r+.053*cos(24*a)*k;
    return s.add(w*cos(a),y,w*1.447*sin(a),k,0);
  }));
  const cut=[[.0,1.02,.93],[1.81,1.,.89],[2.06,1.08,.52]].map(([y,r,k])=>
    keyProfile(r).map(([x,z])=>s.add(x,y,z,k,0)));
  join(s,outline);join(s,cut,true);
  cap(s,outline[0],[cut[0]],1,-1);cap(s,outline.at(-1),[cut.at(-1)]);
  return soften(s.geometry()).rotateX(PI/2);
}

export function lock(g,a,x,y,z){
  const fitting=group(g,'Key plate',x,y,z);
  mesh(fitting,a.cast,escutcheon());
  for(const sign of [-1,1]){
    slottedScrew(fitting,a,0,sign*10.86,1.985,sign*.83+.069,1.51);
  }
  cylinder(fitting,a.depth,0,0,-22.74,8.8,.39,20).rotation.x=PI/2;
  return fitting;
}

export function drop(){
  // The grip and the ends form one closed casting with no tube end-caps
  // visible where the two shoulders join the hand-polished centre.
  const s=new Skin();
  const knots=[
    [-46.61,0,0,2.19],[-46.52,0,0,2.86],[-45.98,0,0,2.956],[-44.96,0,0,2.83],
    [-37.49,0,0,2.849],[-32.75,0,0,2.82],[-32.31,0,0,3.21],[-31.62,0,0,3.49],
    [-30.79,-.29,0,3.43],[-29.12,-1.38,.05,2.99],[-27.96,-3.07,.18,2.824],
    [-27.35,-6.4,.32,2.52],[-27.96,-10.74,.59,2.34],[-29.62,-14.74,.89,2.28],
    [-30.21,-17.91,1.22,2.58],[-29.61,-20.38,1.34,2.98],[-27.38,-22.71,1.58,3.28],
    [-24.6,-23.97,1.78,3.17],[-22.16,-24.61,1.94,2.94],[-21.38,-24.74,2.06,3.34],
    [-20.63,-24.9,2.09,3.66],[-19.96,-25.03,2.13,3.73],[-19.32,-25.15,2.17,3.46],
    [-18.88,-25.21,2.23,3.08],[-17.81,-25.41,2.38,3.16],
    [-15.54,-25.63,2.53,3.56],[-9.21,-25.97,2.81,4.134],[-3.52,-26.07,2.96,4.41],
    [0,-26.11,2.98,4.46]
  ];
  const profile=knots.concat(knots.slice(0,-1).reverse().map(([x,y,z,r])=>[-x,y,z,r]));
  const curve=new T.CatmullRomCurve3(profile.map(([x,y,z])=>new T.Vector3(x,y,z)));
  const count=(profile.length-1)*2;
  const rings=[],points=Array.from({length:count+1},(_,i)=>curve.getPoint(i/count));
  // Average the sweep direction over about one casting diameter. Without
  // this, short profile steps at each collar can fold the inside of a bend.
  const axis=points.map((c,i)=>{
    const d=new T.Vector3();
    for(let j=0;j<count;j++){
      const q=points[j],p=points[j+1],x=.5*(q.distanceToSquared(c)+p.distanceToSquared(c));
      if(x<143)d.addScaledVector(p.clone().sub(q),Math.exp(-x/24.));
    }
    return d.normalize();
  });
  for(let j=0;j<=count;j++){
    const c=points[j],n=axis[j];
    const tangent=new T.Vector3(-n.y,n.x,0).normalize(),across=new T.Vector3().crossVectors(n,tangent);
    const R=.5*(profile[Math.floor(j/2)][3]+profile[Math.ceil(j/2)][3]);
    const burnish=smooth((19-Math.abs(c.x))/5);
    const index=Math.min(j,count-j);
    const aged=index===10||index===46?.721:index===12||index===44?.37:0;
    rings.push(repeat(18,(_,t)=>{
      const a=t*tau;
      const p=c.clone().addScaledVector(tangent,R*cos(a)).addScaledVector(across,(1-.12*burnish)*R*sin(a));
      return s.add(p.x,p.y,p.z,aged-.127*burnish,burnish);
    }));
  }
  rings.unshift(Array(18).fill(s.add(...curve.getPoint(0).toArray())));
  rings.push(Array(18).fill(s.add(...curve.getPoint(1).toArray())));
  join(s,rings,true);
  return soften(s.geometry());
}

export function pulls(mat){
  const a=alloys(mat),eye=socket(),grip=drop();
  function handle(g,x,y,z,angle){
    const h=group(g,'Bail',x,y,z);
    for(const sign of [-1,1]){
      const px=sign*38.15;
      revolving(h,a.cast,px,0,0,[
        [0,0],[10.87,0,.81],[11.69,.04,.66],[11.99,.386,.37],[12.02,.61,.17],
        [11.93,.87,.21],[11.58,1.11,.04],[11.13,1.14],[10.61,.92,.39],
        [10.17,.834,.77],[9.88,1.07,.29],[9.27,1.51,.12],[8.17,1.773,.63],
        [7.26,1.79,.47],[6.76,1.97,.08],[6.62,2.21,.07],[6.52,2.54,.12],[6.22,2.78,.2],
        [5.64,2.836,.17],[5.13,2.79,.56],[4.91,2.684,.82],[4.13,3.06,.47],
        [3.66,3.82,.14],[3.31,4.99,.09],[3.21,6.91,.04],[3.43,8.31,.13],[3.9,9.54,.43],[3.91,10.1,.45],[0,10.1,.45]
      ],2,96,.49);
      mesh(h,a.cast,eye,px,0,13.45);
      slottedScrew(h,a,px,0,18.274,.23+sign*.37);
    }
    const hoop=mesh(h,a.bright,grip,0,0,13.45);
    hoop.rotation.x=angle;
    return h;
  }
  return {a,handle};
}
