// A flat-woven wool carpet. One drawing controls the dyed knots, a small
// repeating normal/roughness pair resolves the yarn when the camera gets low.
import * as T from '../vendor/three.module.js';

const {PI,sin,cos,abs,min,max,floor}=Math;
const tau=2*PI, W=2048, H=1768, width=2.5, depth=2.16;
function rng(seed) {
  return ()=> (seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296;
}

function pattern(c) {
  const ink='#352621',blue='#1f3c42',pine='#315653',teal='#63847a',
        garnet='#712e25',red='#9d4230',madder='#bd5c3b',rose='#ce8359',
        flax='#d9bd86',gold='#bf8f46',ivory='#e0c998';
  c.translate(W/2,H/2);
  c.lineJoin='miter'; c.miterLimit=3;
  function stamp(x,y,a,k,draw){
    c.save();c.translate(x,y);c.rotate(a);c.scale(k,k);
    draw();c.restore();
  }
  function quadrants(draw){
    for(const i of [-1,1])for(const j of [-1,1]){
      c.save();c.scale(i,j);draw();c.restore();
    }
  }
  function path(xy,fill,stroke,size=3){
    c.beginPath();c.moveTo(xy[0],xy[1]);
    for(let i=2;i<xy.length;i+=2)c.lineTo(xy[i],xy[i+1]);
    if(fill){c.closePath();c.fillStyle=fill;c.fill();}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=size;c.stroke();}
  }
  function lozenge(x,y,a,b,fill,border){
    path([x-a,y,x,y-b,x+a,y,x,y+b],fill,border);
  }
  function blossom(x,y,r,p,q,eye=blue) {
    stamp(x,y,0,r/40,()=>{
      const outline=[];
      for(let i=0;i<8;i++) {
        for(const [dt,d] of [[-.5,24],[-.31,34],[0,40],[.31,34]]) {
          const a=(i+dt)*PI/4;outline.push(cos(a)*d,sin(a)*d);
        }
      }
      path(outline,p,ink,2.9);
      for(let i=0;i<8;i++)stamp(0,0,i*PI/4,1,()=>{
        lozenge(24,0,10,5,q);
      });
      lozenge(0,0,16,16,eye,ink);lozenge(0,0,6,6,p);
    });
  }
  function bud(x,y,a,k,p,q) {
    stamp(x,y,a,k,()=>{
      path([-7,13,-23,-3,-23,-19,-10,-11,0,-32,10,-11,23,-19,23,-3,7,13],p,ink);
      path([-6,8,-16,-6,-4,-1,0,-14,4,-1,16,-6,6,8],q);
      path([-27,0,-15,17,0,22,15,17,27,0,13,9,0,14,-13,9],teal,ink,2);
    });
  }
  function frame(m,color){
    c.fillStyle=color;c.fillRect(-W/2+m,-H/2+m,W-2*m,H-2*m);
  }
  // Stepped outer guard, flower chain, narrow counter-change guard.
  for(const [m,col] of [[0,ink],[5,garnet],[15,red],[23,ink],[28,flax],[60,ink],
      [65,red],[72,gold],[77,blue],[187,ink],[192,gold],[199,red],[204,garnet],
      [234,ink],[238,ivory],[243,pine],[252,ink],[257,red]])frame(m,col);
  for(let side=0;side<4;side++) {
    const A=(side%2?H:W)/2, B=(side%2?W:H)/2;
    stamp(0,0,side*PI/2,1,()=>{
      for(const [d,size,p,q] of [[43,31,garnet,pine],[219,38,ivory,gold]]) {
        const n=Math.round((A-d)/size),w=(A-d)/n;
        for(let i=-n;i<n;i++){
          const x=w*(i+.5),y=d-B;
          lozenge(x,y,w/2,13,i%2?p:q);
          lozenge(x,y,5,6,i%2?gold:ink);
        }
      }
      const b=130-B, length=A-130, count=side%2?12:14, step=2*length/count;
      for(let i=0;i<count;i++){
        const x=-length+i*step, k=i%2?-1:1;
        path([x,b,x+step*.5,b+k*23,x+step,b],null,gold,6);
        stamp(x+step*.5,b,-k*PI/2,.91,()=>{
          path([-1,31,-16,13,-19,-8,-7,-21,-8,1,4,-13,10,-30,17,-17,12,11],
            i%2?madder:teal,ink,2.5);
          lozenge(1,0,4,13,flax);
        });
        for(const f of [-1,1])lozenge(x+step*.5,b+f*41,10,6,rose);
        blossom(x,b,46,i%2?madder:flax,i%2?gold:garnet,i%2?ivory:teal);
      }
    });
  }
  // Small offsets between the vertical and horizontal repeats leave room
  // for diagonal corner palmettes.
  quadrants(()=>{
    path([767,627,767,319,726,319,726,355,676,355,676,389,
      638,389,638,437,593,437,593,482,549,482,549,514,515,514,515,561,455,561,455,627],
      flax,ink,5);
    path([767,627,767,373,754,373,754,413,709,413,709,451,671,451,671,492,631,492,631,529,
      590,529,590,568,550,568,550,610,496,610,496,627],blue,garnet,7);
    path([753,429,711,506,664,544,573,601],null,gold,5);
    blossom(695,552,58,madder,ivory,teal);
    bud(615,586,-1.99,.94,teal,ivory); bud(732,468,.39,.94,teal,ivory);
    for(let i=1;i<7;i++)lozenge(494+i*39,565-i*37,10,10,garnet);
  });
  // Open field of paired branches and alternating small flowers.
  quadrants(()=>{
    for(const [x,y,h,t] of [[560,0,145,true],[320,304,158,false],[150,494,111,true],[619,224,134,false]]) {
      path([x,y,x+32,y+h*.22,x-16,y+h*.62,x+15,y+h],null,ink,8);
      path([x,y,x+32,y+h*.22,x-16,y+h*.62,x+15,y+h],null,pine,4);
      path([x+32,y+h*.22,x+75,y+h*.23,x+101,y+h*.57],null,ink,6);
      path([x-16,y+h*.62,x-61,y+h*.6,x-84,y+h*.32],null,ink,6);
      bud(x-90,y+h*.26,-.55,1.01,t?gold:teal,t?red:flax);
      bud(x+108,y+h*.64,2.44,1,t?teal:gold,t?flax:red);
      blossom(x+15,y+h,31,ivory,garnet,blue);
      if(y!==0)blossom(x,y,25,t?pine:gold,t?flax:garnet);
      lozenge(x+53,y+h*.65,9,9,rose,ink);
    }
    for(const [x,y] of [[482,212],[715,132],[407,473],[66,419],[281,577],[507,385],[687,37],[713,301],[393,159],[55,559]]) {
      lozenge(x,y,19,27,blue,ink);lozenge(x,y,12,18,gold);lozenge(x,y,5,10,garnet);
    }
  });
  // End cartouches and the pendants on the short axis.
  for(const s of [-1,1]){
    stamp(620*s,0,s*PI/2,1,()=>{
      path([-53,104,-83,67,-53,30,-71,6,-35,-26,-35,-50,0,-90,35,-50,35,-26,71,6,
        53,30,83,67,53,104],blue,ink,6);
      blossom(0,20,54,flax,garnet,pine);bud(0,-47,0,.9,madder,gold);
      for(const d of [-1,1])lozenge(53*d,63,13,20,rose);
    });
    stamp(0,s*499,s>0?PI:0,1,()=>{
      lozenge(0,0,55,79,ivory,ink);lozenge(0,0,44,63,pine,ink);
      blossom(0,0,31,madder,gold,blue);bud(0,-92,0,.97,gold,pine);
    });
  }
  c.save();c.scale(1.265,1);
  function medallion(R,color,border){
    const verts=[];
    for(let i=0;i<8;i++) {
      const a=i*PI/4;
      for(const [x,y] of [[.671,-.278],[.716,-.22],[.809,-.22],[.809,-.143],
        [.896,-.143],[.896,-.083],[1,0],[.896,.083],[.896,.143],[.809,.143],[.809,.22],[.716,.22]]) {
        verts.push(R*(x*cos(a)-y*sin(a)),R*(y*cos(a)+x*sin(a)));
      }
    }
    path(verts,color,border,5);
  }
  medallion(440,flax,ink);medallion(412,garnet,ink);medallion(392,blue,ink);
  for(let i=0;i<8;i++)stamp(0,0,i*PI/4,1,()=>{
    path([202,-73,246,-38,293,0,246,38,202,73],null,gold,5);
    blossom(290,0,48,i%2?rose:flax,i%2?ink:red,teal);
    lozenge(349,0,25,13,gold,garnet);lozenge(349,0,11,6,red);
    for(const q of [-1,1]){
      bud(238,q*69,PI/2+q*.39,.86,teal,flax);
      lozenge(288,q*68,17,8,rose);
      lozenge(260,q*18,9,7,ivory);
    }
  });
  medallion(246,gold,ink);medallion(226,madder,ink);medallion(198,flax,garnet);
  for(let i=0;i<8;i++)stamp(0,0,i*PI/4,1,()=>{
    bud(130,0,PI/2,1.26,i%2?red:pine,i%2?flax:rose);
    lozenge(175,0,10,8,garnet);lozenge(99,42,10,10,pine,ink);
  });
  medallion(105,pine,ink);medallion(82,garnet,gold);
  blossom(0,0,43,ivory,madder,teal);
  c.restore();
}

function wool(){
  if(typeof document==='undefined')return new T.Texture();
  const c=document.createElement('canvas');
  c.width=W;c.height=H;
  const ctx=c.getContext('2d',{willReadFrequently:true});
  pattern(ctx);
  const source=ctx.getImageData(0,0,W,H),out=ctx.createImageData(W,H);
  const src=source.data,dst=out.data,random=rng(531);
  // Knot quantisation and uneven dye across batches of weft (abrash).
  const bands=new Float32Array(W),wear=new Float32Array(W);
  for(let i=0;i<W;i++){
    bands[i]=sin(i*.015)*1.57+.86*sin(i*.043)+.58*cos(i*.14);
    wear[i]=.57*sin(i*.0047)+.26*sin(i*.013)+.13*sin(i*.057)+.06*sin(i*.112);
  }
  for(let j=0;j<H;j++){
    const batch=(random()-.5)*.089+wear[j]*.046;
    const xShift=roundEven(j)*.3+bands[j];
    const threadY=(j%3===1?.977:1.016);
    for(let i=0;i<W;i++){
      const v=min(H-1,max(0,3*floor((j+bands[i])*.3333333)+1));
      const u=min(W-1,max(0,3*floor((i+xShift)*.3333333)+1));
      const sourceIndex=(v*W+u)*4;
      const index=(j*W+i)*4;
      const light=threadY+batch+(random()-.5)*.205-(i%3===0?.091:0);
      const fading=min(.31,max(0,(wear[(i+j)&2047]+wear[(i+W-j)&2047]+.36)*.14));
      for(let k=0;k<3;k++){
        const value=src[sourceIndex+k];
        dst[index+k]=(value+(171-k*18-value)*fading)*light;
      }
      dst[index+3]=255;
    }
  }
  ctx.putImageData(out,0,0);
  const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}
function roundEven(j){return Math.floor(j/3)%2;}

function yarn() {
  const n=128,random=rng(794);
  const bump=new Float32Array(n*n), rough=new Uint8Array(n*n*4), normal=new Uint8Array(n*n*4);
  const index=(x,y)=>((x+n)%n)+n*((y+n)%n);
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const u=x*tau/16,v=y*tau/16;
    const warp=cos(u*2+.62*sin(v)),weft=cos(v*2+.47*cos(u));
    const z=mix(warp,weft,.5+.43*cos(u+v))+.14*sin(u*4+v*3);
    const i=index(x,y);
    bump[i]=z+(random()-.5)*.67;
    rough[4*i+1]=min(255,222-z*16+51*(random()-.5));
    rough[4*i+3]=255;
  }
  for(let y=0;y<n;y++)for(let x=0;x<n;x++){
    const i=index(x,y)*4;
    const dx=bump[index(x-1,y)]-bump[index(x+1,y)];
    const dy=bump[index(x,y-1)]-bump[index(x,y+1)];
    const a=127/Math.hypot(dx,dy,1.45);
    normal[i]=128+a*dx;normal[i+1]=128+a*dy;
    normal[i+2]=128+a*1.45;normal[i+3]=255;
  }
  function tile(pixels){
    const t=new T.DataTexture(pixels,n,n);
    t.wrapS=t.wrapT=T.RepeatWrapping;
    t.minFilter=T.LinearMipMapLinearFilter;t.magFilter=T.LinearFilter;
    t.generateMipmaps=true;t.needsUpdate=true;t.anisotropy=4;
    t.repeat.set(44,38);
    return t;
  }
  return {normalMap:tile(normal),normalScale:new T.Vector2(.59,.59),roughnessMap:tile(rough)};
}
const mix=(a,b,t)=>a+(b-a)*t;

function geometry(position,uv,idx,color){
  const g=new T.BufferGeometry();
  g.setAttribute('position',new T.Float32BufferAttribute(position,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  if(color)g.setAttribute('color',new T.Float32BufferAttribute(color,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

export function rug({panel,add,mat}) {
  const x0=.04,z0=.22;
  const m=mat('cloth',0xffffff,{map:wool(),...yarn(),roughness:.98});
  const top=panel(m,x0,0,z0,width,depth,-PI/2,0,0,.035);
  top.name='Woven medallion';
  const g=top.geometry,p=g.attributes.position;
  const nx=g.parameters.widthSegments,ny=g.parameters.heightSegments;
  const halfX=width/2,halfZ=depth/2;
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=-p.getY(i);
    const d=halfX-abs(x),e=halfZ-abs(z);
    const corner=max(0,1-(d+e)/.064);
    const wear=corner*corner*(.015+.0035*cos(17*x+z*41));
    const u=x*(1-wear/halfX)+.0017*sin(z*15)+.0009*sin(z*57);
    const v=z*(1-wear/halfZ)+.0016*cos(x*13)+.0008*cos(x*39);
    const lift=.00473+.00018*sin(u*23+v*38)+.00023*cos(u*10-v*24)+.0011*corner;
    p.setXYZ(i,u,-v,lift);
  }
  g.computeVertexNormals();
  // Turn the four selvedges towards the boards with a continuous half roll.
  const order=[];
  for(let i=0;i<nx;i++)order.push(i);
  for(let i=0;i<ny;i++)order.push((i+1)*(nx+1)-1);
  for(let i=nx;i>0;i--)order.push(ny*(nx+1)+i);
  for(let i=ny;i>0;i--)order.push(i*(nx+1));
  const P=[],U=[],I=[];
  for(let i=0;i<=order.length;i++){
    const a=order[i%order.length];
    const x=p.getX(a),z=-p.getY(a),h=p.getZ(a);
    const dx=abs(x)>halfX-.022?Math.sign(x):0;
    const dz=abs(z)>halfZ-.022?Math.sign(z):0;
    for(let j=0;j<4;j++){
      const roll=[0,.0016,.0021,.0015][j];
      P.push(x+dx*roll,h*[1,.88,.48,.018][j],z+dz*roll);
      U.push(g.attributes.uv.getX(a)-j*dx*.001,g.attributes.uv.getY(a)+j*dz*.001);
      if(i&&j) {
        const d=i*4+j;
        I.push(d-5,d-1,d-4,d-1,d,d-4);
      }
    }
  }
  add(m,geometry(P,U,I),x0,0,z0);
  // Pairs of loosely split warp ends. Vary length and lay independently.
  const pos=[],uv=[],ix=[],rgb=[],random=rng(9164);
  const flax=mat('cloth',0xc9b186,{vertexColors:true,roughness:.92});
  for(const sign of [-1,1])for(let i=0;i<334;i++){
    const x=(i/333-.5)*(width-.041);
    const z=sign*(halfZ-.0026)+.0016*cos(x*13)+.0008*cos(x*39);
    const length=.027+random()*.012+.0038*sin(17*x);
    const drift=.005*sin(x*21+sign)+.0037*(random()-.5);
    for(const fork of [-1,1]){
      const start=pos.length/3;
      const strand=length*(.74+random()*.28);
      const bend=drift+fork*(.0002+random()*.0031);
      const tint=.66+.39*random();
      for(let j=0;j<4;j++)for(let a=0;a<3;a++){
        const t=j/3,k=a-1;
        const sx=x+bend*t*t+fork*.00144;
        const sz=z+sign*strand*t;
        const r=[.00172,.00218,.00169,.00087][j];
        const y=[.00258,.00102,.00019,.0001][j]+(1-abs(k))*r;
        pos.push(sx+k*r,y,sz);
        uv.push(sx+halfX,sz+halfZ);
        rgb.push(tint,tint,tint);
        if(a&&j){
          const d=start+3*j+a;
          if(sign>0)ix.push(d-4,d-1,d-3,d-3,d-1,d);
          else ix.push(d-4,d-3,d-1,d-3,d,d-1);
        }
      }
    }
  }
  add(flax,geometry(pos,uv,ix,rgb),x0,0,z0);
}
