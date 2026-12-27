// Seat in millimetres. Flat maps cannot resolve the silhouette of a
// saddle stitch: first shape the joint, then put actual thread through it.
import {Skin,material,mesh,repeat,rnd,smooth} from '../forms.js';
import {soften,join} from '../mill.js';
const {PI,abs,sin,cos,exp}=Math;
const gauss=x=>exp(-x*x);
export const seam={A:171,B:149,R:48,ditch:18.15,stitches:286};
const {A,B,R,ditch}=seam;
const r=R-ditch;
const quarter=PI*r*.5;
export const circuit=4*(A+B+quarter);
const stitch=circuit/seam.stitches;

// Arc length is measured at the centre of the needle track. Positive
// inset moves toward the middle, including in the quarter circles.
export function track(distance,inset=ditch){
  const h=circuit*.5;
  let arc=distance-Math.floor(distance/circuit)*circuit;
  const sign=arc<h?1:-1;
  if(sign<0)arc-=h;
  let a,x,z;
  if(arc<quarter){a=arc/r;x=A;z=B}
  else if(arc<quarter+2*A){a=PI*.5;x=A+quarter-arc;z=B}
  else if(arc<quarter*2+2*A){a=(arc-2*A)/r;x=-A;z=B}
  else {a=PI;x=-A;z=B+2*(A+quarter)-arc}
  const nx=sign*cos(a),nz=sign*sin(a);
  return [sign*x+(R-inset)*nx,sign*z+(R-inset)*nz,nx,nz];
}

export function datum(x,z){
  // A shallow saddle set into a slightly wider front rail.
  return 381.4+14.4*(x/219)**2-7.8*z/197;
}
export const taper=z=>1-.064*z/197;

function raised(x,z,p){
  const u=x/219,v=z/197;
  const lozenge=(1-u*u)*(1-v*v);
  const sit=gauss((x+74)/86)*gauss((z-22)/83)+.936*gauss((x-84)/81)*gauss((z-35)/78);
  const wrinkling=gauss((p-37)/29);
  // Local strain at the knees and where the side gusset takes up the
  // excess at each corner. Keep the actual piped seam on the same warp.
  const ripple=sin(.182*x+.135*z+.64*sin(.051*x))+.433*sin(.21*x-.277*z);
  const forehead=smooth((-z-85)/88);
  const tension=(.93*gauss((x+133+.42*(197+z))/5.1)+1.12*gauss((x-102-.74*(197+z))/6.1)
    +.45*gauss((x-132+.57*(197+z))/3.7)+.63*gauss((x-79-.811*(197+z))/2.2))*forehead;
  const fan=smooth((abs(x)-131)/52)*(.617*gauss((z-107+.42*(219-abs(x)))/3.42)
    +.72*gauss((z+93-.466*(219-abs(x)))/4.29)+.37*gauss((z-68+.83*(219-abs(x)))/2.38));
  return 15.54*lozenge-7.36*sit+.61*sin(14*u+1.15*v)*lozenge+
    (wrinkling*(ripple*.312-2.21*tension-1.91*fan));
}
function cushionPoint(x,z,inset,height){
  const fullness=smooth((height-48)/22),base=datum(x,z);
  const tuck=(sin(x*.243+z*.154)+.37*sin(.51*z-.28*x))*.31*gauss((height-54)/14);
  return [x*taper(z),base+height+fullness*raised(x,z,inset)+tuck,z];
}

function framePath(a,b,rad,nx,nz,nr){
  const bounds=[];
  for(let i=0;i<4;i++){
    const cx=i===1||i===2?-a:a,cz=i<2?b:-b;
    for(let j=0;j<=nr;j++){
      const t=(i+j/nr)*.5*PI;
      bounds.push([cx,cz,cos(t),sin(t)]);
    }
    const count=i%2?nz:nx;
    for(let k=1;k<count;k++)bounds.push(i%2?[cx,cz*(1-2*k/count),Math.sign(cx),0]:
      [cx*(1-2*k/count),cz,0,Math.sign(cz)]);
  }
  return amount=>bounds.map(([x,z,u,v])=>[x+(rad-amount)*u,z+(rad-amount)*v]);
}

// Stitch the square grid through the straight runs only. At a corner the
// arc contracts to one grid vertex. The repeated index forms a clean fan.
function fill(s,a,b,nx,nz,nr,surface,top){
  const grid=Array.from({length:nz+1},(_,j)=>Array.from({length:nx+1},(_,i)=>
    s.add(...surface((2*i/nx-1)*a,(2*j/nz-1)*b))));
  for(let j=0;j<nz;j++)for(let i=0;i<nx;i++){
    const x=grid[j][i],y=grid[j][i+1],z=grid[j+1][i+1],w=grid[j+1][i];
    if(top)s.quad(x,w,z,y);else s.quad(x,y,z,w);
  }
  const ids=[];
  for(let k=0;k<4;k++){
    const a=k===0||k===3?nx:0,b=k<2?nz:0;
    for(let j=0;j<=nr;j++)ids.push(grid[b][a]);
    for(let i=1;i<(k%2?nz:nx);i++)ids.push(k%2?grid[b?nz-i:i][a]:grid[b][a?nx-i:i]);
  }
  return ids;
}

export function cushion(){
  const s=new Skin(),nx=63,nz=51,nr=22;
  const loop=framePath(A,B,R,nx,nz,nr);
  function point(x,z,q,h){return [...cushionPoint(x,z,q,h),q,h]}
  const rows=[fill(s,A,B,nx,nz,nr,(x,z)=>point(x,z,48,18),false)];
  for(const [inset,h] of [
    [22,18],[11.42,18],[8.63,18.29],[6.68,19.14],[4.57,21.17],[3.33,23.36],[2.71,25.47],
    [2.59,27.03],[2.64,28.5],[3.43,29.53],[3.71,30.64],[2.32,31.41],[1.47,32.66],
    [.78,35.42],[.122,41.25],[0,45.4],[.29,51.4],[1.038,56.37],[1.86,59.62],
    [2.81,61.33],[4.18,62.14],[4.93,62.51],[4.28,63.03],[3.83,63.38],[3.74,64.31],
    [4.14,65.87],[5.01,67.31],[6.21,68.79],[7.91,70.03],[10.07,71.13],[12.84,72.105],
    [15.81,72.689],[16.83,72.716],[17.58,72.573],[18.15,72.246],[18.71,72.666],
    [19.37,72.943],[21.06,73.13],[24.01,73.32],[27.6,73.67],[32.61,73.86],[37.64,73.97],[42.42,74]
  ])rows.push(loop(inset).map(([x,z])=>s.add(...point(x,z,inset,h))));
  // Along the central patch the distance to the seam grows radially.
  rows.push(fill(s,A,B,nx,nz,nr,(x,z)=>point(x,z,R+Math.min(A-abs(x),B-abs(z)),74),true));
  join(s,rows);
  return soften(s.geometry());
}

export function cradle(){
  const s=new Skin(),a=181,b=159,rad=47,nx=26,nz=23,nr=12;
  const bound=framePath(a,b,rad,nx,nz,nr);
  function pt(x,z,h){return [x*taper(z),datum(x,z)+h,z,x,z]}
  const rows=[fill(s,a,b,nx,nz,nr,(x,z)=>pt(x,z,-18),false)];
  for(const [f,h] of [[20,-18],[13.6,-18],[11.1,-17.844],[8.1,-16.93],[5.26,-15.21],
    [4.11,-13.56],[3.88,-12.31],[3.51,-11.51],[3.31,-10.161],[4.01,-9.321],
    [4.81,-8.61],[5.03,-7.67],[4.54,-6.74],[2.26,-4.26],[.633,-1.65],[.02,1.12],
    [0,6],[.46,9.12],[1.33,11.98],[3.11,14.1],[5.57,16.11],[7.92,17.32],[10.62,18],
    [12.61,18],[19.22,18],[32,18]])
    rows.push(bound(f).map(([x,z])=>s.add(...pt(x,z,h))));
  rows.push(fill(s,a,b,nx,nz,nr,(x,z)=>pt(x,z,18),true));join(s,rows);
  return soften(s.geometry());
}

import {cord} from '../cord.js';

export function threads(){
  const s=new Skin(),rand=rnd(822732);
  const profile=[[.018,-.697],[.059,-.149],[.112,.266],[.22,.441],
    [.43,.504],[.68,.496],[.817,.413],[.902,.229],[.953,-.165],[.984,-.632]];
  for(let j=0;j<seam.stitches;j++){
    const theta=.309+.135*rand(),gauge=.296+.042*rand(),lift=.087*rand();
    const samples=profile.map(([f,h])=>{
      const u=(j+f)*stitch;
      const inset=ditch+(f-.5)*theta;
      const [x,z,nx,nz]=track(u,inset);
      const p=cushionPoint(x,z,inset,72.246+h+lift);
      return {p,n:[nx,0,nz],r:gauge*(.98+rand()*.04),t:u,scale:.895};
    });
    cord(s,samples,7);
  }
  return soften(s.geometry());
}
export function piping(){
  const s=new Skin();
  for(const [inset,h,r] of [[3.214,62.59,2.163],[2.58,30.18,1.576]]){
    cord(s,repeat(418,(_,q)=>{
      const u=circuit*q;
      const [x,z,nx,nz]=track(u,inset);
      return {p:cushionPoint(x,z,inset,h),n:[nx,0,nz],r:r*(1+.027*sin(u*.071)),t:u};
    }),12,true);
  }
  return soften(s.geometry());
}

export function pad(g,mat){
  const cover=material(mat,'saddle','leather',0x93451e,{roughness:.453});
  const trim=material(mat,'cord','leather',0x6a3017,{roughness:.378});
  const beeswax=material(mat,'sinew','plain',0xe1ac6b,{roughness:.581});
  for(const m of [cover,trim])delete m.userData.project;
  mesh(g,cover,cushion());mesh(g,trim,piping());mesh(g,beeswax,threads());
}
