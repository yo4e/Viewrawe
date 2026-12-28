// Break up the spaces between the original 583 pieces of bark and
// perlite. All lengths in the local pot frame in millimetres. The bed
// triangle under a particle is authoritative, not a resampled sine wave.
import * as T from '../../vendor/three.module.js';
import {Skin,mesh,group,material,repeat,rnd,tau} from '../forms.js';
import {join,soften} from '../mill.js';
import {supports} from './pots.js';
const {floor,sin,cos,min,max,hypot,sqrt,abs,ceil}=Math;

function bedSampler(g){
  const p=g.attributes.position,I=g.index.array;
  const vertices=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000));
  const bin=v=>floor((v+54)/3);
  const cells=Array.from({length:36*36},()=>[]);
  for(let k=0;k<I.length;k+=3){
    const a=vertices[I[k]],b=vertices[I[k+1]],c=vertices[I[k+2]];
    if(min(a.y,b.y,c.y)<97)continue;
    const d=b.clone().sub(a),e=c.clone().sub(a),det=d.x*e.z-d.z*e.x;
    if(det>=-1e-8)continue;
    const start=bin(min(a.x,b.x,c.x)),end=bin(max(a.x,b.x,c.x));
    const y0=bin(min(a.z,b.z,c.z)),y1=bin(max(a.z,b.z,c.z));
    const t={a,d,e,det};
    for(let i=start;i<=end;i++)for(let j=y0;j<=y1;j++)cells[i+36*j].push(t);
  }
  return (x,z)=>{
    for(const {a,d,e,det} of cells[bin(x)+36*bin(z)]){
      const u=((x-a.x)*e.z-(z-a.z)*e.x)/det;
      const v=((z-a.z)*d.x-(x-a.x)*d.z)/det;
      if(min(u,v,1-u-v)>=-1e-6)return a.y+u*d.y+v*e.y;
    }
    throw Error('Missing soil support '+x+'/'+z);
  };
}

// A small footprint grid for Poisson-like rejection. Long splinters are
// covered by a chain of overlapping discs. Narrow clearances around stems
// are measured from the assembled cross-sections near the soil line.
function clearance(pot){
  const cells=Array.from({length:48*48},()=>[]);
  function disc(x,z,r,store=false){
    if(!store&&x*x+z*z>(49.77-r)**2)return false;
    const ix=max(0,floor((x-r)/2.4+24)),ex=min(47,floor((x+r)/2.4+24));
    const iz=max(0,floor((z-r)/2.4+24)),ez=min(47,floor((z+r)/2.4+24));
    const disk=store?{x,z,r}:null;
    for(let i=ix;i<=ex;i++)for(let j=iz;j<=ez;j++){
      const cell=cells[i+j*48];
      if(store)cell.push(disk);
      else for(const other of cell)if((x-other.x)**2+(z-other.z)**2<(r+other.r)**2)return false;
    }
    return true;
  }
  const bits=pot.getObjectByName('Perlite and bark');
  const read=(p,j)=>new T.Vector3().fromBufferAttribute(p,j).multiplyScalar(1000);
  let first=0;
  for(const [x,z,,end] of bits.userData.grains){
    const I=bits.geometry.index.array,P=bits.geometry.attributes.position;
    let radius=0;
    for(let j=first;j<3*end;j++){
      const pt=read(P,I[j]);
      radius=max(radius,hypot(pt.x-x,pt.z-z));
    }
    disc(x,z,radius+.006,true);
    first=3*end;
  }
  for(const blade of pot.children){
    if(!blade.isMesh||blade.material.userData.finish!=='rib')continue;
    const {position:p,uv}=blade.geometry.attributes;
    let n=1;
    while(uv.getY(n)===uv.getY(0))n++;
    let last;
    for(let j=0;j<p.count-2;j+=n){
      const v=repeat(n,i=>read(p,j+i)),q=new T.Vector3();
      for(const a of v)q.add(a);
      q.multiplyScalar(1/n);
      if(q.y>111||q.y<87){last=null;continue}
      const radius=max(...v.map(a=>hypot(a.x-q.x,a.z-q.z)))+.18;
      disc(q.x,q.z,radius,true);
      if(last)for(const t of [.2,.4,.6,.8]){
        const b=q.clone().lerp(last.q,t);
        disc(b.x,b.z,max(radius,last.radius),true);
      }
      last={q,radius};
    }
  }
  return disc;
}

export function scatter(pot,target,m,seed){
  const random=rnd(seed),yAt=bedSampler(pot.getObjectByName('Soil bed').geometry);
  const clear=clearance(pot);
  const s=new Skin(),grains=[],totals=[0,0,0,0];
  function site(){
    const r=sqrt(random())*49.5,a=random()*tau;
    return [r*cos(a),r*sin(a)];
  }
  function end(type){
    totals[type-4]++;
    grains.push(s.index.length/3);
  }
  // Coir and flattened woody slivers. The projected envelope between
  // two successive sections lies inside the inflated endpoint discs.
  for(let k=0;k<1850;k++){
    const fiber=k>=520,type=fiber?5:7;
    const n=fiber?4:5,count=fiber?7:5;
    const [x,z]=site(),t=tau*random(),c=cos(t),d=sin(t);
    const L=fiber?.96+random()*2.23:1.32+random()*1.74;
    const w=fiber?.062+.093*random():.211+.347*random();
    const h=fiber?w:w*(.36+.416*random());
    const bend=w*(random()-.5)*(fiber?7.8:2.46);
    const tone=random(),lift=(fiber?.325:.178)*random();
    const support=[];
    for(let i=0;i<count;i++){
      const u=2*i/(count-1)-1;
      const v=u*u*bend;
      const breadth=(i===0||i===count-1)?.01:(.673+.274*random())*(fiber?1:1.-.276*abs(u));
      const a=x+u*c*L-d*v,b=z+u*d*L+c*v;
      const extra=abs(bend)*(4*abs(u)/(count-1)+4/(count-1)**2);
      const r=hypot(w,L/(count-1))+extra+.008;
      if(!clear(a,b,r))break;
      support.push({a,b,u,breadth,r});
    }
    if(support.length<count)continue;
    const rows=support.map(({a,b,u,breadth,r},i)=>{
      clear(a,b,r,true);
      const y=yAt(a,b)+.086*h+lift*u*u;
      if(!i||i===count-1)return Array(n).fill(s.add(a,y,b,type,tone));
      return repeat(n,(_,t)=>{
        const theta=t*tau+(.62*random()-.31)*.592;
        const v=w*breadth*cos(theta);
        return s.add(a-d*v,y+h*breadth*sin(theta),b+c*v,type,tone);
      });
    });
    join(s,rows);end(type);
    if(totals[1]>=172)break;
  }
  // Dark crumbs and chips of porous mineral. Unequal horizontal radii,
  // non-concentric courses and independently broken upper surfaces.
  for(let i=0;i<12036;i++){
    const [x,z]=site();
    const dense=.43+.19*cos(x*.406-z*.231)+.197*sin(z*.59+.36*sin(x));
    const r=(i<1801?.48+.871*random():.201+.504*random())*(.79+.45*dense);
    if(!clear(x,z,r))continue;
    if(random()>min(1,.41+.924*dense))continue;
    clear(x,z,r,true);
    const type=random()<.061?6:4;
    const n=r>.87?7:r>.57?6:5;
    const t=random()*tau,c=cos(t),d=sin(t);
    const h=r*(.445+.548*random()),w=r*(.51+.478*random());
    const tone=random(),jitter=repeat(n,()=>random()*.343+.65);
    const y=yAt(x,z)-h*(.026+.213*random());
    const layers=r>.669?[[-1,0],[-.34,.82],[.209,1],[.727,.704],[1,0]]:
      [[-1,0],[-.184,1],[.632,.84],[1,0]];
    const rings=layers.map(([height,size])=>{
      const uShift=r*(1-size)*.201*(random()-.5),vShift=w*(1-size)*.23*(random()-.5);
      if(!size)return Array(n).fill(s.add(x+uShift,y+height*h,z+vShift,type,tone));
      return repeat(n,(j,u)=>{
        const k=size*(.793+.207*random())*jitter[j];
        const a=u*tau+.41*(random()-.5);
        const v=r*k*cos(a),l=w*k*sin(a);
        return s.add(x+v*c-l*d+uShift,y+h*(height+.189*(random()-.5)),z+v*d+l*c+vShift,type,tone);
      });
    });
    join(s,rings);end(type);
    if(totals[0]+totals[2]>=2368)break;
  }
  const item=mesh(target,m,soften(s.geometry()));
  item.name='Root zone';
  item.userData={grains,totals};
  return item;
}

export function loam(root,mat){
  const layer=new T.Group();
  const m=material(mat,'loam','plain',0x402514,{roughness:.904},0x472e1b);
  for(const [i,{kind,p,scale}] of supports.entries()){
    const target=group(layer,kind+' litter',...p);
    target.scale.setScalar(scale);
    scatter(root.getObjectByName(kind),target,m,740787+78*i);
  }
  return layer;
}
