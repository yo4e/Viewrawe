// Measurements in this file are millimetres. The shaft runs along +Z.
// Every change in finish reuses the same boundary ring on the solid.
import * as T from '../vendor/three.module.js';

const {PI,cos,sin,tan,abs,max,min,round,floor,sqrt}=Math;
const TAU=2*PI, N=216, A=3.46, nose=88.48, flat=87.49;
const mix=(a,b,t)=>a+(b-a)*t;
const clamp=x=>max(0,min(1,x));
const randomSequence=seed=>()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;

// Radius of a regular hexagon with circular fillets tangent to its faces.
function hex(a,apothem=A,fillet=.473) {
  const b=PI/3, d=abs(a-b*round(a/b)), c=(apothem-fillet)/cos(b/2);
  if(tan(d)*(c+fillet*cos(b/2))>=fillet*.5) return apothem/cos(b/2-d);
  return c*cos(d)+sqrt(max(0,fillet*fillet-(c*sin(d))**2));
}
function barrel(a,z){
  // A small swell at the end of the dip coat.
  const lip=.023*Math.exp(-(((z-69.9)/5)**2));
  return hex(a,A+lip+.004*sin(a*7+.2*z)+.002*cos(18*a-z*.36));
}
function blade(a,z){
  // Tool runout, shallow longitudinal flutes and a helicoidal witness line.
  const flute=.00061*cos(23*a+.26*z)+.00032*sin(43*a-.14*z);
  return (nose-z)*(.2215+.0027*cos(a-.41)+.0013*cos(2*a+.9)+flute)
    +.0028*sin(10.7*z-a)+.0013*cos(24.1*z+a*2);
}
function solve(lo,hi,fn){
  for(let i=0;i<29;i++){
    const m=(lo+hi)*.5;
    if(fn(m)>0)lo=m;else hi=m;
  }
  return (lo+hi)*.5;
}

function profile(a){
  // The lacquer boundary follows the actual cone/hex intersection. Cutting
  // the corners first places them farther from the point than the flats.
  const cut=solve(67,75,z=>blade(a,z)-barrel(a,z));
  const core=solve(81,86,z=>blade(a,z)-(1.044+.026*sin(a+.8)+.012*cos(7*a)+.007*sin(39*a)));
  const slope=.49*cos(a)-.57*sin(a);
  const contact=solve(86,88,z=>flat+blade(a,z)*slope-z);
  const black=[],brass=[],paint=[],edge=[],wood=[],lead=[],wear=[];
  const join=(from,to)=>to.push(from[from.length-1]);
  const r=hex(a);
  for(const [z,radius,blend] of [
    [-88,2.785,0],[-87.98,2.944,0],[-87.93,3.072,0],[-87.832,3.168,0],
    [-87.697,3.226,0],[-87.522,3.245,0],[-86.8,3.26,0],[-85.1,3.288,.025],
    [-82.5,3.36,.15],[-80.05,3.42,.57],[-78.65,3.434,.82],[-78.21,3.447,.92],
    [-78.04,3.458,.978],[-78.02,3.454,.982]
  ]) black.push([mix(radius,r-.008,blend),z]);
  join(black,brass);
  for(const [z,dr] of [
    [-78,.013],[-77.96,.041],[-77.90,.06],[-77.82,.062],
    [-77.74,.049],[-77.70,.037],[-77.65,.036],[-77.59,.045],[-77.55,.048],
    [-76.51,.048],[-76.45,.041],[-76.4,.016],[-76.38,0]
  ])brass.push([r+dr,z]);
  join(brass,paint);
  for(let i=0;i<44;i++){
    const z=mix(-76.27,cut-.048,i/43);
    paint.push([barrel(a,z),z]);
  }
  // Very small radius on the paint torn back by the sharpener.
  for(let i=1;i<=5;i++){
    const t=i/5,z=mix(cut-.048,cut+.091,t);
    paint.push([mix(barrel(a,z),blade(a,z),t*t),z]);
  }
  join(paint,edge);
  const start=cut+.312+.024*sin(52*a)+.026*cos(39*a);
  for(let j=1;j<=3;j++){
    const z=mix(cut+.091,start,j/3);
    edge.push([blade(a,z),z]);
  }
  join(edge,wood);
  for(let i=1;i<=99;i++){
    const z=mix(start,core,i/99);
    wood.push([blade(a,z),z]);
  }
  join(wood,lead);
  for(let i=1;i<=29;i++){
    const z=mix(core,contact-.052,i/29);
    lead.push([blade(a,z),z]);
  }
  // The last stroke wore a tilted plane into the point. Round its lip with
  // a quadratic fillet and close it with a disk in that very same plane.
  join(lead,wear);
  const end=blade(a,contact);
  for(let j=1;j<=5;j++){
    const t=j/5,q=(1-t)**2;
    wear.push([end+(blade(a,contact-.052)-end)*q-.042*t*t,contact-.052*q-.042*t*t*slope]);
  }
  return [black,brass,paint,edge,wood,lead,wear];
}

function model(group,materials){
  const samples=Array.from({length:N},(_,i)=>{
    // Spend more vertices where curvature is highest.
    const phi=i*TAU/N-PI/2,a=phi-.067*sin(6*phi);
    return {a,x:cos(a),y:sin(a),rings:profile(a)};
  });
  let previous=null;
  function add(name,material,p,uv,idx){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
    g.setIndex(idx);g.computeVertexNormals();
    const mesh=new T.Mesh(g,material);
    mesh.name=name; group.add(mesh);
    return g;
  }
  function side(k,name,material,lo,hi){
    const p=[],uv=[],idx=[],rows=samples[0].rings[k].length;
    for(let j=0;j<rows;j++)for(let i=0;i<=N;i++){
      const {a,x,y,rings}=samples[i%N];
      const [r,z]=rings[k][j];
      p.push(r*x*.001,r*y*.001,z*.001);
      let v=i===N?1:(a+PI/2)/TAU;
      if(k===2) {
        // Linear on each flat so the hot stamp does not fan out near edges.
        const face=round(v*6),theta=(v*6-face)*PI/3;
        v=(face+.5*tan(theta)/tan(PI/6))/6;
      }
      uv.push((hi-z)/(hi-lo),v);
      if(i&&j){
        const d=j*(N+1)+i;
        idx.push(d-N-2,d-N-1,d-1,d-N-1,d,d-1);
      }
    }
    const g=add(name,material,p,uv,idx);
    const normal=g.attributes.normal, last=(rows-1)*(N+1);
    const join=(a,i,b,j)=>{
      const n=new T.Vector3().fromBufferAttribute(a,i)
        .add(new T.Vector3().fromBufferAttribute(b,j)).normalize();
      a.setXYZ(i,n.x,n.y,n.z);b.setXYZ(j,n.x,n.y,n.z);
    };
    for(let j=0;j<=last;j+=N+1)join(normal,j,normal,j+N);
    if(previous)for(let i=0;i<=N;i++)join(previous.normal,previous.last+i,normal,i);
    previous={normal,last};
  }
  side(0,'End dip',materials.black,-88,-77.8);
  side(1,'Rolled brass',materials.brass,-78.1,-76.3);
  side(2,'Ochre • 2B',materials.paint,-76.5,73.5);
  side(3,'Cut paint',materials.edge,69,74);
  side(4,'Incense cedar',materials.wood,70,84.5);
  side(5,'Graphite',materials.lead,83,88);
  side(6,'Burnished lip',materials.wear,87,88);
  function close(front){
    const p=[0,0,(front?flat:-88)*.001],uv=[.5,.5],idx=[];
    samples.forEach(({x,y,rings},i)=>{
      const [r,z]=front?rings[6].at(-1):rings[0][0];
      p.push(r*x*.001,r*y*.001,z*.001);
      uv.push(.5+.48*x,.5+.48*y);
      const b=(i+1)%N+1;
      if(front)idx.push(0,i+1,b);else idx.push(0,b,i+1);
    });
    add(front?'Writing facet':'End face',front?materials.wear:materials.black,p,uv,idx);
  }
  close(false);close(true);
  return samples;
}

// Quasi-static placement on the actual, piecewise planar sheets. Find the
// lowest rigid pose supported on both sides of the pencil's centre of mass.
// Angles are small, but the final support tests use full Euler rotations.
function settle(group,samples,height) {
  const x0=78,z0=1,yaw=Math.atan2(-64,164);
  const X=[],Y=[],Z=[],H=[];
  // Only the downward-facing flats and their fillets can support this
  // pencil. Sample long longitudinal edges between tessellation rows too.
  for(const {x,y,rings} of samples){
    if(y>-.66)continue;
    for(const strip of rings.slice(0,4)){
      let [r0,s0]=strip[0];
      for(const [r,s] of strip){
        const steps=max(1,Math.ceil((s-s0)/.32));
        for(let k=1;k<=steps;k++){
          const radius=mix(r0,r,k/steps);
          if(y*radius > -3.03)continue;
          X.push(x*radius);Y.push(y*radius);Z.push(mix(s0,s,k/steps));
        }
        [r0,s0]=[r,s];
      }
    }
  }
  const n=X.length, B=new Float64Array(n);
  let pitch=0,roll=0,base=0,back=0,front=0;
  function project(i){
    const x=X[i]*cos(roll)-Y[i]*sin(roll);
    const y=X[i]*sin(roll)+Y[i]*cos(roll);
    const z=Z[i]*cos(pitch)-y*sin(pitch);
    return [x0+x*cos(yaw)+z*sin(yaw),base+y*cos(pitch)+Z[i]*sin(pitch),z0+z*cos(yaw)-x*sin(yaw)];
  }
  function sample(){
    for(let i=0;i<n;i++){
      const [x,,z]=project(i);
      H[i]=height(x,z);
    }
  }
  // For a given roll, update pitch from the slope between active constraints.
  function balance(){
    const s=sin(roll)*cos(pitch), c=cos(roll)*cos(pitch);
    for(let i=0;i<n;i++)B[i]=H[i]-X[i]*s-Y[i]*c;
    let t=sin(pitch);
    for(let j=0;j<9;j++){
      let l=-Infinity,r=-Infinity;
      for(let i=0;i<n;i++){
        const h=B[i]-t*Z[i];
        if(Z[i]<0){ if(h>l){l=h;back=i;} }
        else if(h>r){r=h;front=i;}
      }
      base=max(l,r);
      if(abs(r-l)<1e-9)break;
      t+=(r-l)/(Z[front]-Z[back]);
    }
    pitch=Math.asin(t);
    const ax=X[back]*cos(roll)-Y[back]*sin(roll);
    const bx=X[front]*cos(roll)-Y[front]*sin(roll);
    return ax*Z[front]-bx*Z[back];
  }
  for(let pass=0;pass<3;pass++){
    sample();
    let lo=-.102,hi=.102;
    for(let j=0;j<15;j++){
      roll=(lo+hi)/2;
      if(balance()>0)lo=roll;
      else hi=roll;
    }
  }
  for(let j=0;j<3;j++){sample();balance();}
  // A 0.2 µm guard band accommodates the conversion into Float32 metres.
  base+=.0002;
  group.position.set(x0*.001,base*.001,z0*.001);
  group.rotation.set(-pitch,yaw,roll,'YXZ');
  group.userData.contacts=[project(back),project(front)];
  group.userData.tip=new T.Vector3(0,0,flat).applyQuaternion(group.quaternion)
    .addScaledVector(group.position,1000).toArray();
}

function finishes(mat){
  function surface(color,roughness,metalness,coating={}) {
    const kind=metalness>.65?'metal':'plain';
    const m=mat(kind,coating.map?0xffffff:color,{roughness,metalness,...coating});
    m.userData.nib=true;m.userData.albedo=color;
    return m;
  }
  const textures=typeof document==='undefined'?{}:paintMaps();
  return {
    black:surface(0x17171b,.23,.08,textures.black),
    brass:surface(0xe4b760,.235,.9,textures.brass),
    paint:surface(0xc78014,.28,0,textures.paint),
    edge:surface(0xb87b2b,.47,0),
    wood:surface(0xd1996b,.7,0,textures.wood),
    lead:surface(0x393839,.43,.39,textures.lead),
    wear:surface(0x4a4847,.26,.51,textures.wear)
  };
}

export function pencil(book,mat,height){
  const group=new T.Group();group.name='Viewrawe 2B';
  const samples=model(group,finishes(mat));
  settle(group,samples,height);
  book.add(group);
  return group;
}

let cache;
function paintMaps(){
  if(cache)return cache;
  const detail=smallMaps();
  cache={...detail,paint:lacquer(),wood:cedar()};
  return cache;
}

// Periodic in the circumferential direction. Long, narrow cells describe
// fibres and streaks that follow the long axis rather than isotropic noise.
function grain(field,w,h,nx,ny,amplitude,random){
  const stride=nx+1, lattice=new Float32Array(stride*ny);
  for(let i=0;i<lattice.length;i++)lattice[i]=(2*random()-1)*amplitude;
  for(let j=0;j<h;j++){
    const v=ny*j/h,y=floor(v),b=v-y;
    const row=y*stride,next=((y+1)%ny)*stride;
    for(let i=0;i<w;i++){
      const u=nx*i/w,x=floor(u);
      const a=mix(lattice[row+x],lattice[next+x],b);
      const c=mix(lattice[row+x+1],lattice[next+x+1],b);
      field[j*w+i]+=mix(a,c,u-x);
    }
  }
}
function tile(values,w,h,srgb=false) {
  const t=new T.DataTexture(new Uint8Array(values.buffer),w,h);
  t.wrapT=T.RepeatWrapping;
  t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;
  t.anisotropy=8;t.generateMipmaps=true;
  if(srgb)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;
  return t;
}
function finish(w,h,albedo,properties,relief,metallic=false){
  const n=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++){
    const prev=((y+h-1)%h)*w, next=((y+1)%h)*w;
    for(let x=0;x<w;x++){
      const i=y*w+x;
      const a=.5*(relief[x?i-1:i]-relief[x<w-1?i+1:i]);
      const b=.5*(relief[prev+x]-relief[next+x]);
      const scale=127/sqrt(1+a*a+b*b);
      n[i*4]=128+a*scale;n[i*4+1]=128+b*scale;n[i*4+2]=128+scale;n[i*4+3]=255;
    }
  }
  const packed=tile(properties,w,h);
  const m={map:tile(albedo,w,h,true),normalMap:tile(n,w,h),roughness:1,roughnessMap:packed};
  if(metallic){m.metalness=1;m.metalnessMap=packed;}
  return m;
}
function smallMaps(){
  // Low-amplitude coating irregularities and cutter tracks. The exposed
  // writing facet has a different polish from the untouched graphite.
  const random=randomSequence(2769);
  function varnish(base,roughness,power,turns,graphite=false) {
    const w=256,h=384,l=w*h,src=new Float32Array(l);
    grain(src,w,h,4,167,.69,random);
    grain(src,w,h,24,234,.44,random);
    const color=new Uint8ClampedArray(l*4),value=new Uint8ClampedArray(l*4);
    // Long silver striations where the blade polishes a graphite ridge.
    if(graphite)grain(src,w,h,3,73,.84,random);
    for(let i=0;i<l;i++){
      const f=src[i]+random()*.54-.27;
      const tool=turns*sin(.53*(i%w)+.01636246*floor(i/w));
      const shine=graphite?clamp((f-.25)*1.8):0;
      for(let k=0;k<3;k++)color[i*4+k]=base[k]+f*6.1+tool*3+shine*49;
      color[i*4+3]=value[i*4+3]=255;
      value[i*4+1]=max(32,roughness*255+f*17+13*tool-shine*39);
      src[i]=power*(f+.5*tool);
    }
    return finish(w,h,color,value,src);
  }
  return {
    black:varnish([23,23,26],.18,.094,.11),
    brass:varnish([237,190,104],.191,.083,.51),
    lead:varnish([76,76,79],.324,.353,.51,true),
    wear:varnish([89,89,93],.185,.086,.07,true)
  };
}
function cedar(){
  const w=768,h=1024,n=w*h,random=randomSequence(134);
  const colour=new Uint8ClampedArray(n*4),rm=new Uint8ClampedArray(n*4);
  const pulp=new Float32Array(n),fibres=new Float32Array(n);
  grain(pulp,w,h,5,19,.53,random);
  grain(pulp,w,h,11,49,.41,random);
  grain(fibres,w,h,7,126,.48,random);
  grain(fibres,w,h,17,203,.38,random);
  grain(fibres,w,h,25,368,.44,random);
  grain(fibres,w,h,82,621,.35,random);
  // Ragged, individually raised slivers with darker torn channels.
  for(let j=0;j<3090;j++){
    const x0=floor(random()*w),y0=random()*h,dx=8+floor(random()**2*182);
    const dy=(random()-.5)*17,size=.31+random()*.75;
    const width=1+floor(random()**1.6*6);
    for(let k=0;k<dx && x0+k<w;k++){
      const t=k/dx,x=x0+k,y=y0+dy*t+.54*sin(t*8),f=y-floor(y);
      const i=(floor(y)+h)%h;
      const s=size*sin(t*PI);
      for(let b=0;b<width;b++) {
        const y1=(i+b)%h,y2=(i+b+1)%h;
        const v=s*(.55+.45*random());
        fibres[y1*w+x]+=v*(1-f);fibres[y2*w+x]+=v*f;
        fibres[((y1+width)%h)*w+x]-=v*(1-f);
        fibres[((y2+width)%h)*w+x]-=v*f;
      }
    }
  }
  // The blade also lifts short, broken chips. Across a cut, slip the
  // fibres in and out of phase so the grain does not fan out evenly.
  for(let j=0;j<7500;j++){
    const x=floor(random()*w),y=floor(random()*h),dx=5+floor(random()**2*38);
    const deep=(.19+random()*.83),curl=(random()-.5)*6;
    for(let k=0;k<dx && x+k<w;k++){
      const t=k/dx;
      const b=(y+h+round(t*curl+sin(t*PI)))%h;
      const d=deep*sin(PI*t)*(.28+.72*random());
      fibres[b*w+x+k]-=d;fibres[((b+1)%h)*w+x+k]-=.44*d;
      fibres[((b+2)%h)*w+x+k]+=.64*d;
    }
  }
  const scratches=new Float32Array(w);
  for(let x=0;x<w;x++)scratches[x]=sin(x*.58)*sin(x*.081);
  for(let i=0;i<n;i++){
    const x=i%w,k=i*4,dust=clamp(1-abs(x/w-.093)*24);
    const f=fibres[i],b=pulp[i],speck=random()-.5;
    const channel=min(0,f+.21);
    const y=36*f+24*b+32*channel+speck*23-dust*(25+f*12);
    colour[k]=222+y*.88; colour[k+1]=165+y; colour[k+2]=122+y*.93;
    colour[k+3]=rm[k+3]=255;
    rm[k+1]=159-23*f+32*speck+24*b;
    fibres[i]=f*1.53+speck*.33+.126*scratches[x]+.28*b;
  }
  return finish(w,h,colour,rm,fibres);
}

// A single embossing die. Red = black-brown ink, green = gilt, blue = wear.
// The image is read as coverage; the metal and surface relief follow the ink.
function die(w,h,random){
  const mask=document.createElement('canvas');
  mask.width=w;mask.height=h;
  const c=mask.getContext('2d',{willReadFrequently:true});
  const ink='#ff0000',foil='#00ff00';
  c.fillStyle='#000';c.fillRect(0,0,w,h);
  c.translate(0,h/2);
  c.textAlign='center';c.textBaseline='middle';
  function label(text,x,em,tracking,font,colour){
    c.fillStyle=colour;c.font=em+'px '+font;
    const advances=Array.from(text,s=>c.measureText(s).width+tracking);
    let cursor=x-advances.reduce((a,b)=>a+b,0)/2;
    Array.from(text).forEach((s,i)=>{
      c.fillText(s,cursor+advances[i]*.5,2);
      cursor+=advances[i];
    });
  }
  c.save();c.translate(1977,0);
  c.rotate(PI/4);c.strokeStyle=ink;c.lineWidth=3.7;
  c.strokeRect(-21,-21,42,42);c.fillStyle=foil;c.fillRect(-13,-13,26,26);
  c.rotate(-PI/4);c.fillStyle=ink;c.beginPath();
  for(let i=0;i<8;i++){
    const r=i%2?5:19;
    c.lineTo(r*cos(PI*i/4),r*sin(PI*i/4));
  }
  c.fill();c.restore();
  label('VIEWRAWE',2286,66,13.3,'Georgia,serif',ink);
  c.fillStyle=foil;c.fillRect(2576,-1.8,105,3.6);
  label('FINE CEDAR',2880,37,7.5,'Georgia,serif',ink);
  c.fillStyle=ink;c.beginPath();c.ellipse(3730,0,78,34,0,0,TAU);c.fill();
  c.strokeStyle=foil;c.lineWidth=2;
  c.beginPath();c.ellipse(3730,0,70,28,0,0,TAU);c.stroke();
  label('2B',3730,53,6,'Georgia,serif',foil);

  // Wear concentrates on the six long bevels. Occasional short oblique
  // hairlines across the flats interrupt the otherwise longitudinal grain.
  c.setTransform(1,0,0,1,0,0);c.lineCap='round';
  for(let i=0;i<276;i++){
    const x=50+random()*(w-100),corner=random()<.73;
    const y=corner?(floor(random()*6)+.5)*h/6+5*(random()-.5):random()*h;
    const length=3+random()**2*(corner?79:36);
    c.strokeStyle='rgba(0,0,255,'+(.22+random()*.76)+')';
    c.lineWidth=corner?.53+random()**2*3:.45+random()*.68;
    c.beginPath();c.moveTo(x,y);
    c.lineTo(x+length*.6,y+(random()-.5)*(corner?3:12));
    c.lineTo(x+length,y+(random()-.5)*(corner?4:9));c.stroke();
  }
  return c.getImageData(0,0,w,h).data;
}

function lacquer(){
  const w=4096,h=648,n=w*h,random=randomSequence(242);
  const stamp=die(w,h,random),surface=new Float32Array(n);
  grain(surface,w,h,58,136,.63,random);
  grain(surface,w,h,215,285,.43,random);
  grain(surface,w,h,529,432,.32,random);
  // Broken streaks of clearcoat and small dimples between them.
  grain(surface,w,h,1573,366,.29,random);
  for(let i=0;i<8400;i++){
    const x=floor(random()*w),y=floor(random()*h);
    const len=3+floor(random()**3*39),strength=random()**3*.86;
    const d=1+floor(random()*2);
    for(let j=x;j<min(w,x+len);j++){
      const v=strength*sin((j-x)*PI/len);
      surface[y*w+j]+=v;
      surface[((y+d)%h)*w+j]-=.84*v;
    }
  }
  const colour=new Uint8ClampedArray(n*4),rm=new Uint8ClampedArray(n*4);
  for(let j=0;j<h;j++){
    const edge=abs(j%(h/6)-h/12);
    const rim=max(0,1-edge/11)**2;
    for(let i=0;i<w;i++){
      const k=j*w+i,d=k*4,t=((h-1-j)*w+i)*4;
      const fibre=surface[k], speck=random()-.5;
      const ink=stamp[t]/255,foil=stamp[t+1]/255,worn=stamp[t+2]/255;
      const fade=clamp(rim*(.46+.57*fibre)+worn*.84);
      const patch=(1-ink-foil),flaw=speck*8+fibre*7.8;
      colour[d]=patch*(198+fade*23)+ink*54+foil*245+flaw;
      colour[d+1]=patch*(129+fade*36)+ink*40+foil*198+flaw;
      colour[d+2]=patch*(20+fade*81)+ink*25+foil*109+flaw;
      colour[d+3]=rm[d+3]=255;
      rm[d+1]=max(33,59+fibre*21+speck*20+fade*33+worn*60+ink*13-foil*14);
      rm[d+2]=182*foil+52*ink;
      surface[k]=fibre*.324+speck*.097-worn*.86-.57*(ink+foil)+rim*.112*fibre;
    }
  }
  return finish(w,h,colour,rm,surface,true);
}
