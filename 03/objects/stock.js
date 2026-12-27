// Local x,y are the section. Local z follows the tree. End cuts are
// functions over the section, so a rafter can have both a plumb cut
// and a birdsmouth while using exactly the same longitudinal growth.
import * as T from '../../vendor/three.module.js';
import {Skin,material,mesh,repeat,tau,mix,smooth} from '../forms.js';
import {soften} from '../mill.js';

const {min,max,ceil,abs,sin,cos,pow}=Math;
const rot=(i,x,y)=>[[x,y],[-y,x],[-x,-y],[y,-x]][(i+4)%4];
const fixed=x=>typeof x==='function'?x:()=>x;
const block=18;
const at=(low,high,n)=>repeat(n,(_,v)=>mix(low,high,v));

export function stockMaterials(mat){
  const make=(name,color,roughness,reflectance=color)=>{
    const m=material(mat,name,'timber',color,{vertexColors:true,roughness},reflectance);
    m.color.setHex(color);
    delete m.userData.project;
    return m;
  };
  return {beam:make('hewn',0x895c3c,.699,0x7f5638),pin:make('trenail',0xad8155,.544,0x947353)};
}

function section(width,height,r,n,step,sockets,crease){
  const points=[];
  for(let face=0;face<4;face++){
    const w=(face%2?height:width)*.5,h=(face%2?width:height)*.5;
    const a=h-r,b=w-r;
    const stops=sockets.some(p=>p.face===face)?[-a,-block,block,a]:[-a,a];
    if(crease&&face%2===0)stops.push(face===0?crease:-crease);
    stops.sort((a,b)=>a-b);
    if(stops.length>2&&a<=block)throw Error('Insufficient timber around pin');
    function add(u,v,edge,normal,seat=false){
      const [x,y]=rot(face,u,v);
      const [nx,ny]=rot(face,...normal);
      points.push({x,y,nx,ny,edge,seat,face});
    }
    for(let i=1;i<stops.length;i++){
      const bore=stops[i]===block;
      for(const v of at(stops[i-1],stops[i],bore?1:ceil((stops[i]-stops[i-1])/step))){
        add(w,v,0,[1,0],bore);
      }
    }
    for(let i=0;i<n;i++){
      const angle=i/n*Math.PI*.5;
      const g=cos(angle),k=sin(angle);
      add(b+r*g,a+r*k,k*g*2,[g,k]);
    }
  }
  return points;
}

function stations(low,high,nominal,pins,step,fillet){
  const controls=[
    {at:0,p:low,end:1},{at:fillet*.239,p:(x,y)=>low(x,y)+fillet*.239,end:.337},
    {at:fillet,p:(x,y)=>low(x,y)+fillet,end:0}
  ];
  for(const p of Array.from(new Set(pins.map(p=>p.d))).sort((a,b)=>a-b))
    controls.push({at:p-block,p:fixed(p-block),start:p},{at:p+block,p:fixed(p+block)});
  controls.push({at:nominal-fillet,p:(x,y)=>high(x,y)-fillet,end:0},
    {at:nominal-fillet*.239,p:(x,y)=>high(x,y)-fillet*.239,end:.337},
    {at:nominal,p:high,end:1});
  const rows=[];
  for(let j=1;j<controls.length;j++){
    const a=controls[j-1],b=controls[j];
    if(b.at<=a.at)throw Error('Pins too close');
    rows.push(a);
    if(a.start)continue;
    const count=ceil((b.at-a.at)/step);
    for(let i=1;i<count;i++){
      const t=i/count;
      rows.push({at:mix(a.at,b.at,t),p:(x,y)=>mix(a.p(x,y),b.p(x,y),t)});
    }
  }
  return rows.concat(controls.at(-1));
}

// The lip, bore wall and stop are part of the original closed surface.
// A second watertight body sits inside with a slightly proud end grain.
function drive(s,insert,ring,{face,d,r=9.5},w,seed,depth){
  const n=20;
  const rough=(v,t)=>.104*sin(v*3.44+seed*35)+.074*cos(v*5.1+t*.26+seed*4);
  const at=(t,rho,turn)=>{
    const a=tau*turn;
    const rad=rho+rough(a,t);
    const [x,y]=rot(face,w+t,rad*cos(a));
    return [x,y,d+rad*sin(a)];
  };
  let last;
  for(const [t,rho] of [[-depth,0],[-depth+.7,r],[-5.81,r],[-1.12,r],[-.43,r+.37],[-.25,r+1.419]]){
    const row=rho?repeat(n,(_,u)=>s.point(...at(t,rho,u),0)):
      Array(n).fill(s.point(...rot(face,w+t,0),d,0));
    if(last)s.bridge(last,row);
    last=row;
  }
  // Traverse the square clockwise as seen from inside the hole.
  // Join each straight side to exactly one quadrant of the circle.
  const h=n/4;
  for(let k=0;k<4;k++){
    const x=ring[k],y=ring[(k+1)%4],a=k*h;
    for(let j=0;j<h;j++){
      const i=(a+j+13)%n,q=j<3?x:y;
      if(j===3)s.index.push(x,y,last[i]);
      s.index.push(q,last[(i+1)%n],last[i]);
    }
  }
  last=null;
  const end=1.51+2.94*seed;
  for(const [t,rho] of [[-depth+.817,0],[-depth+1.36,r-.36],[-3.61,r-.359],[.37,r-.371],
    [end-.27,r-.667],[end+.37,r-1.123],[end+.591,r-2.209],[end+.623,r*.53],[end+.616,0]]){
    const pin=(u,thickness)=>{
      const a=tau*u,extra=smooth(t/end)*(.371*cos(2*a+seed*56)+.281*sin(5*a))*(thickness/r);
      const [,,z]=at(t,thickness,u);
      const [X,Y]=rot(face,w+t+extra,thickness?thickness*cos(a)+rough(a,t)*cos(a):0);
      const id=insert.skin.add(X,Y,thickness?z:d,(t+depth)*.001,0);
      insert.col.push(thickness*cos(a)*.001,thickness*sin(a)*.001,seed);return id;
    };
    const row=rho?repeat(n,(_,u)=>pin(u,rho)):Array(n).fill(pin(0,0));
    if(last)insert.skin.bridge(last,row,true);
    last=row;
  }
}


export function stock(g,materials,options){
  const {name,o:[ox,oy,oz],long,up,w,h,start=0,end,r=6,n=4,step=32,depth=22,
    sockets=[],seed=.5,cut=1.58,weather=1,station=step,material=materials.beam}=options;
  const low=fixed(start),high=fixed(end),len=high(0,0)-low(0,0);
  const boundary=section(w,h,r,n,step,sockets,options.crease);
  const stops=stations(low,high,len,sockets,station,cut);
  const s=new Skin(),col=[],pin={skin:new Skin(),col:[]};
  s.point=(x,y,z,edge)=>{
    col.push(.001*x,.001*y,seed);
    return s.add(x,y,z,.001*z,edge);
  };
  const group=new T.Group(),U=new T.Vector3(...up).normalize(),D=new T.Vector3(...long).normalize();
  if(abs(U.dot(D))>.00001)throw Error('Oblique frame basis');
  group.name=name;group.position.set(ox*.001,oy*.001,oz*.001);
  group.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(U.clone().cross(D),U,D));g.add(group);
  // Deviation is directed into the section. The envelope at the two
  // shoulders stays planar; fibres cannot extend through the next joint.
  const phase=seed*628.315;
  let prior,priorRow;
  for(let i=0;i<stops.length;i++){
    const stop=stops[i],lip=cut*(stop.end||0);
    const current=boundary.map(({x,y,nx,ny,edge,face})=>{
      const d=stop.p(x,y);
      const pen=.0031*x+.0083*y+.0177*d;
      const waviness=.314+.193*cos(d*.017+phase+pen)+.118*sin(.074*d-pen+.769*phase);
      const dip=pow(.5+.5*sin(.026*d+pen+face*.136+phase),4);
      const bulge=(waviness+edge*(.32+1.284*dip))*weather;
      const dist=lip+bulge;
      const u=x-nx*dist,v=y-ny*dist;
      return s.point(u,v,stop.p(u,v),max(edge*.78+dip*.19*edge,stop.end||0));
    });
    if(!i||i===stops.length-1){
      const y=i&&options.crease||0;
      const c=s.point(0,y,stop.p(0,y),0);
      const pole=Array(current.length).fill(c);
      s.bridge(current,pole,!!i);
    }
    if(prior){
      for(let j=0;j<prior.length;j++){
        const k=(j+1)%prior.length;
        const a=prior[j],b=prior[k],c=current[k],d=current[j],node=boundary[j];
        const pinhole=priorRow.start&&node.seat&&sockets.find(p=>p.face===node.face&&p.d===priorRow.start);
        if(pinhole)drive(s,pin,[a,b,c,d],pinhole,(node.face%2?h:w)*.5,((seed+.331)*j*.19779)%1,depth);
        else s.quad(a,b,c,d);
      }
    }
    prior=current;priorRow=stop;
  }
  const add=(s,m,col)=>{
    const geom=soften(s.geometry());
    geom.setAttribute('color',new T.Float32BufferAttribute(col,3));
    return mesh(group,m,geom);
  };
  const body=add(s,material,col);
  body.name=name+' • wood';
  const pins=pin.col.length?add(pin.skin,materials.pin,pin.col):null;
  if(pins)pins.name=name+' • peg';
  return {body,pins,group};
}
