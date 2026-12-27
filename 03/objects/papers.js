// Small folios of folded stationery. All packets in the same stack bend
// over a common height function, even when their edges are skew to it.
import {Skin,group,mesh,rnd,tau,material,turn,smooth} from '../forms.js';
import {soften,join} from '../mill.js';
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
  return soften(s.geometry());
}

export function packet(w,d,h,Y,x,z,yaw,phase,weighted=false){
  const edge=[[.032,.102],[.103,.151],[.381,.171],[.614,.173],[.894,.146],[.972,.089]];
  return sheet(16,7,(u,v,f,step)=>{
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
  return sheet(36,16,(u,v,f,step)=>{
    const reach=.038+.607*(1-Math.max(0,Math.sqrt(.00095+(2*u-1)**2)-Math.sqrt(.00095))**1.19);
    const X=(u-.5)*(w-1.14+2*step);
    const Z=flap?(.51-d*.5+v*d*reach):(v-.5)*(d-.89+step*2);
    const a=X*cos(yaw)+Z*sin(yaw)+x,b=Z*cos(yaw)-X*sin(yaw)+z;
    const lift=flap?.15+f*.154+.036*v+.089*sin(v*PI)+(.054+.096*sin(.2*X))*smooth((v-.92)/.08):
      f*.146+.032*sin(PI*v);
    return [a,fold(a,b,y)+lift,b,u,flap?v:1-v];
  },[[.126,.036],[.787,.036]]);
}

export function wax(){
  const section=[
    [0,0],[6.5,0],[9.4,0],[10.124,.064],[10.494,.192],
    [10.746,.534],[10.772,.819],[10.45,1.272],[9.998,1.923],
    [9.243,2.21],[8.773,2.247],[8.31,2.024],[8.01,1.685],
    [7.943,1.289],[7.835,1.043],[7.634,.944],[7.364,.97],
    [7.237,1.19],[7.182,1.304],[6.981,1.361],[6.818,1.217],
    [6.677,1.123],[6.45,1.11],[0,1.11]
  ];
  return soften(turn(section,86,(radius,height,a)=>{
    const k=smooth((radius-7.63)/2.61);
    const r=radius+k*(.36*sin(5*a+.4)+.73*sin(3*a)+.29*sin(8*a)+.13*sin(14*a));
    const x=r*cos(a),z=r*sin(a);
    const h=height+smooth(height/1.8)*k*(.304*sin(3*a+.52)+.221*sin(7*a)+.12*cos(13*a));
    return [x,h,z,x,z];
  }));
}

export function papers(g,mat,lib){
  const seed=rnd(359521);
  const tints=[0xe8d9bd,0xdcc6a1,0xebdfc2,0xb08354,0xf0e5c7,0xb9c0b8,0x92633c,0xddc8a7];
  const stock=tints.map(c=>material(mat,'packet','plain',c,{roughness:.83}));
  const backing=material(mat,'envelope','plain',0xf1e0b6,{roughness:.84});
  const paper=material(mat,'flap','plain',0xf3e4c4,{roughness:.82});
  const seal=material(mat,'seal','plain',0x8d2919,{roughness:.34});
  const drawing=group(g,'Correspondence',0,0,0);
  const pile=(cx,cy,cz,w,d,count,closed=false,weighted=false)=>{
    const p=group(drawing,'Paper stack',cx,cy,cz);
    let y=0;
    for(let i=0;i<count;i++){
      const h=i+1===count?.871:1.348+seed()*3.31;
      const width=w-36*seed(),depth=d-8*seed();
      const yaw=(seed()-.5)*.094;
      mesh(p,stock[Math.floor(seed()*stock.length)],packet(width,depth,h,y,(seed()-.5)*17,(seed()-.5)*11,yaw,6*seed(),weighted));
      y+=h;
    }
    if(closed){
      const W=w-34,D=d-6,yaw=-.029,X=-1.17,Z=19.06;
      mesh(p,stock[1],packet(W,D,1.89,y,X,Z,yaw,2.5));
      y+=1.89;
      mesh(p,backing,face(W,D,y,X,Z,yaw,false));
      mesh(p,paper,face(W,D,y,X,Z,yaw,true));
      const z=Z+D*.124,x=X+sin(yaw)*D*.124;
      const place=fold(x,z,y),angle=.247;
      const shape=wax(),vertices=shape.attributes.position;
      for(let i=0;i<vertices.count;i++){
        const a=vertices.getX(i)*1000,b=vertices.getZ(i)*1000;
        const dx=a*cos(angle)+b*sin(angle),dz=b*cos(angle)-a*sin(angle);
        const px=x+dx,pz=z+dz;
        const boundary=2.07-dz-.45*dx;
        const foot=.154+smooth((boundary+1.5)/3)*.108;
        const lip=foot+fold(px,pz,y)-place;
        vertices.setY(i,vertices.getY(i)+lip*.001);
      }
      const coin=mesh(p,seal,soften(shape),x,place,z);
      coin.rotation.y=angle;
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
