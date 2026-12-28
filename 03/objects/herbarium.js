// Three separate sheets below a window mat and a pane. The outer rail,
// sight edge and mat are all swept along four mitres in the same frame.
import * as T from '../../vendor/three.module.js';
import {group,mesh,material,Skin,repeat} from '../forms.js';
import {block,soften,join} from '../mill.js';
import {millwork} from './joinery.js';
import {surround} from './mould.js';
const Z=22.71;
// The front pair used to line up almost exactly with the projecting sill
// in the entrance camera. Recut both prints and their rails, retaining
// the physical depth of the glazing and of the hooks behind them.
const previous=[
  ['polypody',865,1340,-1940,-.006741,1],
  ['laurel',-1078,1344,-1940,.004471,1],
  ['rowan',-971,1285,2160,-.004865,1]
];
const plates=[
  ['polypody',813,1390,-1940,-.006741,.875],
  ['laurel',-1048,1392,-1940,.004471,.875],
  previous[2]
];
export async function loadSheets(){
  const loader=new T.TextureLoader(),pages={};
  await Promise.all([...plates.map(([key])=>key),'lakeshore','dyestuff','laid'].map(async key=>{
    const t=await loader.loadAsync('03/'+key+'.webp');
    t.colorSpace=T.SRGBColorSpace;t.anisotropy=8;
    if(key==='dyestuff'){
      t.flipY=false;
      t.magFilter=T.NearestFilter;
      t.minFilter=T.LinearMipmapLinearFilter;
    }
    pages[key]=t;
  }));
  return pages;
}
export function printPanes(){
  return plates.map(([key,x,y,z,angle,k])=>{
    const sign=z<0?1:-1;
    return {key,w:.292*k,h:.402*k,smallPane:true,
      origin:new T.Vector3(x*.001,y*.001,(z+sign*Z)*.001),
      normal:new T.Vector3(0,0,sign),
      axis:new T.Vector3(sign*Math.cos(angle),Math.sin(angle),0)};
  });
}
const rail=[
  [.11,2.1],[19.532,2.1],[20.28,2.559],[20.81,3.341],[20.986,4.298],
  [20.971,27.139],[20.763,28.37],[20.143,29.15],[19.121,29.44],
  [16.171,29.477],[15.416,29.958],[14.523,31.341],[12.493,32.937],
  [10.493,33.031],[8.891,32.487],[7.369,31.297],[6.553,30.43],
  [5.817,30.493],[5.118,31.214],[4.454,31.17],[4.26,30.479],[4.206,29.682],
  [3.981,29.328],[.094,29.227],[.094,27.338],[4.617,27.278],[4.631,7.221],[.11,7.123]
];
const gilt=[
  [.091,22.987],[8.111,22.987],[8.111,26.939],[7.791,27.162],
  [4.031,27.184],[4.012,29.113],[3.84,29.417],[3.54,29.544],[3.17,29.473],
  [3.01,29.127],[2.81,28.932],[2.573,28.966],[2.355,29.379],[2.063,29.623],
  [1.731,29.734],[1.033,29.71],[.469,29.317],[.136,28.868],[.082,26.621]
];
// Pulp bevel at the picture opening and the soft white edge of the mat.
const mount=[
  [.0,18.091],[8.6,18.091],[28.04,18.091],[30.688,18.091],
  [30.688,20.43],[17.2,20.43],[4.78,20.43],[2.591,20.43],
  [2.381,20.38],[.076,18.294]
];

function cutMat(g,m){
  const s=new Skin(),rings=mount.map(([r,z])=>{
    const w=115+r,h=161+r,u=19,v=26;
    const node=(x,y)=>s.add(x*w,y*h,z,r,z);
    return [...repeat(u,(_,t)=>node(2*t-1,-1)),...repeat(v,(_,t)=>node(1,2*t-1)),
      ...repeat(u,(_,t)=>node(1-2*t,1)),...repeat(v,(_,t)=>node(-1,1-2*t))];
  });
  join(s,rings,true);s.bridge(rings.at(-1),rings[0],true);
  mesh(g,m,soften(s.geometry())).name='Window mat';
}

// Fit the back pads to uneven plaster. Sample the actual gable under
// each corner, then interpolate the shallow wedge across the felt.
function support(g,wall,m,name,u,v,w,h){
  g.updateWorldMatrix(true,false);wall.updateWorldMatrix(true,false);
  const ray=new T.Raycaster();
  ray.ray.direction.set(0,0,-1).transformDirection(g.matrixWorld);
  const height=(a,b)=>{
    ray.ray.origin.set(.001*(u+w*a),.001*(v+h*b),.03).applyMatrix4(g.matrixWorld);
    return 30.-ray.intersectObject(wall,false)[0].distance*1e3;
  };
  const A=height(-.5,-.5),B=height(.5,-.5),C=height(-.5,.5),D=height(.5,.5);
  const item=block(g,m,u,v,0,w,h,7,.596);
  const {position:p}=item.geometry.attributes;
  for(let i=0;i<p.count;i++){
    const a=p.getX(i)*1000/w+.5,b=p.getY(i)*1000/h+.5;
    const z=((1-a)*A+a*B)*(1-b)+((1-a)*C+a*D)*b+.074;
    p.setZ(i,.001*(z+(7.424-z)*(p.getZ(i)*1e3/7+.5)));
  }
  item.name=name;
}
export function pictures(root,mat,pages={},rehung=true){
  const w=millwork(mat);
  const lacquer=w.timber(0x452f23,.348);
  const leaf=material(mat,'chased','metal',0xddb56c,{roughness:.351,metalness:.79});
  const pulp=material(mat,'matBoard','plain',0xe5d8c1,{roughness:.911});
  const ground=material(mat,'kraft','plain',0x69492c,{roughness:.913});
  const brace=material(mat,'plainRecess','plain',0x2a2119,{roughness:.842});
  const frames=[];
  for(const [name,x,y,z,angle,k] of (rehung?plates:previous)){
    const g=group(root,'Herbarium '+name,x,y,z,z<0?0:Math.PI);
    g.rotation.z=angle;
    g.scale.set(k,k,1);
    // Rails have an interior rabbet. The plate, glass and mat extend
    // through the sight edge but stay clear of the corner of the wood.
    surround(g,lacquer,w.mark,0,0,284.2,376.2,rail,{name:'Fluted frame',pitch:23});
    surround(g,leaf,null,0,0,276,368,gilt,{name:'Water gilt',pitch:21});
    cutMat(g,pulp);
    const back=block(g,ground,0,0,12.591,292.86,384.39,10.228,.417);
    back.name='Backing';
    // Follow the paper size so the backing has the same light addresses
    // as the earlier full-size panel. Check actual indices in rehang.py.
    back.userData.pitch=.092*k;
    for(const d of [-1,1]){
      const wall=root.getObjectByName(z<0?'North gable':'South gable');
      support(g,wall,brace,'Bumper',d*131,-176,10.73,12.292);
      support(g,wall,brace,'Bracket',d*86,165,20.24,34.91);
    }
    const paper=material(mat,'engraving','paper',0xfffefc,{
      map:pages[name]||new T.Texture(),roughness:.866
    },0xc7b998);
    const page=mesh(g,paper,new T.PlaneGeometry(.24,.336,26,33),0,0,18.008);
    page.name='Herbarium sheet';
    const glass=material(mat,name,'plain',0xffffff,{transparent:true,depthWrite:true});
    glass.userData.reflector=glass.userData.printPane=name;
    mesh(g,glass,new T.PlaneGeometry(.292,.384),0,0,Z).name='Glazing';
    frames.push(g);
  }
  return frames;
}
