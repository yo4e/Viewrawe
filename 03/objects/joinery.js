// Cabinet stock, in mm. UV.x is a board identifier (not the grain itself).
// UV.y encodes the grain axis. This keeps the cut continuous through round-
// overs and gives each piece a different section through the same species.
import {fair} from './turning.js';
import * as T from '../../vendor/three.module.js';
import {Skin,mesh,material,turn} from '../forms.js';
import {path,join,waist,cap,soften,block} from '../mill.js';

export function millwork(mat){
  let serial=0;
  function timber(hex,rough=.398,finish='walnut'){
    const m=material(mat,finish,'wood',hex,{roughness:rough});
    delete m.userData.project;
    return m;
  }
  const face=timber(0x8b5130),light=timber(0x935938),frame=timber(0x734024,.415),
    shaded=timber(0x563022,.456),liner=timber(0x432a21,.54),
    inlay=timber(0x8d4d30,.371,'fielded'),top=timber(0x8c5331,.362,'crossband');
  top.userData.desk=true;top.userData.receive=['deskCorner','cordBend','coaster','spunFoot'];
  inlay.userData.receive=["slide","pedestal"];
  function mark(o,axis=0,id=++serial){
    const g=o.geometry,n=g.attributes.position.count;
    const uv=new Float32Array(n*2);
    for(let k=0;k<n;k++){
      uv[k*2]=(.163+id*.61803399)%1;
      uv[k*2+1]=axis;
    }
    g.setAttribute('uv',new T.BufferAttribute(uv,2));
    return o;
  }
  function board(g,m,x,y,z,w,h,d,r=1.26,axis,pitch=72){
    if(axis===undefined)axis=w>h&&w>d?0:h>d?1:2;
    const o=block(g,m,x,y,z,w,h,d,r,1);
    o.userData.pitch=pitch*.001;
    return mark(o,axis);
  }
  function profile(g,m,x,y,z,w,d,r,rows,axis=0){
    const skin=new Skin();
    const outline=path(w,d,r,6,53);
    const loops=waist(skin,outline,rows);
    join(skin,loops);cap(skin,loops[0],[],1,-1);cap(skin,loops.at(-1));
    return mark(mesh(g,m,soften(skin.geometry()),x,y,z),axis);
  }
  function spindle(g,m,x,z,rows,n=40){
    const swap=([r,y])=>[y,r],log={before:0,after:0,oldRows:0,rows:0};
    const curve=fair(rows.map(swap),.023,log).map(swap);
    const shaped=mark(mesh(g,m,soften(turn(curve,n)),x,0,z),1);
    shaped.userData.turning=log;
    return shaped;
  }
  return {face,light,frame,shaded,liner,inlay,top,mark,board,profile,spindle,timber};
}

// A reverse round-over around a routed drawer front. The edge code is
// interpolated across the profile and remains constant on the flat field.
// The face is built horizontally, then stood up with +Y facing the reader.
export function panel(w,h,lock=false,knobY=0,depth=23){
  const s=new Skin(),outline=path(w,h,15.3,7,31);
  const rows=[
    [0,12,0],[0,.98,0],[.22,.46,0],[.95,.033,0],[2.15,0,0],
    [depth-5.83,0,0],[depth-5.12,.094,0],[depth-4.46,.387,0],
    [depth-3.83,.98,0],[depth-3.31,1.84,0],[depth-3.14,2.53,0],
    [depth-3.14,3.15,0],[depth-3.36,3.93,0],[depth-3.93,4.61,0],
    [depth-4.42,5.23,0],[depth-4.76,5.96,0],[depth-4.84,6.34,0],
    [depth-4.78,6.94,0],[depth-4.54,7.43,0],[depth-3.96,8.02,0],
    [depth-1.36,9.65,0],[depth-.671,10.44,0],
    [depth-.203,11.31,0],[depth,12.3,0],[depth,12.85,0]
  ];
  // Map millimetre coordinates instead of axis tags on drawer furniture.
  const loops=waist(s,outline,rows,0,0,(x,z)=>[x/w+.5,z/h+.5]);
  join(s,loops);
  const front=[],rear=[];
  if(lock){
    const hole=keyProfile(1.134);
    const cut=[[0,.15],[.46,0],[depth-.52,0],[depth,.36]].map(([y,widen])=>
      hole.map(([x,z])=>s.add(x*(1+widen),y,z*(1+widen)-knobY,x*(1+widen)/w+.5,(z*(1+widen)-knobY)/h+.5)));
    join(s,cut,true);
    front.push(cut.at(-1));rear.push(cut[0]);
  }
  cap(s,loops[0],rear,1,-1);cap(s,loops.at(-1),front);
  return soften(s.geometry()).rotateX(Math.PI/2);
}

export function keyProfile(scale=1){
  const outline=[[1.36,1.48],[2.34,5.82],[2.29,6.03],[2.06,6.12],[-2.06,6.12],
    [-2.29,6.03],[-2.34,5.82],[-1.36,1.48]];
  const first=Math.PI-.93,last=2*Math.PI+.93;
  for(let i=0;i<=32;i++){
    const theta=first+(last-first)*i/32;
    outline.push([2.65*Math.cos(theta),2.65*Math.sin(theta)-1.936]);
  }
  return outline.map(([x,y])=>[x*scale,y*scale]);
}

// Route the stops and the four openings out of one piece. Inside radii
// follow those of the drawer fronts through the return at either end.
export function faceFrame(fronts){
  const s=new Skin(),D=13.6;
  const exterior=path(430.6,624.91,2.13,5,22);
  const rails=[[0,.874],[0,.39],[.126,.15],[.327,.023],[.471,0],
    [D-1.325,0],[D-.71,.149],[D-.279,.492],[D-.044,.974],[D,1.361],[D,1.493]];
  const outer=waist(s,exterior,rails);
  join(s,outer);
  const front=[],rear=[];
  for(const [x,y,w,h] of fronts){
    const rim=path(w+2.334,h+2.334,16.467,7,17);
    const aperture=waist(s,rim,[[0,-.18],[.238,0],[D-.861,0],[D-.414,-.119],
      [D-.126,-.388],[D-.023,-.601],[D,-.86]],x-178,396.5-y);
    join(s,aperture,true);
    front.push(aperture.at(-1));rear.push(aperture[0]);
  }
  cap(s,outer[0],rear,1,-1);
  cap(s,outer.at(-1),front);
  return soften(s.geometry()).rotateX(Math.PI/2);
}
