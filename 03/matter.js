// Seamless data fields, generated from seeds. R / A hold two separate
// reflectance signals. G / B hold the differential of the height field.
import {rnd,mix,smooth,tile,clamp} from './forms.js';

export function noise(random,size){
  const v=Float32Array.from({length:size*size},()=>random()-.5);
  // Each octave has its *own* spatial period. Wrapping just the fine
  // lattice leaves a vertical/horizontal step in long-wave variations.
  const wrap=(p,d)=>d===size?p&(size-1):p-d*Math.floor(p/d);
  return (x,y,nx=size,ny=nx)=>{
    const i=Math.floor(x),j=Math.floor(y),f=smooth(x-i);
    const a=wrap(i,nx),b=wrap(i+1,nx);
    const c=size*wrap(j,ny),d=size*wrap(j+1,ny);
    return mix(mix(v[a+c],v[b+c],f),mix(v[a+d],v[b+d],f),smooth(y-j));
  };
}

export function field(size,fn,slope=1){
  const index=(x,y)=>(x&(size-1))+(y&(size-1))*size;
  const pixels=new Uint8ClampedArray(size*size*4),height=new Float32Array(size*size);
  const values=[.5,0,.5];
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=index(x,y);
    fn(x,y,values);
    pixels[4*k]=255*values[0];
    pixels[4*k+3]=255*values[2];
    height[k]=values[1];
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const k=4*index(x,y);
    pixels[k+1]=128+slope*127*(height[index(x-1,y)]-height[index(x+1,y)]);
    pixels[k+2]=128+slope*127*(height[index(x,y-1)]-height[index(x,y+1)]);
  }
  return tile(pixels,size);
}

// Iron inclusions reacting at different depths. Small pits move the
// reflection independently of colour, with a narrow amber halo.
export function glazeTile(){
  const w=512,random=rnd(87538),n=noise(random,128);
  const iron=new Float32Array(w*w),dimples=new Float32Array(w*w);
  for(let k=0;k<3200;k++){
    const x=random()*w,y=random()*w;
    const r=.33+(k<121?5.02:1.36)*random()**1.85;
    const t=random()*6.283,s=Math.sin(t),c=Math.cos(t);
    const a=.71+.63*random(),b=.72+.53*random(),m=.14+.84*random(),f=.29+random();
    for(let i=Math.floor(x-3*r);i<=x+3*r;i++)for(let j=Math.floor(y-3*r);j<=y+3*r;j++){
      const u=((i-x)*s+(j-y)*c)/(r*a),v=((i-x)*c-(j-y)*s)/(r*b);
      const d=(u*u+v*v)*(.84+.32*random());
      const id=(i&511)+(j&511)*w;
      iron[id]+=m*(.69*Math.exp(-2.66*d)+.35*Math.exp(-.33*d));
      dimples[id]+=f*(.19*Math.exp(-1.2*d)-.37*Math.exp(-3.9*d));
    }
  }
  return field(w,(x,y,v)=>{
    const id=x+w*y,grit=(random()+random()-1);
    const small=n(x/4,y/4,128);
    const broad=n(x/16+9,y/16+71,32);
    v[0]=.5-.69*iron[id]+grit*.024+small*.043;
    v[1]=dimples[id]+grit*.036+small*.069+.176*broad;
    v[2]=.5+small*.4+broad*.52+.091*grit;
  },2.75);
}

// Cork agglomerate. A warped cellular boundary plus fine streaking at
// an independent orientation inside each piece. Edge cracks are lower
// and darker. The same data wraps around the cut side of the coaster.
export function corkTile(){
  const size=512,random=rnd(46177),n=noise(random,256);
  const freq=32;
  const grains=Array.from({length:freq**2},()=>{
    const a=Math.PI*random();
    return {x:random(),y:random(),c:Math.cos(a),s:Math.sin(a),
      tone:.23+.64*random(),lift:random(),pitch:1.7*random()+1.2,spore:random()};
  });
  return field(size,(x,y,out)=>{
    const p=n(x/4,y/4,128),q=n(x/2,y/2,256),grain=(random()+random()-1);
    const X=x/16+.28*p+.42*n(x/16,y/16,32)+q*.145;
    const Y=y/16+.31*n(y/4,x/4,128)+.52*n(y/16,x/16,32)-.148*q;
    const ix=Math.floor(X),iy=Math.floor(Y);
    let a=1e5,b=1e5,g,u,v;
    for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
      const m=grains[(i&31)+32*(j&31)];
      const dx=X-i-m.x,dy=Y-j-m.y;
      const d=dx*dx+dy*dy;
      if(d<a){b=a;a=d;g=m;u=dx;v=dy}
      else if(d<b)b=d;
    }
    const crack=1-smooth((Math.sqrt(b)-Math.sqrt(a))*8.29);
    const line=(u*g.c-v*g.s)*g.pitch*17+(p+q)*1.32;
    const pores=smooth((.39-g.spore)*4)*smooth(2.1*(Math.sin(line)-.3+q));
    out[0]=g.tone+.26*grain+.32*p+.24*q-.227*crack-.329*pores;
    out[1]=.54*g.lift+grain*.193+.28*p+.12*q-.197*crack-.4*pores;
    out[2]=clamp(.24+g.lift*.46+grain*.24+.09*Math.sin(line)-.44*pores);
  },1.08);
}

// A diminishing raft of fine espresso foam around the meniscus. The
// larger bubbles in objects/kiln.js are individual curved surfaces.
export function cremaTile(){
  const w=512,rand=rnd(23111),n=noise(rand,256);
  const tiny=new Float32Array(w*w);
  for(let i=0;i<13200;i++){
    const x=w*rand(),y=w*rand(),r=.47+2.6*rand()**4;
    const f=rand();
    for(let j=Math.floor(y-r-1);j<=y+r+1;j++)for(let k=Math.floor(x-r-1);k<=x+r+1;k++){
      const d=Math.hypot(k-x,j-y)/r;
      const value=(.47*smooth((1.37-d)*3)-smooth((.97-d)*3.6))*(.4+f);
      tiny[(k&511)+w*(j&511)]+=value;
    }
  }
  return field(w,(x,y,a)=>{
    const dx=x*11/w,dy=y*11/w;
    const s=n(dx+2.14,dy+6,11),t=n(dx-2.64,dy+7,11);
    const wave=n(dx*2+s*1.92,dy*2+t*1.87,22);
    const ripple=n(dx*4+wave*3+s*4,dy*4+wave+t*4,44);
    const grain=n(x/2,y/2,256),g=rand()+rand()-1;
    a[0]=.5+tiny[x+y*w]*.72+g*.22+.14*ripple;
    a[1]=tiny[x+y*w]*.26+grain*.23+g*.035+ripple*.37;
    a[2]=.5+.35*s+.61*wave+.27*ripple+.19*grain;
  });
}

// Sand-blasted alloy, mould-polished ABS and faint streaks in the
// oleophobic coating share this neutral field at different scales.
export function satinTile(){
  const w=512,random=rnd(7831),n=noise(random,256);
  const nicks=new Float32Array(w*w);
  for(let k=0;k<164;k++){
    const x=random()*w,y=random()*w,a=random()*6.28;
    const l=3+Math.round((k<40?69:9)*random()**2);
    const gain=.11+random()**2*.31;
    for(let i=0;i<=l;i++){
      const X=Math.floor(x+i*Math.cos(a)),Y=Math.floor(y+i*Math.sin(a));
      nicks[(X&511)+w*(Y&511)]+=gain*Math.sin(i*Math.PI/l);
    }
  }
  return field(w,(x,y,v)=>{
    const grit=(random()+random()+random()-1.5);
    const d=nicks[x+y*w];
    const layer=n(x*.5,y*.5);
    v[0]=.5+.317*grit+.245*layer-d;
    v[1]=grit*.19+.136*layer-d*.64;
    v[2]=.51+n(x/16,y/16,32)*.58+.45*n(x/8,y/8,64)+.139*layer+.12*grit-d;
  });
}

// Directionless patina with locally burnished scratches. Scratches here
// affect polish as well as the normal, so they appear in raking light.
export function patinaTile(){
  const w=512,rand=rnd(86211),n=noise(rand,256);
  const lines=new Float32Array(w*w);
  for(let j=0;j<872;j++){
    const x=rand()*w,y=rand()*w;
    const a=rand()*6.283,d=rand()*.009-.004;
    const len=6+Math.floor(107*rand()**3);
    const amount=.01+.33*rand()**3;
    for(let i=0;i<len;i++){
      const k=i-len*.5,ax=x+Math.sin(a+d*k)*k,ay=y+Math.cos(a+d*k)*k;
      const X=Math.floor(ax),Y=Math.floor(ay);
      const h=amount*Math.sin(i*Math.PI/len)*(.4+rand()*.75);
      for(let x0=X;x0<=X+1;x0++)for(let y0=Y;y0<=Y+1;y0++)
        lines[(x0&511)+512*(y0&511)]+=h*(1-Math.abs(ax-x0))*(1-Math.abs(ay-y0));
    }
  }
  return field(w,(x,y,v)=>{
    const grit=rand()+rand()-1;
    const f=n(x/16,y/16,32),e=n(x/8,y/8,64),d=n(x/2,y/2,256);
    const g=n(x/64,y/64,8)+n(x/32,y/32,16)*.71;
    const scratch=lines[x+512*y];
    const tarnish=.54*g+.43*f+.37*e+.36*d+.227*grit;
    v[0]=.5+.14*grit+.27*d+.27*e+.24*f+scratch*1.61;
    v[1]=grit*.093+d*.109+e*.12-.46*scratch;
    v[2]=.47+tarnish-.86*scratch;
  },1.48);
}

// Long runs of open vessels, groups of pores and a thin finish between
// them. Several passes make broken lines rather than a repeated bump ridge.
// One texel spans about 0.055 × 0.044 mm on a tangential section.
export function rayTile(){
  const w=512,rand=rnd(32287),n=noise(rand,256),h=new Float32Array(w*w);
  const at=(x,y)=>(x&511)+w*(y&511);
  for(let j=0;j<498;j++){
    const x=rand()*w,y=rand()*w,L=3+86*rand()**2.94;
    const rise=.842*(rand()-.5),dip=.45+rand()**2*.84,f=.11+.47*rand();
    for(let i=0;i<L;i++){
      const xx=Math.floor(x)+i;
      const yy=y+rise*i/L+.363*Math.sin(.071*i+rise);
      const q=Math.sin(Math.PI*i/L)**.68;
      const sl = .067+q*dip;
      for(let v=Math.floor(yy)-2;v<=yy+2;v++){
        const d=(v-yy)/sl;
        h[at(xx,v)]+=q*f*Math.exp(-d*d)*(.62+rand()*.38);
      }
    }
  }
  return field(w,(x,y,a)=>{
    const r=n(x*.25,y*.5,128,256),grain=rand()+rand()-1;
    const medium=n(x*.125,y*.5,64,256);
    const stria=n(x*.03125,y*.25,16,128);
    const ridge=.26*stria+.173*medium+.11*r;
    const pore=Math.min(.73,h[x+w*y]);
    a[0]=.50+ridge+.075*grain-pore;
    a[1]=.16*ridge+.017*grain-.77*pore;
    a[2]=.477+.74*pore-.31*ridge;
  },1.19);
}

// A 34 mm square of vegetable-tanned leather. Dense networks of shallow
// sulci, more widely spaced folds and sparse paired follicles deform
// different bands of the height field. The arrangement tiles in both axes.
export function grainTile(){
  const w=512,rand=rnd(408162),n=noise(rand,256);
  const pits=new Float32Array(w*w);
  for(let k=0;k<1148;k++){
    const x=rand()*w,y=rand()*w,d=.12+.43*rand();
    const a=2.69+rand()*1.6;
    const m=rand()>.37?1:2;
    for(let l=0;l<m;l++){
      const px=x+3.6*l*Math.cos(a),py=y+3.6*l*Math.sin(a);
      const r=.614+.79*rand();
      for(let j=Math.floor(py)-3;j<=py+3;j++)for(let i=Math.floor(px)-3;i<=px+3;i++){
        const u=(i-px)/r,v=(j-py)/r;
        const b=(.78*u*u+v*v-.46*u*v);
        pits[(i&511)+w*(j&511)]+=d*(1.38*Math.exp(-1.38*b)-.303*Math.exp(-.47*b));
      }
    }
  }
  const sites=(nx,ny,depth)=>{
    const grid=Array.from({length:nx*ny},()=>[.092+rand()*.816,.083+rand()*.834,depth*(.347+.67*rand())]);
    return (x,y)=>{
      x*=nx/w;y*=ny/w;
      const ix=Math.floor(x),iy=Math.floor(y);
      let a=99,b=99,id;
      for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
        const m=grid[(i&(nx-1))+nx*(j&(ny-1))];
        const d=(x-i-m[0])**2+(y-j-m[1])**2;
        if(d<a){b=a;a=d;id=m[2]}else if(d<b)b=d;
      }
      const hollow=1-smooth((Math.sqrt(b)-Math.sqrt(a))*5.9);
      return id*(.14-a*.27)-depth*hollow;
    };
  };
  const high=sites(32,64,.335),low=sites(16,16,.47);
  return field(w,(x,y,v)=>{
    const f=n(x/4,y/4,128),q=n(y/4+3,x/4,128),m=n(x/16,y/8,32,64);
    const tie=n(x/32+11,y/32,16);
    const u=x+11*m+1.58*f+12*tie,z=y+7*n(y/16,x/8,32,64)+1.62*q+16*n(y/32,x/32,16);
    const a=high(u,z),b=low(u+13*n(x/32,y/32,16),z+1.3*q);
    const seed=rand()+rand()-1;
    const depression=pits[x+w*y];
    const folded=a*(.78+.43*tie)+b*(.41+.51*m);
    v[0]=.58+folded-.97*depression+.235*m+.146*f+.112*seed;
    v[1]=folded-.762*depression+.104*seed+.13*f+.15*q+.442*m;
    v[2]=.514+.45*tie+.39*m+.47*f+.16*seed-.774*folded;
  },1.562);
}

// Traces in seat coordinates, not tiled over the leather. Areas under the
// thighs stretch differently from the pinched corners and the skirt. One
// channel holds abrasions in the finish and another the crease profile.
export function strainTile(){
  const w=1024,rand=rnd(36973);
  const marks=new Float32Array(w*w),dip=new Float32Array(w*w);
  function line(x0,z0,x1,z1,bend,size,depth,damage){
    const W=512/230;
    const d=Math.hypot(x1-x0,z1-z0);
    const u=(x1-x0)/d,v=(z1-z0)/d;
    const r=5*size+Math.abs(bend)+1.32;
    const phase0=rand()*6.28,phase1=rand()*6.28;
    const xend=Math.min(w,(Math.max(x0,x1)+r)*W+512),zend=Math.min(w,(Math.max(z0,z1)+r)*W+512);
    for(let z=Math.max(0,Math.floor((Math.min(z0,z1)-r)*W)+512);z<zend;z++){
      for(let x=Math.max(0,Math.floor((Math.min(x0,x1)-r)*W)+512);x<xend;x++){
        const xx=(x-512)/W-x0,zz=(z-512)/W-z0;
        const f=(xx*u+zz*v)/d;
        if(f<=0||f>=1)continue;
        const env=4*f*(1-f);
        const meander=.44*Math.sin(5.4*f+phase0)+.19*Math.sin(21*f+phase1);
        const off=zz*u-xx*v-env*bend-meander;
        const q=off/(.175+size*env*(1+.186*Math.sin(9*f+phase0)));
        if(Math.abs(q)>4.5)continue;
        const core=Math.exp(-q*q),bank=Math.exp(-.382*(q+1.78)**2)*.479;
        const h=env*(.87+.22*Math.cos(14*f+phase1))*(.83+.32*rand());
        const k=x+w*z;
        marks[k]+=damage*h*core;
        dip[k]+=depth*h*(core-bank);
      }
    }
  }
  for(const [x,z,tx,tz,n,b] of [
    [-133,-185,-162,-124,5,3],[97,-182,152,-78,4,-3.3],[134,-183,105,-115,3,-2.2],
    [-201,114,-133,164,4,2.12],[202,112,144,145,5,4.6],[-199,-122,-139,-43,4,3.1],
    [201,-128,145,-53,5,-4.2],[197,47,141,132,4,2.4],[-194,55,-142,124,3,1.7],
    [-63,184,-119,127,3,2.1],[175,157,109,124,2,-2.1]
  ]){
    for(let i=0;i<n;i++){
      const a=1/(i+1);
      const dx=(i?rand()-.5:0)*32,dz=(i?rand()-.5:0)*26;
      line(x+dx,z+dz,x+dx+(tx-x)*(.51+.58*rand()),z+dz+(tz-z)*(.57+.58*rand()),
        b*(.6+.54*rand()),.51+1.26*a,.44+.76*a,-.087-.15*a);
    }
  }
  for(let i=0;i<131;i++){
    const x=(rand()+rand()-1)*159,z=(rand()+rand()-1)*159-16;
    const d=4.7+29*rand()**3,a=6.28*rand();
    line(x,z,x+d*Math.cos(a),z+d*Math.sin(a),.37*(rand()-.5),
      .09+rand()*.26,.063+rand()*.21,.055+rand()**3*.31);
  }
  return field(w,(x,y,v)=>{
    const k=x+w*y;
    v[0]=.5+marks[k];
    v[1]=-dip[k];
    v[2]=.49+.424*dip[k];
  },1.52);
}

// 19 mm of short velvet pile. Lay small fibres about a slowly turning nap.
// Clustered streaks matter in raking light. At distance the averaged response
// replaces individual silhouettes.
export function napTile(){
  const w=512,rand=rnd(781123),n=noise(rand,256);
  const plush=new Float32Array(w*w);
  for(let j=0;j<43527;j++){
    const x=rand()*w,y=rand()*w;
    const bias=n(x/32,y/32,16);
    const a=1.452+.866*bias+(rand()+rand()-1)*1.24;
    const along=Math.sin(a),across=Math.cos(a);
    const length=2.76+7.63*rand(),mag=.23+.71*rand();
    for(let i=0;i<=length;i++){
      const u=x+across*i,v=y+along*i;
      const X=Math.floor(u),Y=Math.floor(v);
      const k=mag*(.25+.74*Math.sin(Math.PI*(i/length)));
      for(let p=X;p<=X+1;p++)for(let q=Y;q<=Y+1;q++){
        const h=k*(1-Math.abs(u-p))*(1-Math.abs(v-q));
        const idx=(p&511)+w*(q&511);
        plush[idx]=Math.max(h,plush[idx]);
      }
    }
  }
  return field(w,(x,y,c)=>{
    const q=plush[x+w*y],speck=rand()+rand()-1;
    const ridge=n(x/2,y/4,256,128),comb=n(x/8,y/16,64,32),tilt=n(x/32,y/32,16);
    const tuft=.19*ridge+.25*comb+.136*tilt+.276*speck;
    c[0]=.317+.736*q+tuft;
    c[1]=.671*q+.23*speck+.317*ridge+.344*comb;
    c[2]=.493+.284*tilt+.369*comb+.47*ridge+.191*speck;
  },1.18);
}

// A brushed bundle. The x coordinate wraps once around a ply. The y
// coordinate follows the strand, so lint and occasional deeper slubs
// remain attached as the knit bends and changes direction.
export function woolTile(){
  const size=256,rand=rnd(351821),q=noise(rand,256);
  return field(size,(x,y,v)=>{
    const migration=6*q(x/64,y/32,4,8)+3*q(x/32,y/16,8,16);
    const u=x+migration;
    const waves=q(u/16,y/32,16,8);
    const soft=q(u/4,y/16,64,16);
    const fine=q(u,y/8,256,32);
    const ends=q(x,y/2,256,128);
    const grit=rand()+rand()-1;
    v[0]=.5+.219*waves+.494*soft+.744*fine+.455*ends+grit*.175;
    v[1]=.28*waves+.42*soft+.58*fine+.274*ends+.23*grit;
    v[2]=.5+.782*waves+.347*soft+.114*grit;
  },1.461);
}

export function shoeMarks(){
  const size=1024,r=rnd(41613),n=noise(r,256);
  const cuts=new Float32Array(size*size);
  const wrap=x=>(x+size*2)%size;
  for(let k=0;k<182;k++){
    const angle=r()*6.2831853,turn=r()-.5,dx=Math.cos(angle),dy=Math.sin(angle);
    const length=3+143*r()**2.6,mark=.184+.56*r();
    let x=r()*size,y=r()*size;
    for(let j=0;j<1+6*r();j++){
      x+=dy*(r()*3.81-.611);y-=dx*(r()*3.81-.611);
      const start=r()*.334,end=.64+.473*r();
      for(let t=start;t<=end;t+=.561/length){
        const across=turn*t*(1-t)*length*.439;
        const u=x+t*dx*length+dy*across,v=y+t*dy*length-dx*across;
        const a=Math.floor(u),b=Math.floor(v);
        const pressure=mark*(.34+r()*.681)*Math.sin(Math.PI*(t-start)/(end-start));
        for(let i=0;i<2;i++)for(let h=0;h<2;h++)
          cuts[wrap(a+i)+size*wrap(b+h)]+=.611*pressure*(1.-Math.abs(u-a-i))*(1.-Math.abs(v-b-h));
      }
    }
  }
  return field(size,(x,y,v)=>{
    const cut=cuts[y*size+x],dust=n(x/4,y/4,256);
    v[0]=.5+cut+.038*dust;
    v[1]=.153*dust-cut;
    v[2]=.5+.726*n(x/128,y/128,8)+.473*n(x/32,y/32,32)+.113*dust;
  },1.7);
}

// Tangential and radial pairs of open vessels. Their visibility is
// modulated again by the early wood in the rotated cross-section.
export function xylemTile(){
  const w=512,r=rnd(583489),grid=noise(r,256),pits=new Float32Array(w*w);
  for(let i=0;i<2676;i++){
    const x0=w*r(),y0=w*r(),n=1+Math.floor(r()**2.47*5.98);
    const radius=.43+1.47*r()**1.74;
    const orient=r()-.5;
    for(let j=0;j<n;j++){
      const x=x0+.7*r()+radius*j*1.94;
      const y=y0+.73*r()+orient*j;
      const size=radius*(1.16-.091*j);
      for(let k=Math.floor(y)-4;k<=y+4;k++)for(let q=Math.floor(x)-5;q<=x+5;q++){
        const a=(q-x)/size,b=(k-y)/size;
        const d=.697*a*a+b*b-.161*a*b;
        const f=Math.exp(-d);
        pits[(q&511)+(k&511)*w]+=1.86*f*f-.51*f;
      }
    }
  }
  return field(w,(x,y,v)=>{
    const shred=grid(x/2,y/2,256),fibre=grid(x/32,y/4,16,128),rough=r()+r()-1;
    const chip=grid(x/4,y/4,128);
    const slice=grid(x/2,y/32,256,16);
    const pit=pits[x+y*w];
    v[0]=.5+.21*shred+.157*chip+.192*rough+.228*fibre+.119*slice;
    v[1]=.111*chip+.087*shred+.098*slice-.716*pit+.036*rough;
    v[2]=.88-.81*pit+.058*rough;
  },1.62);
}

// A thin lip of plaster gathers at the edge of the float. Draw only
// broken portions of its trajectory and let later sweeps flatten earlier
// ones. This is a height signal, independent of the light direction.
export function floatTile(){
  const w=512,n=rnd(103151),waves=noise(n,256),h=new Float32Array(w*w);
  const {sin,cos,abs,max,floor,exp,PI}=Math;
  for(let i=0;i<126;i++){
    const x0=w*n(),y0=w*n(),scale=31+80*n();
    const a=PI*2*n(),dx=cos(a),dy=sin(a);
    const steep=(n()-.5)*34,depth=.41+.62*n();
    const erosion=n();
    for(let x=-scale;x<scale;x+=.76){
      const t=x/scale;
      const drift=t*t*steep+.44*sin(.199*x)+.23*n();
      const ridge=(.72+.273*n())*depth*(1.-t*t)*(.61+.29*cos(x*.127+a*9.45));
      for(let y=-10;y<=4;y++){
        const u=floor(x0+x*dx-(drift+y)*dy),v=floor(y0+x*dy+(drift+y)*dx);
        const k=(u&511)+w*(v&511);
        h[k]=h[k]*(1-erosion*.49)+ridge*(.612*exp(-.642*y*y)-.072*exp(-((y+3)**2)*.121));
      }
    }
  }
  return field(w,(x,y,v)=>{
    const z=h[x+w*y],panel=waves(x/64,y/64,8),coarse=waves(x/16,y/16,32);
    const a=waves(x/4,y/4,128),b=waves(x/2,y/2,256);
    const stony=.263*a+.147*b+.162*coarse+.111*panel;
    const tint=.347*panel+.313*coarse+.137*a+.117*b;
    v[0]=.5+stony+.341*z;
    v[1]=.17*panel+.586*stony+z*.46;
    v[2]=.5+tint;
  },1.47);
}

// Areoles between the minor veins. The nearest two cell distances provide
// a thin continuous line at the shared wall. Larger veins use the axes
// of the actual leaf, never a repeating texture.
export function areoles(){
  const rand=rnd(83391),n=noise(rand,256),w=512,K=32;
  const sites=Array.from({length:K*K},()=>[.18+rand()*.64,.18+rand()*.64,rand()]);
  return field(w,(x,y,v)=>{
    const u=x/16+.142*n(x/8,y/8,64),t=y/16+.106*n(y/8,x/8,64);
    const ix=Math.floor(u),iy=Math.floor(t);
    let small=12,next=12,h=.5;
    for(let j=iy-1;j<=iy+1;j++)for(let i=ix-1;i<=ix+1;i++){
      const q=sites[(i&31)+(j&31)*K];
      const d=(i+q[0]-u)**2+(j+q[1]-t)**2;
      if(d<small){next=small;small=d;h=q[2]}
      else if(d<next)next=d;
    }
    const dist=Math.sqrt(next)-Math.sqrt(small);
    const wall=1.-smooth(dist/.193);
    const bump=n(x/4,y/4,128),cells=n(x/2,y/2);
    v[0]=.113+wall*.793+.101*(rand()-.5);
    v[1]=.176*wall+.116*bump+.04*cells+.017*rand();
    v[2]=.5+.19*(h-.5)+.091*cells+.34*bump+.251*n(x/32,y/16,16,32)+.323*n(x/64,y/64,8);
  });
}
