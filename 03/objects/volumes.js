// Cloth cases, leather spines, inset text blocks and sewn endbands.
// +Z points out of the shelf. The origin is midway along the foot, at the
// spine crown. Each volume uses its true measured bounds when stacking.
import * as T from '../../vendor/three.module.js';
import {Skin,group,material,mesh,repeat,tau} from '../forms.js';
import {path,cap,join,waist,soften} from '../mill.js';
const {PI,sin,cos}=Math;
const titles=[
  'SILVA','RIVERS','MOSSES','INSECTS','LEAVES','AVES','FUNGI','FLORA',
  'ALPES','THE SKY','COASTS','NOTES','RADIX','CHARTS','VALLEYS','STRATA',
  'NIVAL','ATLAS','CLIMATE','LICHENS','SEASONS','AURORA','BOTANY','NORTH',
  'ROCKS','ALGAE','PLATES','ISLANDS','FAUNA','SURVEY','GEOLOGY','ALPINE',
  'THE SEA','STONE','FERNS','THE SUN','THE MOON','CLOUDS','INDEX','TREES',
  'FJORDS','SPRING','MAPPING','WINTER','GLACIER','GARDENS','HILLS','ORCHIDS',
  'SKETCHES','ICE','SUMMER','BIRCH','MINERAL','MEADOWS','THE TIDE','SEEDS',
  'HERBS','MIRAGE','ATLAS','BIRDS','FIELD','AUTUMN','RAIN','VALLEYS'
];

// The single-channel die is drawn locally. No document scans, photographs,
// names of authors or book-cover reproductions enter the texture.
function punches(){
  if(typeof document==='undefined')return new T.Texture();
  const cell=matchMedia('(pointer:coarse)').matches?144:256;
  const size=cell*8;
  const board=document.createElement('canvas');
  board.width=board.height=size;
  const c=board.getContext('2d',{willReadFrequently:true});
  c.scale(cell/256,cell/256);c.fillStyle=c.strokeStyle='#fff';
  c.textAlign='center';c.textBaseline='middle';
  function frame(a,b,d){c.lineWidth=d;c.strokeRect(a,b,256-2*a,256-2*b)}
  function rule(a,z,b,y,d=1.6){
    c.lineWidth=d;c.beginPath();c.moveTo(a,z);c.lineTo(b,y);c.stroke();
  }
  for(const [i,title] of titles.entries()){
    c.save();c.translate((i%8)*256,Math.floor(i/8)*256);
    if(i%3!==1){frame(8,11,2.6);frame(14,17,.96)}
    else for(const y of [18,238]){rule(28,y,228,y);rule(64,y+4,192,y+4,.819)}
    for(const x of [23,233])for(const y of [28,228]){
      c.beginPath();c.arc(x,y,3.57,0,tau);c.fill();
    }
    c.font=(i%4===1?'bold 41px':'500 43px')+' Georgia, serif';
    c.fillText(title,128,89,201);
    rule(65,130,111,130);rule(145,130,191,130);
    c.font='500 25px Georgia, serif';
    c.fillText(['I','II','III','IV','V'][i%5],128,181);
    c.translate(128,130);
    for(let k=0;k<6;k++){
      c.rotate(tau/6);
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-6,-5,0,-14);c.quadraticCurveTo(6,-5,0,0);c.fill();
    }
    c.restore();
  }
  const rgba=c.getImageData(0,0,size,size).data;
  const field=new Uint8Array(size*size);
  for(let i=0;i<field.length;i++)field[i]=rgba[i*4+3];
  board.width=board.height=1;
  const t=new T.DataTexture(field,size,size,T.RedFormat);
  t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;
  t.magFilter=T.LinearFilter;t.anisotropy=8;t.needsUpdate=true;
  return t;
}

function boardGauge(w){return Math.min(3.31,1.58+w*.031)}
// Work in the book frame. Both the bent back and the sewing tape
// follow the rounded text block. Its shoulders lie between the boards.
function camber(x,gutter,rim){
  const q=2*x/gutter;
  return (rim-1.48)*Math.max(0,1-q*q);
}
export function spine(w,h,id,near){
  const s=new Skin(),n=near?27:19;
  const gutter=w-2*boardGauge(w)-.061;
  const arch=Math.min(w*.24,7.8),r=w*.5;
  const foot=.061*h,head=.941*h;
  const end=[[0,-.57,.45],[.19,-.14,.84],[.50,-.015,.96],[.71,0,.85],[1.01,0,.37],[1.28,0,0],[1.7,0,0]];
  const levels=end.slice();
  const ribs=id%4===3?[foot,head]:[foot,.22*h,.601*h,.849*h,head];
  for(const y of ribs){
    const bump=near?[[-3.3,0],[-2.13,.037],[-1.39,.724],[-.53,1.063],[.57,1.071],[1.37,.723],[2.07,.044],[3.2,0]]:
      [[-3,0],[-1.16,.881],[1.16,.881],[3,0]];
    for(const [dy,q] of bump)levels.push([y+dy,q]);
  }
  levels.push(...end.reverse().map(([y,q,f])=>[h-y,q,f]));
  const rows=levels.map(([y,q,overhang=0])=>{
    const row=repeat(n,(k)=>{
      const t=k/(n-1),a=t*PI;
      const x=cos(a)*(r+Math.min(0,q));
      const z=-(1-sin(a))*arch+sin(a)*q;
      return s.add(x,y,z,id+.023+.954*(1-t),y/h);
    });
    const t=r+Math.min(0,q);
    const lip=(x,z)=>row.push(s.add(x,y,z,id+.5+.954*x/w,y/h));
    lip(-t+.074,-arch-.364);
    lip(-t+.314,-arch-.546);
    const steps=near?18:12;
    for(let i=0;i<=steps;i++){
      const x=gutter*(i/steps-.5);
      const ledge=overhang*Math.min(1,Math.min(i,steps-i)*.76);
      lip(x,-arch-.546+camber(x,gutter,arch)-ledge);
    }
    lip(t-.314,-arch-.546);
    lip(t-.074,-arch-.364);
    return row;
  });
  join(s,rows);cap(s,rows[0],[],1,-1);cap(s,rows.at(-1));
  return soften(s.geometry());
}

function board(w,h,d,id,near){
  const s=new Skin();
  const outline=path(d,h,1.93,near?4:2);
  const r=Math.min(.697,w*.34),c=.096;
  const rows=waist(s,outline,[[0,r+c],[0,r],[r*.224,r*.29],[r,0],[w-r,0],[w-r*.224,r*.29],[w,r],[w,r+c]],0,0,
    (x,z)=>[id+.02+.96*(x/d+.5),.5-z/h]);
  join(s,rows);cap(s,rows[0],[],1,-1);cap(s,rows.at(-1));
  return soften(s.geometry()).rotateZ(-PI/2).rotateX(PI/2);
}

// Folded sections have a concave fore edge and peeking rounded corners.
// The top and bottom are cut just inside the rolled boards.
function sheets(w,h,d,near,rim){
  const s=new Skin(),rows=[];
  const boundary=path(d,h,1.04,near?3:2);
  function outline(inset){
    const ring=boundary(inset);
    // Sample within the shallow pocket, not only along its two darkest
    // edges at the spine and fore edge. The short row also serves the GI.
    const result=[];
    for(const [i,p] of ring.entries()){
      const q=ring[(i+1)%ring.length];
      result.push(p);
      if(Math.abs(p[0]-q[0])<30)continue;
      for(const t of near?[.027,.069,.147,.284,.51,.736,.894,.967]:[.065,.243,.574,.924])
        result.push([p[0]+(q[0]-p[0])*t,p[1]]);
    }
    return result;
  }
  const sections=near?Math.ceil(w/2.47):Math.ceil(w/5.46);
  for(let j=0;j<=sections;j++){
    for(const f of (j===sections?[0]:near?[0,.21,.73]:[0,.55])){
      const u=(j+f)/sections;
      const x=w*(u-.5);
      const lap=f===0?.184:.049+.046*sin(1.3*j);
      rows.push(outline(lap).map(([a,b])=>{
        const z=a+(2.28*sin(u*PI)+.06*cos(2.43*j))*Math.max(0,-a/d*2)+
          camber(x,w,rim)*Math.max(0,a/d*2);
        return s.add(x,-b,z,x,j+f);
      }));
    }
  }
  join(s,rows,true);cap(s,rows[0],[],0,-1);cap(s,rows.at(-1),[],0,1);
  return soften(s.geometry());
}

function endband(g,m,y,rim,gutter,seed,near){
  const s=new Skin(),width=gutter-.04;
  const periods=Math.round(width/(.531+.041*sin(seed*2.441)));
  const n=near?4*periods:21;
  const rows=repeat(n+1,k=>{
    const x=width*(k/n-.5);
    const centre=-rim-1.514+camber(x,gutter,rim);
    return repeat(near?14:10,(_,a)=>{
      // A canted wrap. Use the continuous thread phase as the coordinate
      // so the two colours and the nap follow the raised strand.
      const t=k/n*periods+.18*cos(tau*a)+.063*sin(tau*a);
      const r=near?.922-.111*(.5+.5*cos(t*tau))**2:.886;
      return s.add(x,y+r*cos(a*tau),centre+r*sin(a*tau),t,seed);
    });
  });
  join(s,rows,true);cap(s,rows[0],[],0,-1);cap(s,rows.at(-1),[],0,1);
  mesh(g,m,soften(s.geometry()));
}

export function bindery(mat){
  const mask=punches();
  const colours=[0x24443b,0x85382c,0xa87335,0x4e3126,0x345166,0x3b3227,0x732f26,0x2f4945,
    0xac9c72,0x333638,0x52432c,0x464f38,0x8f6144,0x2c3433,0x78602d,0x593a2b];
  const coatings=new Map();
  function skin(id){
    id%=colours.length;
    if(!coatings.has(id)){
      const m=material(mat,'binding','plain',colours[id],{map:mask,roughness:.65});
      coatings.set(id,m);
    }
    return coatings.get(id);
  }
  const paper=material(mat,'textblock','plain',0xdec397,{roughness:.846});
  const sewn=material(mat,'band','plain',0x92522d,{roughness:.714});
  function volume(parent,id,color,w,h,d,near=false){
    const g=group(parent,'Volume '+titles[id],0,0,0);
    const leather=skin(color),rim=Math.min(.24*w,7.8);
    const width=boardGauge(w);
    mesh(g,leather,spine(w,h,id,near));
    const guard=board(width,h,d-rim-.563,id,near);
    for(const side of [-1,1]){
      // Negative UV.x differentiates boards from the curved, tooled spine.
      const geom=guard.clone(),uv=geom.attributes.uv;
      for(let i=0;i<uv.count;i++)uv.setX(i,-1-uv.getX(i));
      mesh(g,leather,geom,side*w*.5-(side>0?width:0),h*.5,-.5*(d+rim+.563));
    }
    const gutter=w-2*width-.061;
    mesh(g,paper,sheets(gutter,h-6.2,d-rim-3.82,near,rim),0,h*.5,-(d+rim-2.52)*.5);
    for(const y of [2.161,h-2.161])endband(g,sewn,y,rim,gutter,id,near);
    // Saved on the construction group only, discarded during batching.
    g.userData.bound=[w,h,d];
    return g;
  }
  return {volume};
}
export function bounds(g){
  g.updateMatrix();
  const m=new T.Matrix4(),bounds=new T.Box3(),p=new T.Vector3();
  for(const o of g.children){
    o.updateMatrix();
    m.multiplyMatrices(g.matrix,o.matrix);
    const a=o.geometry.attributes.position;
    for(let i=0;i<a.count;i++)bounds.expandByPoint(p.fromBufferAttribute(a,i).applyMatrix4(m));
  }
  return [bounds.min,bounds.max].map(v=>v.toArray().map(x=>x*1000));
}
export function shelve(g,x,y,z,roll=0,yaw=0,align=0){
  g.rotation.set(0,yaw,roll,'YXZ');
  g.position.set(0,0,0);
  const [[a,b,c],[A,B,C]]=bounds(g);
  const dx=x-(align<0?a:align>0?A:(a+A)*.5);
  g.position.set(dx*.001,(y-b)*.001,(z-(c+C)*.5)*.001);
  return {left:a+dx,right:A+dx,top:y+B-b,depth:C-c};
}
