// Approximate lateral scatter in a white opal lining. Keep the visible
// outer face separate. All spatial kernels here are in millimetres.
// Input colours are the lamp's *linear*, high-range incident field.
import * as T from '../vendor/three.module.js';
const {floor,ceil,min,max,exp,sqrt}=Math;
const R=17,variance=5.4**2;
const cell=(x,y,z)=>floor(x/R)+64*floor(y/R)+4096*floor(z/R);
const decode=x=>.5*(2**(7*x*x)-1);
const luma=(x,y,z)=>.2126*x+.7152*y+.0722*z;
const clamp=(x,a,b)=>min(b,max(a,x));

// Area quadrature on the lining. Midpoint sampling per *vertex* would
// greatly overweight the turned rim and the dense courses at the pivot.
function liner(g,spacing){
  const {position:p,normal:n,bounce:I,uv}=g.attributes;
  const triangles=g.index.array;
  const cells=new Map();
  const record=Array.from({length:p.count},(_,i)=>({
    x:p.getX(i)*1000,y:p.getY(i)*1000,z:p.getZ(i)*1000,
    a:n.getX(i),b:n.getY(i),c:n.getZ(i),
    r:decode(I.getX(i)),g:decode(I.getY(i)),s:decode(I.getZ(i))
  }));
  const length=(u,v)=>Math.hypot(u.x-v.x,u.y-v.y,u.z-v.z);
  let area=0,count=0;
  for(let j=0;j<triangles.length;j+=3){
    const i=triangles[j],k=triangles[j+1],l=triangles[j+2];
    if(max(uv.getX(i),uv.getX(k),uv.getX(l))>.15)continue;
    const A=record[i],B=record[k],C=record[l];
    const ab=length(A,B),bc=length(B,C),ca=length(C,A),p=(ab+bc+ca)*.5;
    const ar=sqrt(max(0,p*(p-ab)*(p-bc)*(p-ca)));
    if(ar<1e-7)continue;
    const res=ceil(max(ab,bc,ca)/spacing),weight=ar/(res*res);
    area+=ar;
    const add=(s,t)=>{
      const u=1-s-t;
      const x=s*A.x+t*B.x+u*C.x,y=s*A.y+t*B.y+u*C.y,z=s*A.z+t*B.z+u*C.z;
      const index=cell(x,y,z);
      if(!cells.has(index))cells.set(index,[]);
      const red=s*A.r+t*B.r+u*C.r,green=s*A.g+t*B.g+u*C.g,blue=s*A.s+t*B.s+u*C.s;
      cells.get(index).push({x,y,z,weight,
        a:s*A.a+t*B.a+u*C.a,b:s*A.b+t*B.b+u*C.b,c:s*A.c+t*B.c+u*C.c,
        red,green,blue,Y:luma(red,green,blue)});
      count++;
    };
    for(let row=0;row<res;row++)for(let col=0;col<res-row;col++){
      add((col+1/3)/res,(row+1/3)/res);
      if(col+row+1<res)add((col+2/3)/res,(row+2/3)/res);
    }
  }
  return {cells,record,area,count};
}

export function casing(g,spacing=5.5){
  const {uv}=g.attributes;
  const {cells,record,area,count}=liner(g,spacing);
  const result=new Float32Array(4*record.length),grad=new Float32Array(3*record.length);
  let gaps=0;
  for(let i=0;i<record.length;i++){
    const p=record[i];
    const outer=uv.getX(i)>.5;
    const key=cell(p.x,p.y,p.z);
    let W=0,r=0,g=0,b=0,sx=0,sy=0,sz=0,mx=0,my=0,mz=0;
    let geometric=0,spread=0,soft=0,sr=0,sg=0,sb=0;
    for(let a=-1;a<=1;a++)for(let d=-64;d<=64;d+=64)for(let c=-4096;c<=4096;c+=4096){
      const group=cells.get(key+a+d+c);
      if(!group)continue;
      for(let j=0;j<group.length;j++){
        const q=group[j];
        const x=q.x-p.x,y=q.y-p.y,z=q.z-p.z;
        const rr=x*x+y*y+z*z;
        if(rr>=R*R)continue;
        const cos=(p.a*q.a+p.b*q.b+p.c*q.c)*(outer?-1:1);
        const h=-(p.a*x+p.b*y+p.c*z);
        const falloff=min(1,(R*R-rr)*.014);
        // At the rolled edge and inside the pivot a grazing normal can
        // miss the white lining. Use the nearby lit glass in that case.
        const diffuse=q.weight*falloff*exp(-.5*rr/variance);
        soft+=diffuse;sr+=diffuse*q.red;sg+=diffuse*q.green;sb+=diffuse*q.blue;
        if(cos<.12||(outer&&h<.25))continue;
        const tangent2=max(0,rr-h*h);
        // Use the mean of the two tangent-plane separations. Their
        // leading errors have opposite signs on a cylindrical wall.
        const sep=outer?.5*(h+(q.a*x+q.b*y+q.c*z)/cos):0;
        const w=q.weight*exp(-.5*tangent2/variance)*cos*cos*falloff;
        W+=w;
        r+=w*q.red;g+=w*q.green;b+=w*q.blue;
        sx+=w*x;sy+=w*y;sz+=w*z;
        mx+=w*x*q.Y;my+=w*y*q.Y;mz+=w*z*q.Y;
        if(outer&&sep>1.5&&sep<12.5){
          const narrow=w*exp(-.044*tangent2)*cos*cos;
          spread+=narrow;geometric+=narrow*sep;
        }
      }
    }
    const confidence=min(1,W/17);
    // The bottom edge and the bores are visible in section. There the
    // normal no longer crosses the lining. Let the rolled lip darken.
    if(soft<1e-8)throw Error('Opal lining out of reach');
    const rimFallback=[sr/soft,sg/soft,sb/soft];
    if(W<1)gaps++;
    const inv=1/max(1e-12,W);
    const value=luma(r,g,b)*inv;
    const m=confidence/(variance*max(.18,value))*inv;
    let dx=m*(mx-value*sx),dy=m*(my-value*sy),dz=m*(mz-value*sz);
    const dot=dx*p.a+dy*p.b+dz*p.c;
    dx-=p.a*dot;dy-=p.b*dot;dz-=p.c*dot;
    const limit=min(1,.106/sqrt(1.e-12+dx*dx+dy*dy+dz*dz));
    grad.set([dx*limit,dy*limit,dz*limit],i*3);
    const blend=(v,j)=>confidence*inv*v+(1-confidence)*rimFallback[j];
    const tissue=outer?min(1,spread/6):0;
    const wall=tissue*clamp(geometric/max(1e-9,spread),3,10)+(1-tissue)*6.9;
    result.set([blend(r,0),blend(g,1),blend(b,2),wall],i*4);
  }
  g.setAttribute('diffuser',new T.BufferAttribute(result,4));
  g.setAttribute('diffuserSlope',new T.BufferAttribute(grad,3));
  return {area,count,gaps};
}
