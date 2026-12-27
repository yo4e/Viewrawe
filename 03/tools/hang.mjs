// Assemble the colliders in the exact local frame used for the lounge
// chair. Also write the initial, hand-arranged free shape of the throw.
import * as T from '../../vendor/three.module.js';
import {cushions,arm,crown,seat} from '../objects/cushions.js';
import {knit} from '../objects/stitch.js';
import {smooth,mix,tau} from '../forms.js';
import {openSync,writeSync,closeSync} from 'node:fs';
const {min,max,cos,sin,abs,hypot,PI}=Math;
const V=(...a)=>new T.Vector3(...a);
const m=new T.MeshStandardMaterial(),g=new T.Group();
cushions(g,{face:m,side:m,cord:m,button:m});
g.updateMatrixWorld(true);
const cloth=openSync(process.argv[2],'w');
const parts=g.children.filter(o=>!['Right arm','Right arm | welt'].includes(o.name));
const layout={cols:71,rows:209,arm:89};
const {cols,rows}=layout;
const write=a=>writeSync(cloth,a);
write(new Uint32Array([cols+1,rows+1,layout.arm,parts.length]));
write(new Float32Array([knit.w,knit.c]));
for(const o of parts){
  const p=o.geometry.attributes.position;
  const data=new Float32Array(p.count*3);
  for(let i=0;i<p.count;i++){
    const v=V().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld);
    v.multiplyScalar(1000).toArray(data,3*i);
  }
  const idx=o.geometry.index;
  write(new Uint32Array([p.count,idx.count/3]));
  write(data);write(new Uint32Array(idx.array));
}
const arr=new Float32Array((cols+1)*(rows+1)*3);
function foldOver(point,u){
  const z0=347.66;
  if(point.z<z0||point.x<-248)return;
  const dist=point.z-z0;
  const q=min(PI*.5,dist/91);
  const radius=max(87,point.y-372);
  const f=smooth((point.x+248)/54);
  point.y=mix(point.y,372+radius*cos(q)-max(0,dist-91*PI*.5),f);
  point.z=mix(point.z,z0+radius*sin(q),f);
}
for(let i=0;i<=cols;i++){
  const v=i/cols,z=-57.9+356*v;
  const y=crown(z);
  const {w,c}=knit;
  const hanging=.57*sin(tau*(2.73*v+.031))+.43*cos(tau*(3.411*v-.269))+.76;
  const gather=9.4*cos(tau*(3.114*v+.163))+.63*11.74*sin(9.14*v);
  const knee=-238+6.31*sin(17*v);
  const free=cos(tau*v*1.941)+.817*sin(tau*v*3.4-.317);
  const outer=[
    V(-494-22*hanging,83+9*free,z+38+gather),
    V(-484-22*hanging,216+11*free,z+33+gather*.67),
    V(-473-8*hanging,374,z+17),
    V(-458,y-104,z+11),
    V(-452,y-52,z+4),
    V(-437,y-13,z+2),
    V(-406,y+19,z+1),
    V(-360,y+21,z)
  ];
  const inner=[outer.at(-1),
    V(-314,y+19,z+.8),V(-279,y-6,z+3),
    V(-259,y-56,z+12),V(knee-6,502,z+25+18*v*v),
    V(knee+41,468,z+44+54*v*v),
    V(-118,472,z+64+76*v*v),
    V(-35,475,z+87+87*v*v),
    V(48+gather*.33,474,z+84+112*v*v),
    V(137+gather*.61,472,z+103+127*v*v),
    V(249+gather*.31,472,z+135+103*v*v),
    V(308,471,z+177+61*v*v)
  ];
  const segments=[outer.reverse(),inner].map(a=>new T.CatmullRomCurve3(a));
  const lengths=segments.map(c=>c.getLength());
  for(let j=0;j<=rows;j++){
    const u=j/rows;
    const s=(j-layout.arm)*c-6.3*sin(12*v)-10.5*free-9.87*cos(4.8*v);
    const k=s<0?0:1;
    if(abs(s)>lengths[k])throw Error('Initial profile too short');
    const at=abs(s)/lengths[k],curve=segments[k];
    const p=curve.getPointAt(at);
    const tangent=curve.getTangentAt(at).multiplyScalar(k?1:-1);
    const phase=3.917*v+.197*sin(5.4*u+1.84*v)+.122*cos(9.7*u-3.91*v)+.067*sin(13*v+9*u);
    const ridges=(.5+.5*sin(tau*phase))**1.731;
    const smaller=(.5+.5*cos(tau*(7.14*v-.244*cos(5.6*u-8.17*v)+1.742*u)))**2;
    const amplitude=23.821+23.191*cos(PI*u)**2+29.81*smooth((u-.62)/.28);
    const along=Math.exp(-(((u-.758-.071*(v-.5))/.034)**2));
    const bias=Math.exp(-(((v-.79)/.242)**2));
    const bulk=amplitude*ridges+10.93*smaller+37.873*along*bias;
    p.x-=tangent.y*bulk;p.y+=tangent.x*bulk;
    p.z+=4.1*ridges*sin(tau*(1.77*v+2.29*u))+.72*cos(tau*(v*12.81));
    foldOver(p,u);
    p.toArray(arr,3*(j*(cols+1)+i));
  }
}
write(arr);
closeSync(cloth);
console.log({nodes:arr.length/3,dimensionsMM:[cols*knit.w,rows*knit.c]});
