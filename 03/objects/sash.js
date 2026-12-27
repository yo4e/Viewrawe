// Two inward-opening leaves at the desk. The smaller window in the
// opposite gable has one four-light sash. Coordinates follow each opening
// and z increases into the room. Glass is held between the moulded
// interior lip and the sloping fillet of white bedding on the outside.
import * as T from '../../vendor/three.module.js';
import {group,material,mesh,repeat} from '../forms.js';
import {block} from '../mill.js';
import {surround} from './mould.js';
import {millwork} from './joinery.js';
import {lights} from './shell.js';
export const glassDepth=-38;
const jamb=[
  [0,-136.4],[.32,-137.61],[1.47,-138.23],[30,-138.13],[30,-99],[30,-44],[30,-.13],
  [29.84,4.02],[29.14,5.78],[27.51,6.26],[6.13,6.26],
  [5.02,5.91],[4.44,4.55],[4.44,3.29],[2.64,3.23],[1.21,2.69],[.24,1.27],
  [0,-.11],[0,-28.5],[0,-64.1],[0,-88.42],[-10.14,-88.42],[-12.2,-88.77],
  [-13.29,-90.32],[-13.81,-92.17],[-13.81,-108.11],[-13.26,-109.97],[-11.99,-110.77],
  [-8.31,-110.79],[0,-111.13]
];
const casing=[
  [0,6.51],[22.94,6.51],[23.27,.27],[36.32,.27],[36.31,13.97],[35.92,15.32],[35.19,16.41],
  [33.42,16.81],[32.26,16.81],[31.27,16.25],[30.31,14.22],[28.04,14.22],
  [26.51,14.64],[25.31,16.14],[24.62,17.11],[24.62,18.17],
  [18.16,18.31],[16.11,17.73],[14.41,16.22],[12.59,13.14],[10.41,11.64],
  [8.77,11.07],[6.67,11.21],[5.79,12.21],[5.79,13.82],[5.26,15.25],
  [4.04,16.17],[2.06,16.18],[.57,15.31],[0,14.07]
];
const putty=[
  [0,-42.71],[.35,-43.68],[8.3,-55.41],[9.06,-55.45],[9.06,-42.04],[.43,-42.04]
];
const lip=[
  [0,glassDepth+.41],[.24,glassDepth+.13],[8.76,glassDepth+.13],
  [8.76,-12.11],[7.18,-12.11],[6.72,-13.01],[6.71,-14.91],[5.11,-14.94],
  [4.53,-15.48],[4.28,-16.82],[4.14,-18.81],[3.65,-21.73],[2.96,-23.01],
  [1.02,-25.13],[.29,-26.31],[0,-28.74]
];
export const sizeOf=({x0,x1,y0,y1,z})=>{
  const W=x1-x0,H=y1-y0,twin=z<0;
  const innerW=W-60.48,innerH=H-60.48;
  const width=innerW-3.23,height=innerH-3.31;
  const leaf=twin?(width-2.44)/2:width;
  return {W,H,innerW,innerH,width,height,leaf,twin};
};
export function glazing(){
  return lights.map(l=>{
    const {innerW,innerH,twin}=sizeOf(l);
    const sign=twin?1:-1;
    return {key:twin?'meadow':'pass',w:innerW*.001,h:innerH*.001,
      normal:new T.Vector3(0,0,sign),axis:new T.Vector3(sign,0,0),
      origin:new T.Vector3((l.x0+l.x1)*.0005,(l.y0+l.y1)*.0005,.001*(l.z+sign*glassDepth))};
  });
}


function sashMaterials(mat){
  const wood=millwork(mat);
  wood.face.userData.receive=["sill"];
  const enamel=material(mat,'enamel','wood',0xd6c49d,{roughness:.444,vertexColors:true});
  delete enamel.userData.project;enamel.color.setHex(0xd6c49d);
  const bedding=material(mat,'putty','plain',0xcab796,{roughness:.768});
  const rubber=material(mat,'feltStop','plain',0x352818,{roughness:.897});
  // Rails and stiles record the distance from the nearest corner, and
  // relative positions inside the leaf, for chipped paint and end grain.
  let serial=0;
  function stain(o,axis){
    const g=o.geometry;
    g.computeBoundingBox();
    const box=g.boundingBox;
    const low=box.min.y,high=box.max.y;
    const {position:p,uv:u}=g.attributes;
    const col=new Float32Array(p.count*3);
    const id=(.19+ ++serial*.61803399)%1;
    for(let k=0;k<p.count;k++){
      const x=p.getX(k),y=p.getY(k),z=p.getZ(k);
      const a=Math.min(Math.abs(x-box.min.x),Math.abs(x-box.max.x));
      const b=Math.min(Math.abs(y-low),Math.abs(y-high));
      const c=Math.min(Math.abs(z-box.min.z),Math.abs(z-box.max.z));
      col[3*k]=id;col[3*k+1]=Math.min(.015,axis?a:b);col[3*k+2]=Math.min(.015,c);
      u.setXY(k,axis,axis?y:x);
    }
    g.setAttribute('color',new T.BufferAttribute(col,3));return o;
  }
  return {...wood,enamel,bedding,rubber,stain};
}
function surroundRoom(g,kit,size){
  const {frame,face,mark,profile,board}=kit;
  const {innerW:w,innerH:h,W,H,twin}=size;
  const ledge=twin?222:151;
  surround(g,frame,mark,0,0,w,h,jamb,{name:'Rebate'});
  surround(g,face,mark,0,0,w+14.7,h+14.7,casing,{name:'Facing'});
  const y=-H/2;
  const depth=ledge-19.61;
  profile(g,face,0,y,ledge-depth/2,W+123,depth,11,[
    [-39.61,7.356],[-39.61,4.103],[-38.99,3.18],[-36.94,2.42],
    [-33.24,2.07],[-32.05,1.11],[-30.06,.48],[-28.34,.061],[-26.83,.07],
    [-24.73,.63],[-23.04,1.89],[-22.11,3.67],[-21.3,5.71],[-20.22,6.78],
    [-18.71,6.93],[-17.06,5.94],[-15.39,3.33],[-13.51,1.38],[-10.83,.52],
    [-7.16,.013],[.42,.05],[2.31,.66],[3.81,1.62],[4.72,2.89],[5,4.31],[5,4.68]
  ]);
  board(g,frame,0,y-26.83,9.87,W+52,25.48,19.12,1.72,0);
  board(g,frame,0,y-61.53,21.2,W+66,43.53,42.11,2.34,0);
  board(g,face,0,y-52.42,45.36,W+70,9.61,5.95,1.81,0);
}

export function casements(root,mat){
  const kit=sashMaterials(mat);
  return lights.map((l,i)=>{
    const size=sizeOf(l);
    const {width,height,leaf,twin,innerH,innerW}=size;
    const {stain,enamel,bedding,rubber}=kit;
    const sign=twin?1:-1;
    const g=group(root,twin?'Double casement':'Rear light',
      (l.x0+l.x1)*.5,(l.y0+l.y1)*.5,l.z,twin?0:Math.PI);
    const panes=[];
    const glass=material(mat,twin?'meadow':'pass','plain',0xffffff,{transparent:true,depthWrite:true});
    glass.userData.pane=glass.userData.reflector=glass.userData.finish;
    surroundRoom(g,kit,size);
    const rail=(name,x,y,w,h,axis,r=1.46)=>{
      const o=block(g,enamel,x,y,-46.97,w,h,72.73,r,3);
      stain(o,axis);o.name=name;return o;
    };
    // A felt draught strip seals the gap behind each closed sash.
    surround(g,rubber,null,0,0,innerW-26,innerH-26,
      [[0,-88.31],[12.83,-88.31],[12.83,-83.54],[0,-83.54]],{name:'Draught strip'});
    if(twin)block(g,rubber,0,0,-67.1,2.26,height-.83,21.31,.68);
    const stile=twin?42.5:41.25,cap=47.56,divider=26.13;
    const bodyH=height-2*cap;
    for(let a=0;a<(twin?2:1);a++){
      const x=twin?(a?1:-1)*(width-leaf)/2:0;
      const clear=leaf-2*stile;
      for(const t of [-1,1]){
        rail('Stile',x+t*(leaf-stile)*.5,0,stile,height,1);
        rail('Rail',x,t*(height-cap)*.5,clear-.42,cap,0);
      }
      if(!twin)rail('Mullion',0,0,divider,bodyH-.34,1,1.11);
      const paneW=twin?clear:(clear-divider)/2;
      const paneH=(bodyH-divider)/2;
      for(const b of twin?[0]:[-1,1]){
        const px=x+b*(paneW+divider)*.5;
        rail('Transom',px,0,paneW-.411,divider,0,1.11);
        for(const t of [-1,1]){
          const py=t*(paneH+divider)*.5;
          surround(g,enamel,stain,px,py,paneW-17.934,paneH-17.934,lip,{name:'Glazing bead'});
          surround(g,bedding,null,px,py,paneW-18.64,paneH-18.64,putty,{name:'Bed'});
          const pane=mesh(g,glass,new T.PlaneGeometry((paneW-.214)*.001,(paneH-.214)*.001),px,py,glassDepth);
          panes.push(pane);
        }
      }
    }
    return {g,l,size,panes};
  });
}
