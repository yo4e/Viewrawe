import * as T from '../../vendor/three.module.js';
import {Skin,material,group,mesh,smooth,mix} from '../forms.js';
import {millwork} from './joinery.js';
import {cap,soften} from '../mill.js';
import {roof} from './timber.js';
const {min,max,abs,ceil,sin,cos,hypot}=Math;
const {slope,ridge,width,front,back,bents}=roof;
export const lights=[
  {x0:-810,x1:510,y0:1150,y1:2140,z:front},
  {x0:512,x1:1180,y0:827,y1:1624,z:back}
];
const knee=ridge-width*slope;
const ceiling=x=>ridge-abs(x)*slope;
function stations(stops,step=39){
  const list=Array.from(new Set(stops)).sort((a,b)=>a-b),out=[list[0]];
  for(let i=1;i<list.length;i++){
    const a=list[i-1],b=list[i],n=ceil((b-a)/step);
    if(b-a<.1)continue;
    for(let j=1;j<n;j++)out.push(mix(a,b,j/n));
    out.push(b);
  }
  return out;
}
function field(x,z,alt){
  const a=sin(x*.00931+z*.0187+alt)*cos(.01597*x-alt);
  const b=sin(.029*z-.00071*x+alt)+cos(x*.0419+z*.0261);
  const c=cos(.05961*x-.028*z+alt);
  return .648+.311*a+.119*b+.069*c;
}
// A single triangulation meets the neighbours on each edge. UVs are
// measured in metres along the face instead of being fit to each piece.
function sheet(g,m,name,X,Y,flip,place,inside){
  const s=new Skin(),points=new Map();
  const id=(x,y,z,u,v)=>{
    const key=[x,y,z].map(k=>Math.round(k*10000)).join(',');
    if(!points.has(key))points.set(key,s.add(x,y,z,u*.001,v*.001));
    return points.get(key);
  };
  const rows=Y.map(y=>X.map(x=>place(id,x,y)));
  for(let j=1;j<Y.length;j++)for(let i=1;i<X.length;i++){
    if(inside&&!inside((X[i-1]+X[i])*.5,(Y[j-1]+Y[j])*.5))continue;
    const a=rows[j-1],b=rows[j];
    if(flip)s.quad(a[i-1],b[i-1],b[i],a[i]);
    else s.quad(a[i-1],a[i],b[i],b[i-1]);
  }
  // Omit unused vertices inside the window openings.
  const out=new Skin(),remap=new Map();
  for(const i of s.index){
    if(!remap.has(i)){
      remap.set(i,out.p.length/3);
      out.p.push(...s.p.slice(i*3,i*3+3));out.uv.push(s.uv[i*2],s.uv[i*2+1]);
    }
    out.index.push(remap.get(i));
  }
  const item=mesh(g,m,out.geometry());
  item.name=name;return item;
}
export function plaster(root,mat){
  const g=group(root,'Lime plaster');
  function wet(name,c){
    const m=material(mat,name,'plaster',c,{roughness:.924});
    m.color.setHex(c);delete m.userData.project;m.userData.fine=false;
    return m;
  }
  const lime=wet('wash',0xd1bb98),chalk=wet('shallow',0xe4dac5);
  const Z=stations([front,back,...bents.flatMap(z=>[z-72,z,z+72])]);
  const Y=stations([0,124,777,...lights.flatMap(l=>[l.y0,l.y1]),knee,ridge,2169,2941]);
  const E=stations([0,width,108,987,1756,...lights.flatMap(l=>[abs(l.x0),abs(l.x1)]),
    ...Y.filter(y=>y>knee).map(y=>(ridge-y)/slope)],31);
  const X=[...E.slice(1).reverse().map(x=>-x),...E];
  const scale=hypot(1,slope);
  const parts=[];
  for(const sign of [-1,1]){
    const s=sign<0?'West ':'East ';
    parts.push(sheet(g,chalk,s+'soffit',E,Z,sign<0,(id,u,z)=>{
      const border=min(u,width-u,z-front,back-z);
      const shift=field(u,z,sign*3.13)*smooth(border/39);
      return id(u*sign,ceiling(u)+shift,z,u*scale,z);
    }));
    parts.push(sheet(g,lime,s+'wall',Z,Y.filter(y=>y<=knee),sign<0,(id,z,y)=>{
      const border=min(knee-y,y,z-front,back-z);
      const shift=field(z,y,sign*1.19)*smooth(border/43);
      return id(sign*(width+shift),y,z,z,y);
    }));
  }
  for(const {x0,x1,y0,y1,z} of lights){
    parts.push(sheet(g,lime,z<0?'North gable':'South gable',X,Y,z>0,(id,x,h)=>{
      const y=min(h,ceiling(x));
      const opening=max(x0-x,x-x1,y0-y,y-y1);
      const border=min(opening,width-abs(x),y,ceiling(x)-y);
      const shift=field(x,y,z*.017)*smooth(border/45);
      return id(x,y,z+Math.sign(z)*shift,x,y);
    },(x,y)=>x<x0||x>x1||y<y0||y>y1));
  }
  return parts;
}


// A stepped skirting. The corner cuts are true opposing mitres; straight
// lengths stop before each post. A tiny easing on the top catches light.
const profile=[
  [.21,.51],[39.9,.51],[41.11,.62],[41.91,1.26],[42.12,3.92],[41.74,6.58],
  [40.42,9.16],[37.67,11.35],[34.41,12.16],[30.34,12.42],[30.18,15.03],
  [29.91,15.66],[28.32,15.73],[28.32,33.8],[28.32,69.9],[28.32,108.6],[28.32,131.78],
  [27.93,132.24],[25.06,132.4],[25.06,135.23],[26.74,135.71],[29.13,137.02],
  [30.4,139.28],[30.36,141.1],[29.31,142.66],[26.91,144.13],[23.58,144.6],
  [23.41,145.03],[23.22,147.36],[21.81,147.38],[19.89,148.17],[17.32,150.08],
  [15.86,152.92],[15.31,156.58],[15.07,157.65],[13.67,158.11],[12.07,158.14],
  [12.03,160.04],[11.76,161.33],[10.59,161.8],[.21,161.82],[.21,101.],[.21,53.]
];
export const opening={left:-625,right:385};
export function skirting(root,mat){
  const w=millwork(mat),g=group(root,'Skirting'),out=[];
  const stain=w.timber(0x6c442c,.486);
  function trim(x,z,yaw,length,left,right,axis){
    const a=group(g,'Ogee',x,0,z,yaw);
    const s=new Skin();
    const n=ceil(length/51);
    let last;
    for(let j=0;j<=n;j++){
      const loop=profile.map(([depth,h])=>{
        const u=mix(left?depth:0,length-(right?depth:0),j/n);
        return s.add(u,h,depth);
      });
      if(!j)cap(s,loop,[],0,-1);
      if(last)s.bridge(last,loop);
      if(j===n)cap(s,loop,[],0,1);
      last=loop;
    }
    const part=w.mark(mesh(a,stain,soften(s.geometry())),axis);
    part.name='Ogee '+out.length;out.push(part);
  }
  const d=.22;
  trim(-width+d,front,0,2*(width-d),true,true,0);
  trim(opening.left-d,back,Math.PI,opening.left+width-2*d,false,true,0);
  trim(width-d,back,Math.PI,width-opening.right-2*d,true,false,0);
  for(let j=0;j<=bents.length;j++){
    const a=j===0?front+d:bents[j-1]+68+d;
    const b=j===bents.length?back-d:bents[j]-68-d;
    trim(width,a,-Math.PI/2,b-a,j===0,j===bents.length,2);
    trim(-width,b,Math.PI/2,b-a,j===bents.length,j===0,2);
  }
  return out;
}
