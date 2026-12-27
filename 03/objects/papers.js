// Small folios of folded stationery. All packets in the same stack bend
// over a common height function, even when their edges are skew to it.
import {wax} from './seal.js';
export {wax};
import {Skin,group,mesh,rnd,material,smooth} from '../forms.js';
import {soften,join} from '../mill.js';
import {patch,seatOn} from './pressure.js';
const {PI,sin,cos,abs}=Math;

function fold(x,z,h){
  const q=smooth(h/19);
  return h+q*(.294*cos(x*.054+.51*sin(.081*z))+.17*sin(.062*x+.074*z)+.000067*x*x);
}

export function sheet(nx,nz,position,edge){
  const s=new Skin(),faces=[];
  for(let j=0;j<2;j++){
    const grid=Array.from({length:nz+1},(_,z)=>Array.from({length:nx+1},(_,x)=>{
      const px=x/nx,pz=z/nz;
      return s.add(...position(px,pz,j,0));
    }));
    for(let v=0;v<nz;v++)for(let u=0;u<nx;u++){
      const a=grid[v][u],b=grid[v][u+1],c=grid[v+1][u+1],d=grid[v+1][u];
      if(j)s.quad(a,d,c,b);
      else s.quad(a,b,c,d);
    }
    const ring=[];
    const add=(x,z)=>{ring.push([x/nx,z/nz,grid[z][x]])};
    for(let x=nx;x>0;x--)add(x,nz);
    for(let z=nz;z>0;z--)add(0,z);
    for(let x=0;x<nx;x++)add(x,0);
    for(let z=0;z<nz;z++)add(nx,z);
    faces.push(ring);
  }
  const rows=edge.map(([t,k])=>faces[0].map(([x,z])=>s.add(...position(x,z,t,k))));
  join(s,[faces[0].map(p=>p[2]),...rows,faces[1].map(p=>p[2])]);
  const g=soften(s.geometry());
  // Columns keep the thickness and the bevels at a folded lip intact.
  g.userData.grid=(nx+1)*(nz+1);
  g.userData.border=faces[0].map(row=>row[2]);return g;
}

// Lift the compliant bottom sheet at projected contact points. The
// moulded bevel follows its parent column. Do not pass the full motion
// through a thick packet: the pile can compress. The two loose sheets
// forming the envelope keep their thickness.
function lay(p,m,g,thin=false){
  const previous=p.children.at(-1);
  const o=mesh(p,m,g);
  if(!previous)return o;
  const attr=g.attributes.position,stock=attr.array.slice();
  const {grid,border}=g.userData;
  const column=i=>i<2*grid?i%grid:border[(i-2*grid)%border.length];
  const lift=new Float32Array(grid);
  const support=patch(o,[previous]);
  g.userData.seat=seatOn(o,support,.007);
  for(let i=0;i<attr.count;i++){
    const q=column(i);
    lift[q]=Math.max(lift[q],attr.getY(i)-stock[i*3+1]);
  }
  const weights=[1,1,1,1,.48,.16];
  for(let i=0;i<attr.count;i++){
    const weight=thin||i<grid?1:i<2*grid?0:weights[Math.floor((i-2*grid)/border.length)];
    attr.setY(i,stock[i*3+1]+lift[column(i)]*weight);
  }
  soften(g);
  g.computeBoundingBox();g.computeBoundingSphere();
  return o;
}

export function packet(w,d,h,Y,x,z,yaw,phase,weighted=false){
  const edge=[[.032,.102],[.103,.151],[.381,.171],[.614,.173],[.894,.146],[.972,.089]];
  return sheet(23,11,(u,v,f,step)=>{
    const corner=smooth((abs(u-.5)-.434)/.066)*smooth((abs(v-.5)-.34)/.16);
    const X=(u-.5)*(w+2*step-1.11*corner);
    const Z=(v-.5)*(d+2*step-1.28*corner);
    const a=X*cos(yaw)+Z*sin(yaw)+x,b=Z*cos(yaw)-X*sin(yaw)+z;
    const fringe=(step>0?.24:.097)*sin(X*.113+Z*.239+phase)*step;
    const height=Y+h*f;
    return [a,weighted?height:fold(a,b,height),b+fringe,u,h*f];
  },edge);
}

export function face(w,d,y,x,z,yaw,flap){
  return sheet(46,22,(u,v,f,step)=>{
    const reach=.038+.607*(1-Math.max(0,Math.sqrt(.00095+(2*u-1)**2)-Math.sqrt(.00095))**1.19);
    const X=(u-.5)*(w-1.14+2*step);
    const Z=flap?(.51-d*.5+v*d*reach):(v-.5)*(d-.89+step*2);
    const a=X*cos(yaw)+Z*sin(yaw)+x,b=Z*cos(yaw)-X*sin(yaw)+z;
    const pinch=1.-smooth((Math.hypot(X,Z-12.62)-10.1)/12.2);
    const bed=.015+.032*sin(PI*(.5+Z/(d-.89)));
    const lift=flap?bed+.154+f*.154+
      (1.-pinch)*(.084*sin(v*PI)+(.089+.065*sin(.2*X))*smooth((v-.91)/.09)):
      bed+f*.146;
    return [a,fold(a,b,y)+lift,b,u,flap?v:1-v];
  },[[.126,.036],[.787,.036]]);
}

export function papers(g,mat,lib){
  const seed=rnd(359521);
  const tints=[0xe8d9bd,0xdcc6a1,0xebdfc2,0xb08354,0xf0e5c7,0xb9c0b8,0x92633c,0xddc8a7];
  const stock=tints.map(c=>material(mat,'packet','plain',c,{roughness:.83}));
  const backing=material(mat,'envelope','plain',0xf1e0b6,{roughness:.84});
  const paper=material(mat,'flap','plain',0xf3e4c4,{roughness:.82});
  const seal=material(mat,'seal','plain',0x8d2919,{roughness:.34});
  seal.userData.probe=backing.userData.probe=paper.userData.probe='letter';
  seal.userData.exclude='signet';
  const drawing=group(g,'Correspondence',0,0,0);
  const pile=(cx,cy,cz,w,d,count,closed=false,weighted=false)=>{
    const p=group(drawing,'Paper stack',cx,cy,cz);
    let y=0;
    for(let i=0;i<count;i++){
      const h=i+1===count?.871:1.348+seed()*3.31;
      const width=w-36*seed(),depth=d-8*seed();
      const yaw=(seed()-.5)*.094;
      lay(p,stock[Math.floor(seed()*stock.length)],packet(width,depth,h,y,(seed()-.5)*17,(seed()-.5)*11,yaw,6*seed(),weighted));
      y+=h;
    }
    if(closed){
      const W=w-34,D=d-6,yaw=-.029,X=-1.17,Z=19.06;
      lay(p,stock[1],packet(W,D,1.89,y,X,Z,yaw,2.5));
      y+=1.89;
      const lower=lay(p,backing,face(W,D,y,X,Z,yaw,false),true);
      const flap=lay(p,paper,face(W,D,y,X,Z,yaw,true),true);
      const z=Z+D*.124,x=X+sin(yaw)*D*.124;
      const place=fold(x,z,y),angle=.247;
      const shape=wax(),vertices=shape.attributes.position;
      const coin=mesh(p,seal,shape,x,place,z);
      coin.rotation.y=angle;
      coin.updateWorldMatrix(true,false);
      lower.updateWorldMatrix(true,false);flap.updateWorldMatrix(true,false);
      const surface=patch(coin,[lower,flap]);
      const point=coin.position.clone(),origin=coin.getWorldPosition(point).y*1000;
      for(let i=0;i<vertices.count;i++){
        const a=vertices.getX(i)*1000,b=vertices.getZ(i)*1000;
        const dx=a*cos(angle)+b*sin(angle),dz=b*cos(angle)-a*sin(angle);
        const h=vertices.getY(i)*1000;
        const flat=.347+fold(x+dx,z+dz,y)-place;
        let lip=flat;
        if(h<.914){
          point.fromBufferAttribute(vertices,i).applyMatrix4(coin.matrixWorld).multiplyScalar(1000);
          const bed=surface.height(point)-origin+.007;
          lip=bed+(flat-bed)*smooth((h-.212)/.702);
        }
        vertices.setY(i,(h+lip)*.001);
      }
      shape.userData.seat=seatOn(coin,surface,.006);
      soften(shape);
      shape.computeBoundingBox();shape.computeBoundingSphere();
      backing.userData.seal=true;paper.userData.seal=true;
    }
    return y;
  };
  pile(-505.5,12,-75,245,113.6,13);
  pile(-504.5,105,-74.6,249,110,7);
  pile(-506.6,193,-74,221,109,5,true);
  const Y=pile(41.5,91,-73.1,210,113,9,false,true);
  // The weighted atlas lies on the packet, compressing the waviness.
  const b=lib.volume(drawing,13,4,30.5,212,118,true);
  b.rotation.set(0,.047,PI/2,'YXZ');
  b.position.set(.146,(91+Y+15.25)*.001,-.012);
  return drawing;
}
