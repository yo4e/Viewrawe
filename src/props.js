// Desk objects use millimetres in the drawings, metres in the resulting meshes.
// All patterns, lettering, landscapes and fibres are drawn locally at load time.
import * as T from '../vendor/three.module.js';
import {RoundedBoxGeometry} from '../vendor/RoundedBoxGeometry.js';

const {sin,cos,PI,pow,abs,exp} = Math, tau = PI*2, mm = .001;
function stream(seed) {
  return () => (seed = (Math.imul(1664525,seed) + 1013904223) >>> 0)/4294967296;
}
function canvas(w,h,draw) {
  if (typeof document === 'undefined') return new T.Texture();
  const c=document.createElement('canvas');
  c.width=w; c.height=h;
  draw(c.getContext('2d',{willReadFrequently:true}),w,h);
  const map=new T.CanvasTexture(c);
  map.colorSpace=T.SRGBColorSpace;
  map.anisotropy=8;
  return map;
}
function grain(c,w,h,r,amount) {
  const pic=c.getImageData(0,0,w,h);
  const a=pic.data;
  for(let i=0;i<a.length;i+=4) {
    const f=(r()-.5)*amount;
    a[i]+=f; a[i+1]+=f; a[i+2]+=f;
  }
  c.putImageData(pic,0,0);
}
function place(parent,obj,x=0,y=0,z=0) {
  obj.position.set(x*mm,y*mm,z*mm);
  parent.add(obj);
  return obj;
}
function at(parent,x,y,z,yaw=0,name='') {
  const g=place(parent,new T.Group(),x,y,z);
  g.rotation.y=yaw; g.name=name;
  return g;
}
function mesh(parent,geometry,material,x,y,z) {
  return place(parent,new T.Mesh(geometry,material),x,y,z);
}
function box(g,m,x,y,z,w,h,d,r=0) {
  return mesh(g,r ? new RoundedBoxGeometry(w*mm,h*mm,d*mm,2,r*mm) :
    new T.BoxGeometry(w*mm,h*mm,d*mm),m,x,y,z);
}
function cyl(g,m,x,y,z,r,h,n=32) {
  return mesh(g,new T.CylinderGeometry(r*mm,r*mm,h*mm,n),m,x,y,z);
}
function tube(g,m,r,points,n=28,s=8,closed=false) {
  const curve=new T.CatmullRomCurve3(points.map(([x,y,z])=>new T.Vector3(x*mm,y*mm,z*mm)),closed);
  return mesh(g,new T.TubeGeometry(curve,n,r*mm,s,closed),m);
}
function grid(n,k,point,reverse=false,wrap=false) {
  const p=[],tex=[],idx=[];
  for(let j=0;j<=k;j++) for(let i=0;i<=n;i++) {
    const [x,y,z,u=i/n,v=j/k]=point(i/n,j/k,i,j);
    p.push(x*mm,y*mm,z*mm); tex.push(u,v);
    if(!i||!j)continue;
    const d=j*(n+1)+i, a=d-n-2, b=a+1, c=d-1;
    if(reverse)idx.push(a,b,c,b,d,c); else idx.push(a,c,b,b,c,d);
  }
  const geo=new T.BufferGeometry();
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3));
  geo.setAttribute('uv',new T.Float32BufferAttribute(tex,2));
  geo.setIndex(idx); geo.computeVertexNormals();
  if(wrap) {
    const N=geo.attributes.normal;
    for(let j=0;j<=k;j++) {
      const a=j*(n+1), b=a+n;
      const v=new T.Vector3().fromBufferAttribute(N,a).add(new T.Vector3().fromBufferAttribute(N,b)).normalize();
      N.setXYZ(a,v.x,v.y,v.z); N.setXYZ(b,v.x,v.y,v.z);
    }
  }
  return geo;
}
// Rolled edge with individually controllable chamfers and a planar top UV.
function slab(g,m,x,y,z,w,h,d,r,bevel=.5,uv=(u,v)=>[u,v],segments=5) {
  const q=Math.min(bevel,h*.4,r*.95);
  const sect=[[0,q],[q*.3,q*.3],[q,0],[h-q,0],[h-.28*q,.28*q],[h,q],[h,q+.05]];
  const n=(segments+1)*4;
  function point(u,v,i,j) {
    const [yy,p]=sect[j];
    const side=Math.floor((i%n)/(segments+1));
    const a=(side+(i%(segments+1))/segments)*PI/2;
    const xx=(w*.5-r)*(side===0||side===3?1:-1)+(r-p)*cos(a);
    const zz=(d*.5-r)*(side<2?1:-1)+(r-p)*sin(a);
    return [xx,yy,zz,...uv(.5+xx/w,.5-zz/d)];
  }
  const geo=grid(n,sect.length-1,point,false,true);
  const idx=Array.from(geo.index.array);
  const last=(n+1)*(sect.length-1);
  for(let i=1;i<n-1;i++) idx.push(0,i,i+1,last,last+i+1,last+i);
  geo.setIndex(idx);
  return mesh(g,geo,m,x,y,z);
}
function lettering(c,text,x,y,size,color,font='sans-serif') {
  c.font=size+'px '+font; c.fillStyle=color;
  c.textAlign='center'; c.textBaseline='middle';
  c.fillText(text,x,y);
}

// Backlit mountain lake. The banks are independent fractal height profiles.
function lake() {
  return canvas(1440,900,(c,w,h)=>{
    const r=stream(2527);
    const sky=c.createLinearGradient(0,0,0,665);
    [[0,'#2b445a'],[.36,'#7894a5'],[.66,'#efb28f'],[.84,'#fee5ae'],[1,'#fa9c5d']]
      .forEach(([p,col])=>sky.addColorStop(p,col));
    c.fillStyle=sky; c.fillRect(0,0,w,h);
    const glow=c.createRadialGradient(936,361,16,936,361,388);
    glow.addColorStop(0,'#fffcc8'); glow.addColorStop(.22,'#ffd48396'); glow.addColorStop(1,'#f6b06d00');
    c.fillStyle=glow;c.fillRect(0,0,w,h);
    c.fillStyle='#fffce0';c.beginPath();c.arc(936,361,28,0,tau);c.fill();
    function ridge(base,amplitude,offset,rough,color,trees) {
      const heights=new Float32Array(2049);
      function split(a,b,h) {
        if(b-a<2)return;
        const m=(a+b)>>1;
        heights[m]=.5*(heights[a]+heights[b])+(r()-.5)*h;
        split(a,m,h*.63);split(m,b,h*.63);
      }
      split(0,2048,rough);
      c.fillStyle=color;
      for(let i=0;i<w;i++) {
        const y=base+sin((i+offset)*.005)*amplitude+heights[i];
        c.fillRect(i,y,1.1,700-y);
        if(trees&&r()<.26) {
          const t=trees*(.16+r());
          c.beginPath(); c.moveTo(i,y-t); c.lineTo(i+t*.19,y+3); c.lineTo(i-t*.18,y+3); c.fill();
        }
      }
    }
    ridge(509,40,-45,153,'#bc8980');
    ridge(541,62,507,137,'#866f75');
    ridge(595,38,551,112,'#4f5865',8);
    ridge(638,25,593,45,'#263e4d',15);
    c.save(); c.translate(0,1308);c.scale(1,-1);
    c.drawImage(c.canvas,0,400,w,254,0,400,w,254);c.restore();
    c.fillStyle='#2037496b';c.fillRect(0,654,w,h);
    for(let i=0;i<6400;i++) {
      const x=r()*w,y=r()*246;
      c.fillStyle=abs(x-940)<(y*.4+48)*r()?'#ffe5ae4a':r()<.5?'#ecd6b814':'#1433492b';
      c.fillRect(x,654+y,r()*35,1+r()*1.6);
    }
    c.fillStyle='#0c2029';c.beginPath();c.moveTo(0,742);c.lineTo(429,h);c.lineTo(0,h);c.fill();
    c.beginPath();c.moveTo(w,742);c.lineTo(w-429,h);c.lineTo(w,h);c.fill();
    for(let i=0;i<820;i++) {
      const x=r()*w, edge=1-Math.min(x,w-x)/406;
      if(edge<0)continue;
      const y=920-178*edge,h=(80+r()*240)*edge;
      c.fillStyle='#0c2029';
      c.fillRect(x,y-h,2,h+192);
      for(let j=1;j<31;j++) {
        const top=y-h+h*j/31;
        c.beginPath(); c.moveTo(x,top-h*.1);
        c.lineTo(x+h*j*.006*r(),top);c.lineTo(x-h*j*.006*r(),top); c.fill();
      }
    }
    grain(c,w,h,r,7);
    lettering(c,'16:38',720,202,109,'#fff5df','"Helvetica Neue",sans-serif');
  });
}

function laptop(root,mat) {
  const g=at(root,-436,0,-1317,.073,'Lakeshore');
  const alloy=mat('metal',0xaaa69e,{roughness:.32,metalness:.72});
  const graphite=mat('plain',0x171719,{roughness:.47});
  const dark=mat('plain',0x07080a,{roughness:.35});
  const edge=mat('metal',0xc6c1b5,{roughness:.21,metalness:.86});
  for(const x of [-133,133]) for(const z of [-89,89])cyl(g,graphite,x,.9,z,7,1.8);
  slab(g,alloy,0,1.8,0,319,8.6,220,12,3.3);
  slab(g,graphite,0,9.9,0,319,.85,220,12,.22);
  slab(g,alloy,0,10.5,0,320,1.7,221,12,.68);
  slab(g,dark,0,12.1,-33,280,.6,110,5,.2);
  slab(g,graphite,0,12.1,65,132,.7,76,5,.24);
  slab(g,edge,0,12.64,65,130.9,.26,75,4.5,.1);
  slab(g,mat('metal',0xaca9a4,{metalness:.32,roughness:.48}),0,12.83,65,130,.41,74,4.2,.1);
  box(g,dark,0,10,-103,261,8.5,13,3);
  for(const x of [-139,139])cyl(g,alloy,x,12,-102,5.5,20).rotation.z=PI/2;
  for(const x of [-159.3,159.3]) {
    for(const z of [-73,-53]) {
      const slot=at(g,x,7,z);
      slot.rotation.z=x<0?PI/2:-PI/2;
      slab(slot,dark,0,0,0,3.5,.66,10,1.72,.16);
      box(slot,graphite,0,.65,0,.8,.25,7);
    }
  }
  const grille=mat('plain',0xffffff,{map:canvas(80,640,(c,w,h)=>{
    c.fillStyle='#aaa69e';c.fillRect(0,0,w,h);
    c.fillStyle='#231f1c';
    for(let j=0;j<86;j++)for(let i=0;i<9;i++) {
      c.beginPath(); c.arc(6+i*8+(j%2)*4,5+j*7.4,1.82,0,tau); c.fill();
    }
  }),roughness:.4,metalness:.4});
  for(const x of [-148.7,148.7]) slab(g,grille,x,12.16,-33,11.2,.14,102,1,.05);

  // Key engraving uses a single atlas, sampled by independent bevelled caps.
  const rows=[
    'esc F1 F2 F3 F4 F5 F6 F7 F8 F9 F10 F11 F12 ◉'.split(' '),
    ['`',...'1234567890-=','delete'],
    ['tab',...'QWERTYUIOP[]\\'],
    ['caps',..."ASDFGHJKL;'",'return'],
    ['shift',...'ZXCVBNM,./','shift'],
    ['fn','ctrl','alt','⌘','','⌘','alt','‹','⌃','›']
  ];
  const atlas=canvas(1536,576,(c,w,h)=>{
    c.fillStyle='#222224';c.fillRect(0,0,w,h);
    rows.forEach((row,j)=>row.forEach((s,i)=>{
      lettering(c,s,48+i*96,50+j*96,s.length>1?13:22,'#eeeadd');
    }));
  });
  const caps=mat('plain',0xffffff,{map:atlas,roughness:.49});
  const spans=[[1.25,...Array(12).fill(1),1.25],[...Array(13).fill(1),1.65],
    [1.6,...Array(13).fill(1)],[1.8,...Array(11).fill(1),1.8],
    [2.3,...Array(10).fill(1),2.3],[1,1,1,1.3,5.8,1.3,1,.75,.75,.75]];
  rows.forEach((row,j)=>{
    const unit=276/spans[j].reduce((a,b)=>a+b);
    let x=-138;
    row.forEach((s,i)=>{
      const width=spans[j][i]*unit;
      const uv=(u,v)=>[(i+u)/16,1-(j+1-v)/6];
      slab(g,caps,x+width/2,12.35,j?-79.5+18.1*j:-80.5,width-1.88,2.04,j?16:10,2,.67,uv,2);
      x+=width;
    });
  });

  const lid=at(g,0,12,-103);
  lid.rotation.x=-.251;
  const panel=at(lid,0,102,0);
  panel.rotation.x=PI/2;
  slab(panel,alloy,0,-4,0,320,5.2,204,12,1.94);
  slab(panel,graphite,0,1,0,318.9,.84,203,11.5,.34);
  slab(panel,dark,0,1.7,0,316.4,.6,201,10,.21);
  const view=lake();
  const screen=mat('plain',0x202020,{map:view,emissiveMap:view,emissive:0xffffff,emissiveIntensity:1.04,roughness:.24});
  slab(panel,screen,0,2.26,0,305,.51,190,4,.08);
  cyl(panel,graphite,0,2.37,-97.62,1.78,.21);
  cyl(panel,mat('metal',0x172133,{roughness:.08}),0,2.52,-97.62,1.03,.14);
}

function sheetMap() {
  return canvas(1024,1536,(c,w,h)=>{
    const r=stream(17583);
    c.fillStyle='#f5efdc'; c.fillRect(0,0,w,h);
    // Scattered pulp. The short angled strands are visible across the ruled lines.
    c.lineCap='round';
    for(let i=0;i<24000;i++) {
      const x=w*r(),y=h*r(),a=r()*tau;
      const dx=(2+12*r())*cos(a),dy=(2+10*r())*sin(a);
      c.strokeStyle=r()<.43?'rgba(111,75,38,'+(.036+r()*.193)+')':'rgba(255,255,255,.47)';
      c.lineWidth=.36+r()*1.08;
      c.beginPath(); c.moveTo(x,y);
      c.quadraticCurveTo(x+dx*.57+(r()-.5)*1.8,y+dy*.48,x+dx,y+dy);
      c.stroke();
    }
    c.fillStyle='#8196939a';
    for(let y=161;y<h-104;y+=53)c.fillRect(74,y,w-148,1.6);
    c.fillRect(74,98,w-148,2.1);
    c.fillStyle='#af774c9a';c.fillRect(74,105,w-148,1);
    c.fillStyle='#a09a87';
    for(let i=0;i<7;i++)c.fillRect(730+i*31,75,21,1.6);
    const fold=c.createLinearGradient(0,0,w,0);
    fold.addColorStop(0,'#59341a61');fold.addColorStop(.018,'#67341626');
    fold.addColorStop(.048,'#8d614610');fold.addColorStop(.12,'#8d614600');
    c.fillStyle=fold;c.fillRect(0,0,w,h);
    grain(c,w,h,r,11);
  });
}

function paperEdges() {
  return canvas(512,256,(c,w,h)=>{
    const r=stream(16427);
    c.fillStyle='#ecdcbc'; c.fillRect(0,0,w,h);
    for(let i=0;i<h;i+=4+r()*3) {
      c.strokeStyle='rgba(108,70,32,'+(.13+.43*r())+')'; c.lineWidth=.8+r()*.9;
      c.beginPath(); c.moveTo(0,i);c.bezierCurveTo(104,i+r(),216,i-r()*1.5,w,i);c.stroke();
    }
    grain(c,w,h,r,19);
  });
}
function notebook(root,mat,edges) {
  const g=at(root,-69,0,-1150,-.135,'Field journal');
  const cloth=mat('cloth',0x732e23,{roughness:.71});
  const lining=mat('paper',0xd1b88e);
  const leaf=mat('paper',0xfeeeda);
  const paper=mat('paper',0xffffff,{map:sheetMap(),roughness:.86});
  const bookmark=mat('cloth',0x962d1e);
  const folded=mat('cloth',0x62231b);
  // Spine tape, folded endpapers and independently curled top leaves.
  slab(g,folded,0,.16,0,289,2.21,212,7,1);
  slab(g,lining,0,2.25,0,285,.6,211,6,.22);
  for(const s of [-1,1]) {
    slab(g,cloth,s*76,.04,0,141,2.4,216,6.8,.91);
    slab(g,cloth,s*1.8,.12,0,6,2.13,215.5,2,.7);
    function page(u,v,layer=0) {
      // Lift the gutter and turn up one outside corner.
      const z0=(v-.5)*208;
      const R=5,corner=Math.max(0,abs(z0)-104+R);
      const X=.53+u*(140.5-layer*.41);
      const bend=pow(u,7)*pow(s<0?v:1-v,12);
      const x=X-pow(u,5)*(R-Math.sqrt(Math.max(0,R*R-corner*corner)))-(.81-.16*layer)*bend;
      const z=z0+layer*(v-.5)*.31+(.84-.09*layer)*s*bend;
      const y=10.95+9.3*(1-exp(-X/9))*exp(-X/35)-5.85*exp(-X/4)
             +sin(X/39+z/42)*.22+pow(u,4)*(.24+sin(z/21)*.35)+(5.68-1.25*layer)*bend
             -layer*(.15+u*.095);
      return [s*x,y,z,u,1-v];
    }
    for(let j=0;j<4;j++) {
      mesh(g,grid(48,40,(u,v)=>page(u,v,j),s<0),j===0?paper:leaf);
      // A physical paper edge catches glints at the curling corners.
      for(let e=0;e<3;e++) {
        mesh(g,grid(40,1,(u,v)=>{
          const [x,y,z]=page(e===0?1:(e===1?1-u:u),e===0?u:e===1?1:0,j);
          return [x,y-.142+v*.142,z];
        },s<0),leaf);
      }
      if(j===0)mesh(g,grid(22,24,(u,v)=>{
        const [x,y,z]=page(u,v,j);
        return [x,y-.142,z];
      },s>0),leaf);
    }
    for(let e=0;e<3;e++) {
      mesh(g,grid(56,4,(u,v)=>{
        const [x,y,z]=page(e===0?1:(e===1?1-u:u),e===0?u:e===1?1:0,3);
        return [x+s*(e===0?.93:.48)*(1-v),2.7+v*(y-2.8),
          z+(e===0?0:e===1?.6:-.6)*(1-v)];
      },s<0),edges);
    }
    mesh(g,grid(24,24,(u,v)=>page(u,v,4),s<0),leaf);
  }
  mesh(g,grid(4,32,(u,v)=>[
    -4-21*v*v+u*6.4, .65+6.4*(1-v)*(1-v)+sin(v*9)*.34+sin(u*PI)*.35,
    103+38*v+abs(u-.5)*v*v*4.1
  ]),bookmark);
  pencil(g,mat);
  const e=at(root,142,0,-1172,-.36,'Rubber');
  const rubber=mat('plain',0xece4d2,{roughness:.89});
  box(e,rubber,0,5.6,0,21,11,48,2.32);
  const band=mat('paper',0xffffff,{map:canvas(320,480,(c,w,h)=>{
    c.fillStyle='#183347'; c.fillRect(0,0,w,h);
    for(const y of [14,457]){c.fillStyle='#ce9358';c.fillRect(0,y,w,5);}
    lettering(c,'Nº 20',160,193,65,'#f4edda','serif');
    lettering(c,'P L A S T I C',160,271,28,'#f4edda');
    lettering(c,'E R A S E R',160,309,28,'#f4edda');
  })});
  slab(e,band,0,.02,-4,21.58,11.48,30,1.5,1.4);
}

function pencil(g,mat) {
  const p=at(g,78,14.97,1,-.37,'Ochre • 2B');
  p.rotation.x=-.007;
  const lacquer=mat('plain',0xffffff,{roughness:.34,map:canvas(1536,264,(c,w,h)=>{
    c.fillStyle='#d88a1e'; c.fillRect(0,0,w,h);
    c.scale(.75,.75);
    for(let i=0;i<6;i++) {
      const y=352*(i+.5)/6;
      if(i%3===1) {
        lettering(c,'V I E W R A W E      ·      C E D A R',840,y,28,'#26251e','serif');
        lettering(c,'2B',313,y,35,'#211e16');
      }
      c.fillStyle='#9b55184c'; c.fillRect(0,i*352/6,2048,2);
    }
    c.fillStyle='#252622'; c.fillRect(0,0,193,352);
    c.fillStyle='#f7dd84';
    for(const x of [145,162,194,220])c.fillRect(x,0,9,352);
    grain(c,w,h,stream(1291),12);
  })});
  const cedar=mat('plain',0xffffff,{map:canvas(256,256,(c,w,h)=>{
    const r=stream(17);
    c.fillStyle='#dba878';c.fillRect(0,0,w,h);
    for(let i=0;i<560;i++) {
      const x=r()*w,y=r()*h;
      c.lineWidth=.2+r()*1.7;
      c.strokeStyle=r()<.5?'#a6532138':'#f6d4a84c';
      c.beginPath();c.moveTo(x,y);c.lineTo(x+1+r()*4,y-7-r()*104);c.stroke();
    }
    grain(c,w,h,r,15);
  }),roughness:.69});
  const lead=mat('plain',0x333032,{roughness:.44,metalness:.18});
  function hex(u) {
    const phase=((u*6)%1)-.5;
    return [3.33/cos(.97*phase*PI/3),68+7.3*phase*phase+.23*sin(u*90)];
  }
  const profile=[[0,-88],[2.82,-88],[3.21,-87.8],[3.33,-87.28],[3.33,-83],[3.33,-74]];
  mesh(p,grid(72,7,(u,v,i,j)=>{
    const [R,end]=hex(u);
    const [r,z]=j<6?profile[j]:[R,j===6?-68:end];
    return [cos(u*tau)*r,sin(u*tau)*r,z,(z+88)/159,1-u];
  },true,true),lacquer);
  mesh(p,grid(72,1,(u,v)=>{
    const [R,end]=hex(u),r=R*(1-v)+.98*v;
    return [cos(u*tau)*r,sin(u*tau)*r,end+(81-end)*v];
  },true,true),cedar);
  mesh(p,grid(32,3,(u,v,i,j)=>{
    const r=[.98,.48,.14,0][j],z=[81,85.3,87.91,88][j];
    return [cos(u*tau)*r,sin(u*tau)*r,z];
  },true,true),lead);
}

function glaze() {
  return canvas(1536,640,(c,w,h)=>{
    const rnd=stream(844);
    const wash=c.createLinearGradient(0,0,0,h);
    [[0,'#765035'],[.009,'#a66c39'],[.017,'#d8c799'],[.05,'#c4cab3'],
      [.54,'#b2bfaa'],[.83,'#95aa93'],[1,'#608780']].forEach(([t,k])=>wash.addColorStop(t,k));
    c.fillStyle=wash; c.fillRect(0,0,w,h);
    for(let i=0;i<3600;i++) {
      c.fillStyle=rnd()<.5?'#edecbe0d':'#1e48370b';
      c.beginPath();
      c.ellipse(w*rnd(),h*rnd(),.4+16*rnd(),4+34*rnd(),.13,0,tau);c.fill();
    }
    // Iron flecks under a celadon glaze. Larger particles bleed at the edges.
    for(let i=0;i<3600;i++) {
      const r=.41+pow(rnd(),9)*3.2,x=rnd()*w,y=rnd()*h;
      c.fillStyle='#73462944';
      c.beginPath();c.ellipse(x,y,1.77*r,1.88*r,rnd(),0,tau);c.fill();
      c.fillStyle=rnd()<.5?'#562d15c9':'#502b1d6f';
      c.beginPath();c.ellipse(x,y,r*.78,r*1.15,rnd(),0,tau);c.fill();
    }
    grain(c,w,h,rnd,8);
  });
}
function coffeeMap() {
  return canvas(512,512,(c,w,h)=>{
    const rnd=stream(8002), max=w/2;
    const img=c.createImageData(w,h);
    for(let y=0;y<h;y++)for(let x=0;x<w;x++) {
      const i=4*(x+y*w);
      const u=(x-max)/max,v=(y-max)/max,d=Math.hypot(u,v),a=Math.atan2(v,u);
      const foam=.2*pow(.5+.5*sin(3*a+.6),4)+.047*pow(.5+.5*cos(7*a+3),2);
      const warp=sin(91*u+8*sin(v*23))*.014+cos(123*v+sin(71*u))*.008+sin(20*a)*.011;
      const cream=Math.max(0,Math.min(1,(d+warp+foam-.973)*8))*.74;
      const f=pow(Math.max(0,Math.min(1,(d-.1)/.9)),6);
      const oil=(sin(37*d+5*cos(v*7+u*4)+sin(14*a+u*11)*d)*cos(14*v+d*10)+rnd()-.5);
      img.data[i]=42+f*59+cream*129+oil*7;
      img.data[i+1]=21+f*22+cream*91+oil*2.8;
      img.data[i+2]=12+f*6+cream*55+oil*1.8;
      img.data[i+3]=255;
    }
    c.putImageData(img,0,0);
    for(let i=0;i<1400;i++) {
      const a=rnd()*tau,d=max*(.977-pow(rnd(),4)*.091);
      const r=.4+pow(rnd(),5)*2.8;
      const x=max+cos(a)*d,y=max+sin(a)*d;
      c.fillStyle='#ffd792a8'; c.beginPath();c.arc(x,y,r+.59,0,tau);c.fill();
      c.fillStyle='#633316cc'; c.beginPath();c.arc(x,y,r*.92,0,tau);c.fill();
    }
  });
}
function coffee(root,mat) {
  const cup=at(root,150,0,-1390,-.53,'Kiln • celadon');
  const tile=mat('ceramic',0xffffff,{map:glaze(),roughness:.205});
  const raw=mat('ceramic',0x9d673f,{roughness:.79});
  const handle=tile;
  const dark=mat('plain',0xffffff,{map:coffeeMap(),roughness:.098,metalness:0,envMapIntensity:.42});
  const cork=mat('plain',0xffffff,{map:canvas(640,640,(c,w,h)=>{
    const r=stream(976);
    c.fillStyle='#99663b';c.fillRect(0,0,w,h);
    for(let i=0;i<16400;i++) {
      const x=r()*w,y=r()*h,d=1.33+pow(r(),2)*6.38;
      c.fillStyle=r()<.56?'#dda16465':r()<.3?'#3922188a':'#50332470';
      c.beginPath();c.ellipse(x,y,d*1.51,d*.81,r()*PI,0,tau);c.fill();
    }
    grain(c,w,h,r,41);
  }),roughness:.96});
  const coaster=grid(96,5,(u,v,i,j)=>{
    const radius=[0,55,56,56,54.6,0][j],y=[.08,.08,1.18,3.65,4.85,4.85][j];
    const x=cos(u*tau)*radius,z=sin(u*tau)*radius;
    const radiusUV=j<4?(48+y*1.32)/114:radius/114;
    return [x,y,z,.5+cos(u*tau)*radiusUV,.5-sin(u*tau)*radiusUV];
  },false,true);
  cork.userData.cork=true;
  mesh(cup,coaster,cork);
  const profile=[[0,7],[26.2,7],[27,6.9],[27.6,5],[28.1,4.85],[29.8,4.85],[30.5,5.4],[31,6.76],
    [33.7,7.3],[35.8,8.52],[37.68,10.8],[38.48,12.77],[39.54,15.7]];
  for(let i=0;i<46;i++) {
    const t=i/45;
    const r=40.04+4.1*t+2.38*sin(t*PI)+.14*sin(t*PI*11)+.065*sin(t*39*PI);
    profile.push([r,17+70*t]);
  }
  profile.push([44.36,88.4],[44.1,89.68],[43.36,90.58],[42.35,90.88],[41.36,90.72],
    [40.52,90.38],[40.12,89.52],[40.02,88.76],[40.18,87],[40.57,81.2],[40.97,76],[40.61,65]);
  function contour(r,y,a) {
    const radius=r===0?0:r+.13*sin(5*a+y*.04)+.24*cos(3*a+y*.02)+.16*sin(2*a-y*.06);
    return [cos(a)*radius,y+(.32*sin(2*a)+.21*sin(3*a))*pow(y/91,4),sin(a)*radius];
  }
  function turn(start,end,m) {
    mesh(cup,grid(112,end-start,(u,v,i,j)=>{
      const [r,y]=profile[start+j],a=tau*u;
      const point=contour(r,y,a);
      if(start+j===11)point[1]+=sin(7*a)*.8+.35*cos(23*a)+.21*sin(41*a)+sin(a)*1.43;
      return [...point,u,Math.max(0,(point[1]-11)/80.5)];
    },false,true),m);
  }
  turn(0,11,raw);turn(11,profile.length-1,tile);
  const handleCurve=new T.CatmullRomCurve3([
    [42.63,74.5],[45.2,74.5],[56,75.4],[68,72],[73.2,62],[72,50.3],[65,39],[54,31.2],[44,27.8],[40,27.8]
  ].map(([x,y])=>new T.Vector3(x,y,0)));
  mesh(cup,grid(16,50,(u,v)=>{
    const t=handleCurve.getTangent(v),p=handleCurve.getPoint(v),a=u*tau;
    const base=exp(-pow((v-.06)*17,2))+exp(-pow((v-.942)*19,2));
    const r=(4.91+.42*sin(6*v)+2.74*base)*cos(a);
    return [p.x-t.y*r,p.y+t.x*r,(7.1+.83*cos(v*5)+2.28*base)*sin(a),
      .22+.158*u,.825-.59*v];
  },true,true),handle);
  mesh(cup,grid(112,7,(u,v,i,j)=>{
    const r=[41.06,40.59,40.26,39.76,38.47,37.5,33,0][j];
    const y=[80.86,80.54,79.98,79.68,79.54,79.53,79.53,79.53][j];
    const [x,,z]=contour(r,y,tau*u);
    return [x,y,z,.5+x/83,.5-z/83];
  },false,true),dark);
  const bubbles=mat('plain',0x6a3519,{roughness:.08});
  const random=stream(982);
  for(let i=0;i<79;i++) {
    const a=i<48?-.78+.77*random():1.67+random()*1.28;
    const size=.14+random()**2*.88;
    const r=39.72-size-random()*.92-(i%3===0?1.2:0);
    const bubble=mesh(cup,new T.SphereGeometry(size*mm,9,5,0,tau,0,PI*.54),bubbles,r*cos(a),79.52,r*sin(a));
    bubble.scale.y=.66;
  }
}

// Hand-drawn foil blocking for the small clothbound flora.
function binding() {
  return canvas(832,1088,(c,w,h)=>{
    const r=stream(629);
    c.fillStyle='#273d34';c.fillRect(0,0,w,h);
    for(let i=0;i<w;i+=2) {
      c.fillStyle=i%6===0?'#9fa57218':'#10160942';
      c.fillRect(i,0,1,h);
    }
    for(let i=0;i<h;i+=2) {
      c.fillStyle=i%6===0?'#9fa57221':'#080a0433';
      c.fillRect(0,i,w,1);
    }
    const gold='#d8ae64';
    c.strokeStyle=gold; c.lineWidth=2;
    for(const s of [35,47,68])c.strokeRect(s+31,s,w-2*s-31,h-2*s);
    function fern(x,y,a,size) {
      c.save();c.translate(x,y);c.rotate(a); c.scale(size,size);
      c.fillStyle=gold;
      c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-14,-138,21,-225);c.stroke();
      for(let i=1;i<14;i++)for(const s of [-1,1]) {
        const t=(i+(s===1?.5:0))/14;
        c.save();
        c.translate(-28*t*(1-t)+21*t*t,-276*t*(1-t)-225*t*t);
        c.rotate(s*(.85-.2*t)+t*.24);
        const d=(23+47*sin(t*PI))*(.8+r()*.3);
        c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-11,-d*.4,0,-d);
        c.quadraticCurveTo(19,-d*.24,0,0);c.fill();c.restore();
      }
      c.restore();
    }
    for(const x of [130,730])for(const y of [100,988])fern(x,y,(y===100?PI:0)+(x===130?1:-1)*(y===100?-.68:.68),.58);
    fern(431,706,-.56,1.21);fern(429,706,.38,1.11);fern(429,704,.055,1.45);
    lettering(c,'F L O R A',431,219,72,gold,'serif');
    lettering(c,'A L P I N A',431,292,39,gold,'serif');
    lettering(c,'M C M X X V I',431,926,21,gold,'serif');
    grain(c,w,h,r,17);
  });
}
function books(root,mat,edges) {
  const g=at(root,-831,0,-1136,.158,'Alpine flora');
  const linen=mat('cloth',0x293c30);
  const gilt=mat('metal',0xbc914a,{roughness:.33,metalness:.71});
  const pigment=mat('cloth',0xffffff,{map:binding(),roughness:.71});
  slab(g,linen,0,.02,0,164,3.6,216,4,1.42);
  slab(g,edges,0,3.6,0,157,22,208,2,.66);
  slab(g,pigment,0,25.55,0,164,3.65,216,4,1.42);
  box(g,linen,-80,14.6,0,10.1,29,215.7,4.9);
  for(const z of [-97,-90,-59,59,90,97])box(g,gilt,-80.36,14.6,z,10.25,29.16,1.76,.84);
  const glasses=at(g,3,29.2,12,-.264,'Reading glasses');
  const brown=mat('plain',0x3c2116,{roughness:.245});
  const pads=mat('plain',0xb89266,{roughness:.41});
  const glass=mat('plain',0x628b7a,{transparent:true,opacity:.21,roughness:.078,metalness:.35,depthWrite:false});
  for(const s of [-1,1]) {
    const frame=at(glasses,33*s,10.4,0,-s*.068);
    frame.rotation.x=.13;
    const line=[];
    for(let i=0;i<24;i++) {
      const a=tau*i/24;
      line.push([25.6*cos(a),.71*sin(a),21.2*sin(a)*(1-.134*sin(a))]);
    }
    tube(frame,gilt,.99,line,60,8,true);
    mesh(frame,grid(50,5,(u,v)=>[
      cos(u*tau)*25.6*(1-v),.71*sin(u*tau)*(1-v)+1.56*v*(2-v),
      sin(u*tau)*21.2*(1-v)*(1-.134*sin(u*tau))
    ],false,true),glass);
    box(frame,gilt,26.14*s,-1.3,-6,6.43,3.6,4.73,1.2);
    cyl(frame,brown,27.4*s,.56,-6,1.3,.35,12);
    tube(frame,gilt,.74,[[-24*s,0,1],[-27*s,-2,1],[-23*s,-4.8,3]],12);
    mesh(frame,new T.SphereGeometry(mm,12,8),pads,-22.6*s,-4.1,4).scale.set(2.8,1.33,5.2);
    const arm=[[60*s,8.7,-4.6],[60*s,4.3,-4.5],[54*s,3.3,-2],[16*s,3.4,s*6],[-14*s,3.38,s*11]];
    tube(glasses,gilt,1,arm,27);
    tube(glasses,brown,1.65,[arm[3],arm[4],[-43*s,1.84,s*15],[-56*s,1.68,s*20],[-63*s,1.75,s*29]],25);
    mesh(glasses,new T.SphereGeometry(.00165,12,8),brown,-63*s,1.75,s*29);
  }
  tube(glasses,gilt,1.24,[[-10,10,-8],[-5.7,9,-12],[0,8,-13.1],[5.7,9,-12],[10,10,-8]],23);
}

export function props(parent,mat) {
  const root=at(parent,0,770,0,0,'Desktop');
  const edges=mat('paper',0xffffff,{map:paperEdges(),roughness:.86});
  laptop(root,mat);
  notebook(root,mat,edges);
  coffee(root,mat);
  books(root,mat,edges);
}
