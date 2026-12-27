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
