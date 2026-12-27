// A corded selvedge and hand-tied fringe. Every attachment is evaluated
// on the settled lattice. No separate flat strip along the curved edge.
import * as T from '../../vendor/three.module.js';
import {Skin,material,repeat,rnd,tau,mix,smooth} from '../forms.js';
import {cord as wind} from '../cord.js';
const cord=(skin,samples,n)=>wind(skin,samples,n,false,true);
import {knit} from './stitch.js';
const {PI,floor,max,min,abs,sin,cos,exp}=Math;
const vec=(...p)=>new T.Vector3(...p);

function frame(cloth,side){
  const {sample,cols,rows}=cloth;
  const limit=(side<2?rows:cols)-1,step=side<2?knit.c:knit.w;
  const point=(a,b)=>side===0?sample(b,a):side===1?sample(cols-1-b,a)
    :side===2?sample(a,b):sample(a,rows-1-b);
  const A=repeat(limit+1,i=>{
    const {p,n}=point(i,0);
    const out=p.clone().sub(point(i,1).p).normalize();
    return {p,n,out};
  });
  function at(t){
    const i=max(0,min(floor(t),limit-1)),a=A[i],b=A[i+1],f=t-i;
    const p=a.p.clone().lerp(b.p,f);
    const n=a.n.clone().lerp(b.n,f).normalize();
    const D=b.p.clone().sub(a.p).normalize();
    const out=D.clone().cross(n).normalize();
    if(out.dot(a.out)<0)out.negate();
    return {p,n,D,out};
  }
  return {at,step,limit};
}

const sample=(p,n,r,t,scale=1)=>({p:p.toArray(),n:n.toArray(),r,t,scale});

// The core closes the side of both shell meshes. A return enters the
// surface, passes along the rounded edge, then goes into the reverse face.
function rib(view,core,skin,rand){
  const {at,limit,step}=view;
  const path=repeat(limit*2+1,i=>{
    const {p,n,out}=at(i*.5);
    return sample(p.addScaledVector(out,.41),n,1.973+.061*rand(),i*step*.5,.751);
  });
  cord(core,path,8);
  // The cast-off is worked more densely than the body. Stagger the
  // heights slightly so adjacent passes of the yarn bear on one another.
  const passes=Math.round(limit*step/2.747);
  for(let i=0;i<passes;i++){
    const amount=rand()*.142+.933,spacing=rand()*.054-.027;
    const list=[
      [-.638,-3.047,.021,.793],[-.519,-2.680,1.72,1.137],[-.203,-1.283,2.219,1.366],
      [.193,.173,2.091,1.381],[.604,1.62,1.568,1.365],
      [.921,2.379,.586,1.297],[1.076,2.48,-.567,1.154],
      [1.168,1.694,-1.324,1.061],[1.263,.029,-1.601,1.129],
      [1.445,-1.548,-1.362,1.032],[1.685,-3.44,-.232,.613]
    ];
    const stitches=list.map(([u,x,z,r],k)=>{
      const where=(i+u+spacing)*limit/passes;
      const {p,n,D,out}=at(max(0,min(limit,where)));
      const point=p.addScaledVector(out,x*amount).addScaledVector(n,z<0?z*.681:z);
      return sample(point,D,r*amount,1.336*k+i*1.39);
    });
    if(i===0||i===passes-1){
      for(let h=1;h<stitches.length;h++){
        if(vec(...stitches[h].p).distanceTo(vec(...stitches[h-1].p))<.055)
          throw Error('Degenerate cast-off');
      }
    }
    cord(skin,stitches,7);
  }
}

// A pair of hitches around the cast-on edge, pinched by two turns.
// The hanging tails transition from a common twist to separate free ends.
export function fringe(view,skin,rand){
  const {at,limit}=view;
  const count=24;
  for(let k=0;k<count;k++){
    const i=limit*(k+.5+(rand()-.5)*.132)/count;
    const {p,D,n,out}=at(i);
    const down=vec(0,-1,0);
    const axis=out.clone().lerp(down,.62).normalize();
    const T=D.clone().addScaledVector(axis,-D.dot(axis)).normalize();
    const N=T.clone().cross(axis);
    if(n.dot(N)<0)N.negate();
    const roll=.51*(rand()-.5);
    function xyz(x,y,z){
      const point=p.clone().addScaledVector(T,x).addScaledVector(axis,y).addScaledVector(N,z);
      if(y>12)point.addScaledVector(down.clone().sub(axis),y-12);
      return point;
    }
    const radius=1.071+.187*rand();
    for(const sign of [-1,1]){
      const knot=[
        [5.41,-3.43,.388],[5.71,-3.58,1.922],[6.161,-2.177,3.19],
        [6.116,.813,3.474],[5.773,3.36,3.39],[4.323,5.871,2.95],
        [2.476,8.873,2.07],[1.419,10.521,1.652],[.871,11.355,.003],
        [1.287,10.763,-1.673],[2.63,8.23,-2.146],[4.887,4.81,-2.824],
        [5.584,.941,-3.172],[5.478,-2.91,-2.576],[4.322,-3.593,-.451]
      ];
      cord(skin,knot.map(([x,y,z],h)=>{
        const angle=(h-7)*.14;
        const normal=T.clone().multiplyScalar(sign*cos(angle)).addScaledVector(axis,sin(angle));
        return sample(xyz(sign*x,y,z),normal,radius*(1.154-.383*exp(-(((h-8)/1.64)**2))),h*2.36+k);
      }),8);
    }
    const wrap=repeat(37,(h,t)=>{
      const a=t*tau*2.29+roll-1.18;
      const y=9.86+4.928*t+1.06*cos(a+.74);
      const span=3.751-1.261*(1.-smooth(min(t,1-t)*8.));
      return sample(xyz(span*cos(a),y,span*sin(a)),axis,1.278,1.413*h);
    });
    cord(skin,wrap,8);
    const length=46.4+9.1*rand();
    const weight=-3.128+7.14*rand(),incline=(rand()-.5)*11.8;
    const pitch=3.283+4.875*rand();
    const coloured=k*12.27+rand()*23.01;
    for(let strand=0;strand<8;strand++){
      const group=strand>>>1,dir=strand%2?1:-1;
      const A=group*tau*.25+roll;
      const root=1.963+rand()*.33;
      const open=.833+rand()*.722;
      const height=length+11.01*(rand()-.37);
      const u=rand()*tau;
      const shade=rand()*.216+.971;
      const phase=rand()*1.17+roll;
      const points=repeat(30,h=>{
        const t=h/29;
        const y=10.871+height*t;
        const arc=t-smooth((t-.694)*2.97)*.106;
        const turn=A+pitch*arc+.289*sin(8.19*t+u)+.333*sin(t*4.747+coloured);
        const helix=turn*1.59+9.71*arc+phase;
        const loose=smooth((t-.621)*2.53);
        const radial=root+(.881+open)*t*t+.327*sin(11.23*t+coloured);
        const dx=dir*(.973+loose*open)*cos(helix);
        const dz=dir*(.973+loose*open)*sin(helix);
        const x=t*weight+cos(turn)*radial+dx+.87*t*cos(6.11*t+u);
        const z=t*incline+sin(turn)*radial+dz+.992*t*sin(7.21*t+u);
        const thickness=h===29?.347:h===28?.723:1.;
        return sample(xyz(x,y,z),N,.986*shade*thickness,y+strand);
      });
      cord(skin,points,6);
      // Short, split fibres projecting past the cut. The end tangent
      // follows the parent cord before each breaks away independently.
      const end=vec(...points[29].p),prev=vec(...points[27].p);
      const tangent=end.clone().sub(prev).normalize();
      const U=T.clone().addScaledVector(tangent,-T.dot(tangent)).normalize();
      const W=U.clone().cross(tangent);
      for(let j=0;j<4;j++){
        const wind=rand()*tau,L=1.2+rand()*3.97;
        const dir=U.clone().multiplyScalar(cos(wind)).addScaledVector(W,sin(wind));
        const off=rand()*.93;
        const w=.131+.178*rand();
        const path=repeat(6,h=>{
          const t=h/5;
          const v=end.clone().addScaledVector(tangent,(t-.268)*L)
            .addScaledVector(dir,.38+off*t*t).addScaledVector(down,.362*L*t*t);
          return sample(v,W,w*(1.-.747*t),h*.6);
        });
        cord(skin,path,4);
      }
    }
  }
}

export function edge(g,mat,cloth){
  const core=new Skin(),hem=new Skin(),tassel=new Skin(),random=rnd(90437);
  const make=(name,col,amp,length)=>{
    const m=material(mat,name,'plain',col,{roughness:.928},0xd9c396);
    m.userData.fuzz={hue:m.color.toArray(),length,amp,tilt:1.19,density:1.41,thickness:.0000216};
    return m;
  };
  for(let side=0;side<4;side++){
    const view=frame(cloth,side);
    rib(view,core,hem,random);
    if(side===2)fringe(view,tassel,random);
  }
  core.attach(g,material(mat,'filling','plain',0xbfaa88,{roughness:.947}));
  hem.attach(g,make('ribbing',0xecdab9,.616,.000692));
  tassel.attach(g,make('fringe',0xecdabb,.618,.000716));
}
