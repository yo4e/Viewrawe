// The original scan is reused as a stock of 26 boards. The y marks are
// seams in the 2048 px diffuse texture. Never lay an image of an end joint
// over an uninterrupted piece of wood. U wraps only inside a single board.
import * as T from '../../vendor/three.module.js';
import {tau,mix,repeat,group,mesh,material,Skin,rnd,smooth} from '../forms.js';
import {cutout,backing} from './infill.js';
import {cap,soften,block} from '../mill.js';

const scan=[
  [49,142,1205,1662],[131,435,1465,1849],[206,339,987,1730],
  [289,138,780,1538],[366,283,947,1657],[444,33,1102,1739],
  [522,291,867,1658],[600,1032,2028],[681,207,870,1594],
  [758,690,1012,1469,2010],[837,192,1242,1658],[916,355,925,1643,1848],
  [995,188,1207,1733],[1077,952,1602,1964],[1158,158,799,1659],
  [1237,957,1574,1966],[1308,611,1258,1784],[1398,95,709,1657],
  [1477,403,1047,1856],[1555,560,1276,1811],[1638,329,906,1507],
  [1706,211,1305,1791],[1795,427,1126,1658],[1863,207,1235,1552],
  [1942,108,1139,1657],[2019,445,1468,1817]
];
const {max,min,abs,floor,ceil,sin,cos,sqrt,pow}=Math;
const joists=9,pitch=460,span=3864/scan.length;
export const limits={x0:-1932,z0:-1960,joists,span,pitch};
export function schedule(){
  const rand=rnd(68313);
  let serial=0;
  const rows=[];
  for(let band=0;band<scan.length;band++){
    const number=(band*7+5)%scan.length;
    const [v,...cuts]=scan[number],b=(scan[number+1]?.[0]??2048+scan[0][0]);
    const strips=cuts.map((point,i)=>[point+9,(cuts[i+1]??(cuts[0]+2048))-10]);
    strips.sort((a,b)=>b[1]-b[0]-a[1]+a[0]);
    // Stagger joints over the same joists. One row may run five bays.
    const code=[[2,4,3],[4,3,2],[3,2,4]][band%3];
    const course=strips.length===2?[5,4]:code;
    const rank=course.map((count,i)=>[i,count]).sort((a,b)=>b[1]-a[1]);
    let j=0;
    for(let k=0;k<course.length;k++){
      const bays=course[k],len=bays*pitch;
      const [u0,u1]=strips[rank.findIndex(([i])=>k===i)];
      const seam=.442+rand()*.311;
      const gap=.417+rand()*.487;
      const width=span-2*seam,length=len-2*gap;
      const x=limits.x0+span*band+seam,z=limits.z0+pitch*j+gap;
      rows.push({x,z,width,length,bays,u0,u1,v0:v+8,v1:b-8,
        seed:rand(),band,number,serial:++serial,reverse:rand()<.437});
      j+=bays;
    }
  }
  return rows;
}
const ringSize=16;
const power=(x,p)=>Math.sign(x)*abs(x)**p;
function fastener(s,settings){
  const {x,z,angle:a,y,size,aspect,seed}=settings;
  const tangent=cos(a),side=sin(a);
  const n=ringSize;
  // Hand-cut head, irregular around its rim, driven just below the face.
  let prev;
  for(const [height,r,w] of [[-1.883,0,1],[-1.873,.884,1],[-.511,.952,.74],
    [-.26,.926,.61],[-.106,.756,.46],[-.068,.673,.32],[-.039,.379,.112],[-.055,0,.212]]){
    const next=!r?Array(n).fill(s.add(x,y+height,z,seed,w)):repeat(n,(k,u)=>{
      const t=tau*u;
      const f=r*size*(1.+.034*sin(t*3+seed*32)+.034*cos(t*4+seed*13));
      const X=f*power(cos(t),.71)*aspect,Z=f*power(sin(t),.71);
      const tilt=height<-1?0:r*(.091*sin(t-.141)+.041*sin(t*3+seed*7))
        +.028*sin(seed*25.+t*5.69)*(.1+.9*(height>-.11));
      return s.add(x+tangent*X-side*Z,y+height+tilt,z+side*X+tangent*Z,seed,w);
    });
    if(prev)s.bridge(prev,next);
    prev=next;
  }
}

export function millBlank(stock){
  const {width:w,length:d,x:x0,z:z0,bays,u0,u1,v0,v1,reverse,seed,serial}=stock;
  const random=rnd(71619*serial),s=new Skin(),col=[],nails=new Skin(),heads=[];
  const cup=(random()-.5)*.369,datum=.061+.128*(random()-.5);
  const sway=random()-.5;
  const angle=seed*54.51;
  const top=(x,z)=>datum+cup*(2*x/w-1)**2+.077*sin(z*.011+angle)
    +sway*.14*cos(z*.004+angle-.5)+.016*sin(x*.157+z*.041+angle);
  const post=cutout(stock);
  const grain=(x,z,y,tone=1,bruise=0)=>{
    const side=min(x,w-x),end=min(z,d-z),edge=post?min(side,end,post.distance(x,z)):min(side,end);
    const k=x/w,l=z/d;
    const u=mix(u0,u1,reverse?1-l:l)/2048,v=1.-mix(v1,v0,reverse?1-k:k)/2048;
    col.push(mix(.18,tone,smooth((y+3.61)/3.428)),seed,bruise+1.-smooth(edge/3.76));
    return s.add(x+x0,y,z+z0,u,v);
  };
  // Index a small square station at each pin and triangulate its aperture
  // separately. A nail driven into the dished cavity has a real silhouette.
  let spots=repeat(bays+1,j=>j===0?23.46:j===bays?d-23.46:d*j/bays);
  let stops=[28.32,w-28.32];
  if(post){
    stops=post.move(stops,post.x);
    spots=post.move(spots,post.z);
  }
  const bevel=(len,control,step,ends)=>{
    const bounds=[0,.143,.533,1.226,2.457,5.13, ...control.flatMap(v=>[v-9,v+9])];
    bounds.push(len-5.13,len-2.457,len-1.226,len-.533,len-.143,len);
    if(ends){
      for(const u of ends){
        bounds.push(u);
        for(const v of [.188,.611,1.276,2.317])for(const sign of [-1,1]){
          const y=u+sign*v;
          if(!bounds.some(q=>abs(y-q)<.173))bounds.push(y);
        }
      }
      bounds.sort((a,b)=>a-b);
    }
    const list=[];
    for(let j=0;j<bounds.length-1;j++){
      const x=bounds[j],y=bounds[j+1],n=ceil((y-x)/step);
      for(let a=0;a<n;a++)list.push(mix(x,y,a/n));
    }
    return list.concat(len);
  };
  const X=bevel(w,stops,34,post?.x),Z=bevel(d,spots,34,post?.z);
  const edgeProfile=x=>{
    if(x<.00001)return 1.425;
    if(x<.3)return .784;
    if(x<.7)return .313;
    if(x<1.5)return .089;
    return .0;
  };
  const rows=Z.map((z,k)=>X.map((x,j)=>{
    const ex=min(x,w-x),ez=min(z,d-z);
    const a=.877+sin(.085*z+angle)*.128+.244*random();
    const b=.947+sin(.341*x+angle)*.134+.242*random();
    const notch=post?post.distance(x,z):100;
    if(notch<-.00001)return -1;
    const h=top(x,z)-edgeProfile(ex)*a-edgeProfile(ez)*b-edgeProfile(notch)*.572;
    const xx=x+.182*sin(z*.079+angle+x*.006)*(1.-smooth(ex/6));
    const zz=z+.165*cos(x*.237+angle-z*.003)*(1.-smooth(ez/6));
    return grain(xx,zz,h);
  }));
  const lastX=X.length-1,lastZ=Z.length-1;
  const lower=post&&backing(s,i=>grain(1000*s.p[3*i]-x0,1000*s.p[3*i+2]-z0,-18.772,.14));
  for(let k=0;k<lastZ;k++)for(let j=0;j<lastX;j++){
    const a=rows[k],b=rows[k+1];
    const x=(X[j]+X[j+1])*.5,z=(Z[k]+Z[k+1])*.5;
    if(post){
      if(post.distance(x,z)<0)continue;
      if(min(a[j],a[j+1],b[j],b[j+1])<0)throw Error('Notch boundary');
      lower.cell(a[j],a[j+1],b[j+1],b[j]);
    }
    if(!stops.some(t=>abs(t-x)<.001)||!spots.some(t=>abs(t-z)<.001)){
      s.quad(a[j],b[j],b[j+1],a[j+1]);continue;
    }
    const f=x+4.97*(random()-.5),g=z+4.641*(random()-.5);
    const size=2.148+.264*random(),turn=random()*tau;
    const aspect=.764+.23*random();
    const settings={x:f+x0,z:g+z0,angle:turn,y:top(f,g)-.076-.361*random(),size,aspect,seed:random()};
    const loop=repeat(ringSize,(k,t)=>{
      const u=t*tau;
      const r=size*(1+.017*cos(3*u+seed*18));
      const i=power(cos(u),.714)*r*aspect,j=power(sin(u),.714)*r;
      return [i*cos(turn)-j*sin(turn),i*sin(turn)+j*cos(turn)];
    });
    const seat=top(f,g)-settings.y+1.886;
    let prev;
    for(const [rho,depth,shade,pressure] of [[2.021,0,1,.11],[1.421,.04,.82,.47],[1.214,.286,.57,.61],
      [1.094,.641,.347,.25],[1.052,seat,.13,.06]]){
      const next=loop.map(([i,j])=>grain(f+i*rho,g+j*rho,top(f,g)-depth,shade,pressure));
      if(prev)s.bridge(prev,next);
      else cap(s,[a[j],a[j+1],b[j+1],b[j]],[next]);
      prev=next;
    }
    s.bridge(prev,Array(ringSize).fill(grain(f,g,top(f,g)-seat,.11)));
    fastener(nails,settings);heads.push(settings);
  }
  if(post)lower.close();
  else{
    const rim=[...rows[0].slice(0,lastX),...rows.slice(0,lastZ).map(r=>r[lastX]),
      ...rows[lastZ].slice(1).reverse(),...rows.slice(1).reverse().map(r=>r[0])];
    const base=rim.map(i=>grain(1000*s.p[i*3]-x0,1000*s.p[i*3+2]-z0,-18.772,.14));
    s.bridge(base,rim);
    s.bridge(Array(rim.length).fill(grain(w*.5,d*.5,-19.232,.18)),base);
  }
  const geometry=soften(s.geometry());
  geometry.setAttribute('color',new T.Float32BufferAttribute(col,3));
  return {geometry,nails:soften(nails.geometry()),heads};
}

export function boards(root,mat){
  const g=group(root,'Waxed oak');
  const oak=material(mat,'oak','floor',0xab8366,{roughness:.418,vertexColors:true},0x875b3e);
  delete oak.userData.project;
  const pin=material(mat,'cutNail','metal',0x695140,{roughness:.45,metalness:.715},0x473b31);
  const under=material(mat,'under','plain',0x261b13,{roughness:.936});
  block(g,under,0,-20.734,110,3871,2,4147);
  for(const row of schedule()){
    const {geometry,nails}=millBlank(row);
    mesh(g,oak,geometry).name='Floorboard '+row.serial;
    mesh(g,pin,nails).name='Clouts '+row.serial;
  }
}
