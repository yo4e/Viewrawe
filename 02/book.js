// Open thread-sewn notebook. All pattern cutting and support queries use mm.
// Only the final Three.js vertices and the tube radius are converted to m.
import * as T from '../vendor/three.module.js';

const { PI, sin, cos, abs, exp, sqrt, max, min } = Math;
const tau=PI*2, mm=.001;
const width=141, half=104, corner=8;
const innerRule=5.8, outerRule=134, ruleEnd=91, pitch=7;
const boardTop=2.73, caliper=.104, layerPitch=.136;
const V=(x,y,z)=>new T.Vector3(x*mm,y*mm,z*mm);
const bell=x=>exp(-x*x);
const mix=(a,b,t)=>a+t*(b-a);
function ease(t){
  t=max(0,min(1,t));
  return t*t*(3-2*t);
}
function random(seed){
  return ()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
}

function tile(data,n,srgb=false){
  const map=new T.DataTexture(data,n,n);
  if(srgb)map.colorSpace=T.SRGBColorSpace;
  map.wrapS=map.wrapT=T.RepeatWrapping;
  map.generateMipmaps=true;
  map.minFilter=T.LinearMipmapLinearFilter;
  map.magFilter=T.LinearFilter;
  map.anisotropy=8;
  map.needsUpdate=true;
  return map;
}

// Four lines per 28 mm tile. Ink, paper and the underlying relief have
// identical registration. Paper fibres are correlated height variations,
// not opaque, isolated strokes. One texture sample spans about 36 microns.
const tileWidth=pitch*4;
let stock;
function stationery(){
  if(stock)return stock;
  const n=768, size=n*n, r=random(0x3ed712);
  const pulp=new Float32Array(size);
  const plain=new Uint8Array(size*4),ruled=new Uint8Array(size*4),normals=new Uint8Array(size*4);
  const offset=(x,y)=>((y+n)%n)*n+(x+n)%n;
  // Short overlapping, gently curved strands form a continuous nap.
  // Scatter their contributions bilinearly, including across tile seams.
  function deposit(field,count,mean,amplitude,minLen,span,curvature){
    for(let i=0;i<count;i++){
      const x=n*r(),y=n*r(),a=tau*r(),dx=cos(a),dy=sin(a);
      const amp=(r()-mean)*amplitude,len=minLen+Math.floor(r()*span),bend=curvature*(r()-.5);
      for(let j=0;j<len;j++){
        const w=sin(PI*j/len),h=w*amp;
        const u=x+j*dx-dy*w*bend,v=y+j*dy+dx*w*bend;
        const s=Math.floor(u),t=Math.floor(v),f=u-s,g=v-t;
        field[offset(s,t)]+=h*(1-f)*(1-g);
        field[offset(s+1,t)]+=h*f*(1-g);
        field[offset(s,t+1)]+=h*(1-f)*g;
        field[offset(s+1,t+1)]+=h*f*g;
      }
    }
  }
  deposit(pulp,62000,.42,.91,4,19,1.4);
  // Wider, softer bundles hold the short fibres together. A separable
  // blur of the second population gives the pulp two distinct scales.
  const bundle=new Float32Array(size),blur=new Float32Array(size);
  deposit(bundle,20500,.50,1.8,9,27,3.6);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+n*y;
    blur[i]=.25*(bundle[offset(x-1,y)]+2*bundle[i]+bundle[offset(x+1,y)]);
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=x+n*y;
    bundle[i]=.25*(blur[offset(x,y-1)]+2*blur[i]+blur[offset(x,y+1)]);
    pulp[i]+=bundle[i]+(r()+r()-1)*.32;
  }
  for(let y=0;y<n;y++){
    const dist=abs((y+.5)%(n/4)-n/8);
    for(let x=0;x<n;x++){
      const i=x+n*y,k=i*4;
      const nx=(pulp[offset(x-1,y)]-pulp[offset(x+1,y)])*.31;
      const ny=(pulp[offset(x,y-1)]-pulp[offset(x,y+1)])*.31;
      const scale=127/sqrt(1+nx*nx+ny*ny);
      normals[k]=128+nx*scale; normals[k+1]=128+ny*scale;
      normals[k+2]=128+scale; normals[k+3]=255;
      const f=min(9,max(-18,11.5*pulp[i]+7.8*bundle[i]+(r()-.73)*4));
      // Soft 0.16 mm offset-printing rule, with minute variations in ink uptake.
      const coverage=ease((2.97-dist+.38*pulp[i])*.75)*(.94+.10*r());
      plain[k]=244+f; plain[k+1]=241+f; plain[k+2]=232+f;
      ruled[k]=plain[k]-92*coverage;
      ruled[k+1]=plain[k+1]-69*coverage;
      ruled[k+2]=plain[k+2]-45*coverage;
      plain[k+3]=ruled[k+3]=255;
    }
  }
  stock={blank:tile(plain,n,true),printed:tile(ruled,n,true),normal:tile(normals,n)};
  return stock;
}

function add(g,name,m,geo){
  const mesh=new T.Mesh(geo,m);
  mesh.name=name;
  g.add(mesh);
  return mesh;
}
function patch(g,name,m,xyz,uv,index){
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  geo.setIndex(index);
  geo.computeVertexNormals();
  return add(g,name,m,geo);
}
function quad(ix,a,b,c,d,flip){
  if(flip)ix.push(a,b,c,b,d,c);
  else ix.push(a,c,b,b,c,d);
}
function cord(g,name,m,points,radius,steps,sides=7){
  const curve=new T.CatmullRomCurve3(points);
  const tube=new T.TubeGeometry(curve,steps,mm*radius,sides);
  return add(g,name,m,tube);
}

// Rectilinear paper coordinates. Near the fore-edge the last few columns
// converge towards the rounded corners. The binding gets denser samples.
function knots(fine){
  const xs=[0,.12,.27,.51,.87,1.36,2.05,3,4.3,innerRule];
  const zs=[0];
  function to(list,stop,n){
    const start=list[list.length-1];
    for(let i=1;i<n;i++)list.push(mix(start,stop,i/n));
    list.push(stop);
  }
  to(xs,29,fine?16:11);
  to(xs,113,fine?25:15);
  to(xs,outerRule,fine?12:7);
  to(xs,width,fine?6:3);
  to(zs,ruleEnd,fine?29:16);
  to(zs,half-corner,2);
  const n=fine?10:8;
  for(let i=1;i<=n;i++)zs.push(half-corner+corner*sin(.5*PI*i/n));
  return {xs,zs:[...zs.slice(1).reverse().map(z=>-z),...zs]};
}
const full=knots(true),reduced=knots(false);

// The fold softens towards the desk. The pencil weighs down a narrow
// diagonal band. Four independent lifts leave a sliver of air at each tip.
function topography(side,x,z,layer){
  const q=sqrt(x*x+.36)-.6;
  const fold=1.38*exp(-q/4.3)*ease((24-x)/8);
  const swell=4.48*bell(q/33)-8.16*exp(-q/9.35)+fold;
  const undulation=.15*sin(.044*z+.035*x*side)+.09*cos(.071*z-.026*x*side)
    +.12*sin(.062*x)*sin(.018*z)*side;
  let y=11.03+swell+undulation-.38*(x/width)**2;
  if(side>0){
    const pressure=ease((x-22)/25)*ease((137-x)/25)*exp(-(((x-78+.39*(z-1))/37)**4));
    y=mix(y,11.04+.0008*z-.021*cos(.04*z),pressure);
  }
  const lip=ease((x-104)/37),ends=ease((abs(z)-75)/29);
  const f=(side>0?3.23:4.18)*bell((z-107)/22.5);
  const b=(side>0?2.9:1.02)*bell((z+105)/18);
  const billow=(f+b)*bell((x-146)/21)+.30*lip*(.7+.42*sin(z*.12+side))
    +.34*ends*(1+.45*cos(x*.11))*ease(x/50);
  return y+billow*[1,.47,.18,.04][layer]-layerPitch*layer;
}

function cut(side,layer,{xs,zs}){
  return zs.map(z0=>{
    const f=z0/half;
    const dz=max(0,abs(z0)-(half-corner));
    const trim=corner-sqrt(max(0,corner*corner-dz*dz));
    return xs.map(q=>{
      const lip=ease((q-124)/17);
      const x=q-trim*lip+.12*layer*ease(q/width)+.105*sin(.073*z0+.71*side)*lip;
      const z=z0+layer*(.097+.017*sin(.053*q+side))*f*ease(q/width);
      return [side*x,topography(side,x,z,layer),z];
    });
  });
}

// Query exactly the triangles used for the top, including the eased
// corner columns. The diagonal joins the upper right and lower left nodes.
function support(left,right){
  const zs=full.zs;
  return function height(x,z){
    const leaf=x<0?left:right;
    x=abs(x);
    z=max(-half,min(half,z));
    let lo=0,hi=zs.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(zs[mid]<z)lo=mid;else hi=mid;
    }
    const row=leaf[lo],next=leaf[hi],t=(z-zs[lo])/(zs[hi]-zs[lo]);
    lo=0;hi=row.length-1;
    while(hi-lo>1){
      const mid=(lo+hi)>>1;
      if(abs(mix(row[mid][0],next[mid][0],t))<x)lo=mid;else hi=mid;
    }
    const a=row[lo],b=row[hi],c=next[lo],d=next[hi];
    if(x<abs(mix(b[0],c[0],t))){
      const w=(x-abs(mix(a[0],c[0],t)))/abs(b[0]-a[0]);
      return mix(a[1],c[1],t)+max(0,w)*(b[1]-a[1]);
    }
    const w=(abs(mix(b[0],d[0],t))-x)/abs(d[0]-c[0]);
    return mix(b[1],d[1],t)+max(0,w)*(c[1]-d[1]);
  };
}

function face(g,side,rows,m,under=false,printed=null){
  const nx=rows[0].length;
  const pos=[],uv=[],ix=[],ink=[];
  for(let j=0;j<rows.length;j++)for(let i=0;i<nx;i++){
    const [x,y,z]=rows[j][i];
    pos.push(x*mm,y*mm,z*mm);
    uv.push(x/tileWidth+.51,-z/tileWidth);
    if(i&&j){
      const d=i+j*nx;
      const ruled=printed&&full.xs[i]>innerRule&&full.xs[i]<=outerRule&&
        full.zs[j]>-ruleEnd&&full.zs[j]<=ruleEnd;
      quad(ruled?ink:ix,d-nx-1,d-nx,d-1,d,(side<0)!==under);
    }
  }
  if(!printed){
    patch(g,under?'Verso':'Flyleaf',m,pos,uv,ix);
    return;
  }
  // Share normals across the print margins without using a transparent
  // decal or introducing an offset layer that could flicker in close-up.
  const ref=new T.BufferGeometry();
  ref.setAttribute('position',new T.Float32BufferAttribute(pos,3));
  ref.setIndex(ix.concat(ink));
  ref.computeVertexNormals();
  for(const [material,ids,name] of [[m,ix,'Margins'],[printed,ink,'Ruled leaf']]){
    const used=new Map(),p=[],t=[],n=[];
    for(let k=0;k<ids.length;k++){
      const i=ids[k];
      if(!used.has(i)){
        used.set(i,p.length/3);
        p.push(pos[3*i],pos[3*i+1],pos[3*i+2]);
        t.push(uv[2*i],uv[2*i+1]);
        const v=ref.attributes.normal;
        n.push(v.getX(i),v.getY(i),v.getZ(i));
      }
      ids[k]=used.get(i);
    }
    const mesh=patch(g,name,material,p,t,ids);
    mesh.geometry.setAttribute('normal',new T.Float32BufferAttribute(n,3));
  }
  ref.dispose();
}

// Three exposed edges in one continuous loop from head to tail through
// both rounded corners. A shared fold closes the centre of the spread.
function rim(rows){
  return [...rows[0],...rows.slice(1,-1).map(row=>row.at(-1)),...rows.at(-1).slice().reverse()];
}

function edges(g,side,rows,material,layers){
  const pos=[],uv=[],idx=[],line=rim(rows);
  const n=line.length;
  const signature=layers>1;
  const levels=signature?layers*2:1;
  // Ridges at half a sheet depth and small registration differences
  // between gatherings create a real stepped silhouette at grazing angles.
  for(let j=0;j<=levels;j++){
    const t=j/levels;
    const packet=Math.floor(j/16);
    const creep=signature?(.16*sin(2.8*packet)+.064*cos(j*3.05)+.039*sin(j*.92))
      *ease(j/4)*ease((levels-j)/4):0;
    let length=0;
    for(let i=0;i<n;i++){
      let [x,y,z]=line[i];
      const a=line[max(0,i-1)],b=line[min(i+1,n-1)];
      if(i)length+=Math.hypot(x-a[0],z-a[2]);
      if(signature){
        const dx=b[0]-a[0],dz=b[2]-a[2],l=Math.hypot(dx,dz);
        const outer=ease(abs(x)/11);
        const ridge=(j%2)*(.059+.009*sin(.31*length+j));
        const drift=t*.21+sin(PI*t)*(.27+.054*sin(.074*length+.41*packet)*outer);
        const offset=drift+creep+ridge+.09*sin(PI*t)*sin(.029*length+.8*packet);
        x+=outer*side*dz*offset/l;
        z-=side*dx*offset/l;
        y=mix(y,boardTop,t);
      }else y-=caliper*t;
      pos.push(x*mm,y*mm,z*mm);
      uv.push(length/26,-(layers*t)/24);
      if(i&&j){
        const d=i+n*j;
        quad(idx,d-n-1,d-n,d-1,d,side>0);
      }
    }
  }
  patch(g,signature?'Gatherings':'Cut edge',material,pos,uv,idx);
}

function leaf(g,side,rows,materials,layer){
  const {rimPaper,blank,margin,ruled}=materials;
  face(g,side,rows,layer===0?margin:blank,false,layer===0?ruled:null);
  if(layer===3){
    edges(g,side,rows,rimPaper,72);
  }else{
    const underside=rows.map(row=>row.map(([x,y,z])=>[x,y-caliper,z]));
    face(g,side,underside,blank,true);
    edges(g,side,rows,rimPaper,1);
  }
}

function cutPaper(){
  // Different shades of the exposed paper core, plus strands exposed in
  // cross-section. The relief comes from the physical edges themselves.
  const pow8=x=>x**8;
  const n=384,r=random(1411),data=new Uint8Array(n*n*4);
  for(let j=0;j<n;j++){
    const angle=tau*j/n;
    const tint=10*sin(angle*3)+6*cos(angle*7)+4*sin(angle*15)
      -48*pow8(.5+.5*cos(angle*24))-22*pow8(.5+.5*cos(angle*3));
    for(let i=0;i<n;i++){
      const k=4*(i+n*j),v=(r()+r()-1)*51+tint;
      data[k]=min(255,232+v);data[k+1]=min(255,222+v);data[k+2]=min(255,205+v);data[k+3]=255;
    }
  }
  return tile(data,n,true);
}

// Wrapped board with a rolled edge and independent UVs for the faces
// and the strip of cloth around the edge. Hinge radii differ from the
// generous rounding on the outside corners.
function board(g,m,x,w,d,bottom,h,inner,outer,round){
  const pos=[],uv=[],ix=[],loops=[];
  const path=(y,inset)=>{
    const ring=[];
    for(let k=0;k<4;k++){
      const signX=k===0||k===3?1:-1,signZ=k<2?1:-1;
      const r=signX*x>=0?outer:inner;
      const cx=x+signX*(w/2-r),cz=signZ*(d/2-r);
      for(let j=0;j<=12;j++){
        const a=(k+j/12)*PI/2;
        ring.push([cx+(r-inset)*cos(a),y+bottom,cz+(r-inset)*sin(a)]);
      }
    }
    return ring;
  };
  const e=round;
  for(const [y,p] of [[0,e],[.08*e,.62*e],[.32*e,.27*e],[.63*e,.07*e],[e,0],
    [h-e,0],[h-.63*e,.07*e],[h-.32*e,.27*e],[h-.08*e,.62*e],[h,e]]){
    const ring=path(y,p);
    const n=ring.length;
    let length=0;
    for(let j=0;j<=n;j++){
      const [xx,yy,zz]=ring[j%n];
      if(j)length+=Math.hypot(xx-ring[j-1][0],zz-ring[j-1][2]);
      const i=pos.length/3;
      pos.push(xx*mm,yy*mm,zz*mm);
      uv.push(length*mm*2.3,yy*mm*2.3);
      if(j&&loops.length)quad(ix,i-n-2,i-n-1,i-1,i,false);
    }
    loops.push(ring);
  }
  for(const [ring,top] of [[loops[0],false],[loops.at(-1),true]]){
    const centre=pos.length/3;
    for(const [xx,yy,zz] of [[x,ring[0][1],0],...ring]){
      pos.push(xx*mm,yy*mm,zz*mm);uv.push(xx*mm*2.3,zz*mm*2.3);
    }
    for(let i=0;i<ring.length;i++){
      const a=centre+1+i,b=centre+1+(i+1)%ring.length;
      if(top)ix.push(centre,b,a);else ix.push(centre,a,b);
    }
  }
  const o=patch(g,'Bookcloth',m,pos,uv,ix);
  o.geometry.userData.metricUV=true;
}

function stitch(g,mat,height){
  const twine=mat('cloth',0xf3e6d5);
  const flax=mat('cloth',0xe4d1ac);
  // Keep the coarse bounce colours independent of the bleached strands.
  twine.userData.albedo=0xeadcbd;flax.userData.albedo=0xd2b18a;
  // Two plies of waxed linen, with a short transverse loop at each station.
  for(let k=0;k<2;k++){
    const points=[];
    for(let i=0;i<=660;i++){
      const z=-103.5+207*i/660,t=i*tau/7+PI*k;
      const x=.149*cos(t)+.047*sin(.51*z);
      const y=height(0,z)+.309+.105*sin(t)-.79*ease((abs(z)-101.6)/1.9);
      points.push(V(x,y,z));
    }
    cord(g,'Linen thread',k?flax:twine,points,.192,990,6);
  }
  for(let j=-6;j<=6;j++){
    const z=15.5*j+.19*sin(j*3.37);
    for(const dz of [-.135,.135]){
      const points=[];
      for(let i=0;i<=10;i++){
        const x=(i-5)*.157;
        points.push(V(x,height(0,z)+.683-.74*(x/.785)**2,z+dz+x*.43));
      }
      cord(g,'Kettle stitch',flax,points,.159,12);
    }
  }
}

function ribbon(g,mat){
  const m=mat('cloth',0x983432,{side:T.DoubleSide,roughness:.67});
  const selvedge=mat('cloth',0xc18355,{roughness:.78});
  const path=new T.CatmullRomCurve3([
    V(-5.2,6.98,102.6),V(-5.3,6.71,104.81),V(-5.54,5.81,105.92),
    V(-5.71,4.7,106.83),V(-5.8,3.42,107.69),V(-6.05,2.46,108.48),
    V(-6.31,.76,110.04),V(-7.33,.13,112.45),V(-10.1,.14,119),
    V(-15.72,.45,128),V(-23.1,.135,141)
  ]);
  const n=84,k=12,pos=[],uv=[],ix=[];
  const thread=[[],[]];
  for(let j=0;j<=n;j++){
    const t=j/n,centre=path.getPointAt(t);
    const angle=ease((t-.17)/.48)*.5;
    for(let i=0;i<=k;i++){
      const f=i/k-.5,u=6.87*f,index=j*(k+1)+i;
      const x=centre.x/mm+u*cos(angle);
      const y=max(.047,centre.y/mm+.16*cos(PI*f)+.05*sin(18*t+8*f)+u*.075*bell((t-.68)/.23));
      const z=centre.z/mm+u*sin(angle)+abs(u)*.70*ease((t-.86)/.14);
      pos.push(x*mm,y*mm,z*mm);
      uv.push(6.5*u*mm,4*t*.043);
      if(i===1||i===k-1)thread[i===1?0:1].push(V(x,y+.025,z));
      if(j&&i)quad(ix,index-k-2,index-k-1,index-1,index,false);
    }
  }
  const o=patch(g,'Silk marker',m,pos,uv,ix);
  o.geometry.userData.metricUV=true;
  for(const points of thread)cord(g,'Selvedge',selvedge,points,.074,99,6);
}

export function book(g,makeMaterial){
  function mat(kind,colour,options){
    const m=makeMaterial(kind,colour,options);
    m.userData.journal=true;
    return m;
  }
  const {printed,blank,normal}=stationery();
  const paper=map=>mat('paper',0xffffff,{map,normalMap:normal,roughness:.87});
  const materials={
    margin:paper(blank),ruled:paper(printed),blank:paper(blank),
    rimPaper:mat('paper',0xffffff,{map:cutPaper(),roughness:.9})
  };
  materials.rimPaper.userData.cutEdge=true;
  materials.blank.userData.below=true;
  materials.margin.userData.writingSurface=true;
  materials.ruled.userData.writingSurface=true;
  const cloth=mat('cloth',0x712b33,{roughness:.78});
  const hinge=mat('cloth',0x59232b);
  const endpaper=mat('paper',0xe0caa3);
  board(g,hinge,0,11.7,216,.01,2.32,2.8,2.8,.75);
  for(const side of [-1,1])board(g,cloth,side*74.8,142.7,216,.01,2.41,2.6,9.4,1.06);
  board(g,endpaper,0,286.2,211.1,2.31,boardTop-2.31,8,8,.15);
  const top=[];
  for(const side of [-1,1]){
    for(let layer=0;layer<=3;layer++){
      const rows=cut(side,layer,layer===0?full:reduced);
      if(!layer)top.push(rows);
      leaf(g,side,rows,materials,layer);
    }
  }
  const height=support(...top);
  stitch(g,mat,height);
  ribbon(g,mat);
  return height;
}
