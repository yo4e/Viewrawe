// The two chairs have independent joinery and upholstery. Units are metres.
import * as T from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

const V = (x,y,z) => new T.Vector3(x,y,z);
const {sin,cos,abs,exp,PI,pow,min,max} = Math;
const bell = x => exp(-x*x);
const clamp = (x,a,b) => max(a,min(b,x));
const tau = PI*2;
function item(group,geometry,material,x=0,y=0,z=0) {
  const m = new T.Mesh(geometry,material);
  m.position.set(x,y,z);
  group.add(m);
  return m;
}
function child(group,x,y,z,yaw=0) {
  const o = new T.Group();
  o.position.set(x,y,z);
  o.rotation.y=yaw;
  group.add(o);
  return o;
}
function pipe(g,m,points,r,closed=false,sides=7,steps=points.length) {
  const curve=new T.CatmullRomCurve3(points,closed);
  return item(g,new T.TubeGeometry(curve,steps,r,sides,closed),m);
}
function rod(g,m,a,b,r0,r1=r0,n=16) {
  const d=b.clone().sub(a),c=a.clone().lerp(b,.5);
  const o=item(g,new T.CylinderGeometry(r1,r0,d.length(),n),m,c.x,c.y,c.z);
  o.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());
  return o;
}
function outline(a,b,r,transform) {
  const points=[];
  for(let i=0;i<4;i++) {
    const x=i===0||i===3?a-r:r-a, y=i<2?b-r:r-b;
    for(let j=0;j<=5;j++){
      const angle=(i+j/5)*PI/2;
      points.push(transform(x+r*cos(angle),y+r*sin(angle)));
    }
    for(let j=1;j<18;j++) {
      const t=1-2*j/18;
      points.push(transform(i%2?Math.sign(x)*a:x*t,i%2?y*t:Math.sign(y)*b));
    }
  }
  return points;
}
function welt(g,m,a,b,r,transform,thickness=.0028){
  pipe(g,m,outline(a,b,r,transform),thickness,true,8,136);
}

// A single mesh of short arcs, buried at both ends in the leather.
function saddleStitch(g,m,curve){
  const length=curve.getLength(),count=Math.round(length/.0065);
  const path=curve.getSpacedPoints(count*4);
  const pos=[],uv=[],ix=[];
  for(let i=0;i<count;i++){
    const start=pos.length/3;
    const side=V().subVectors(path[4*i+3],path[4*i]).normalize().cross(V(0,1,0));
    for(let j=0;j<4;j++){
      const p=path[4*i+j];
      const lift=(j===0||j===3)?-.00046:.00032;
      for(let k=0;k<5;k++){
        const a=tau*k/5;
        const q=p.clone().addScaledVector(side,.00047*cos(a));
        pos.push(q.x,q.y+lift+.00047*sin(a),q.z);
        uv.push(.0016*j,.00059*k);
        if(j){
          const a=start+5*j+k,b=start+5*j+(k+1)%5;
          ix.push(a-5,a,b-5,a,b,b-5);
        }
      }
    }
  }
  item(g,geometry(pos,uv,ix),m);
}
function geometry(position,uv,indices) {
  const o=new T.BufferGeometry();
  o.setAttribute('position',new T.Float32BufferAttribute(position,3));
  o.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  o.setIndex(indices);
  o.computeVertexNormals();
  return o;
}

// Sample six rounded panels with separate UVs but continuous normals along the joins.
// A panel's warp controls its crown, seams, compression and fold lines.
function panel(g,m,[w,h,d],radius,n,warp,x=0,y=0,z=0) {
  const a=[w/2,h/2,d/2],pos=[],uv=[],indices=[],boundary=new Map();
  for(let face=0;face<3;face++) for(const sign of [-1,1]){
    const u=(face+1)%3,v=(face+2)%3,nx=n[u],ny=n[v],offset=pos.length/3;
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++){
      const p=[],q=[],s=[];
      p[face]=a[face]*sign;
      p[u]=-a[u]*cos(PI*i/nx);
      p[v]=-a[v]*cos(PI*j/ny);
      for(let k=0;k<3;k++){
        q[k]=clamp(p[k],radius-a[k],a[k]-radius);
        s[k]=p[k]-q[k];
      }
      const f=radius/Math.hypot(...s);
      const rounded=q.map((e,k)=>e+s[k]*f);
      const point=warp(...rounded);
      const ind=pos.length/3;
      pos.push(point.x,point.y,point.z);
      // Keep the grain continuous along a bent board, including the
      // portions whose normal turns towards the edge of an end panel.
      if(a[u]>=a[v]) uv.push(p[u],p[v]*sign);
      else uv.push(p[v],-p[u]*sign);
      if(i*j===0 || i===nx || j===ny){
        const key=rounded.map(x=>Math.round(x*1e6)).join(',');
        if(!boundary.has(key)) boundary.set(key,[]);
        boundary.get(key).push(ind);
      }
      if(i&&j){
        const a0=offset+j*(nx+1)+i,b0=a0-nx-1;
        if(sign>0) indices.push(b0-1,b0,a0,b0-1,a0,a0-1);
        else indices.push(b0,a0-1,a0,b0,b0-1,a0-1);
      }
    }
  }
  const o=geometry(pos,uv,indices);
  o.userData.metricUV=true;
  const normal=o.attributes.normal;
  for(const ids of boundary.values()) {
    const vec=V(0,0,0);
    for(const id of ids) vec.add(V().fromBufferAttribute(normal,id));
    vec.normalize();
    for(const id of ids) normal.setXYZ(id,vec.x,vec.y,vec.z);
  }
  return item(g,o,m,x,y,z);
}

function writingChair(parent,mat) {
  const g=child(parent,-.48,0,-.41,.28);
  g.name='Writing chair';
  const walnut=mat('wood',0x714128,{roughness:.345});
  const bent=mat('wood',0x78442a,{roughness:.31});
  const dark=mat('wood',0x46291e);
  const leather=mat('leather',0x975338,{roughness:.53});
  const seam=mat('leather',0x72391f);
  const brass=mat('metal',0xb98b4f,{metalness:.83,roughness:.41});

  // A continuous bow curves towards the desk at both ends.
  const bow=(x,y,z)=>V(x,.846+y+.029*cos(6.7*x)+.11*z,
    .255+z-.151*pow(x/.265,2)+.13*y);
  panel(g,bent,[.53,.093,.033],.012,[46,10,8],bow);
  const rail=(x,y,z)=>V(x,.536+y-.026*cos(6.7*x),.211+z-.024*pow(x/.191,2));
  panel(g,walnut,[.388,.047,.025],.008,[28,8,6],rail);
  for(let i=-3;i<=3;i++){
    const u=i/3;
    const base=rail(.134*u,0,0),top=bow(.16*u,0,0);
    const spindle=(x,y,z)=>{
      const f=y/.366+.5, t=sin(PI*f);
      const p=base.clone().lerp(top,f);
      p.x+=x*(1-.36*t)+.004*t*u;
      p.z+=z-.026*t-.072*u*x;
      return p;
    };
    panel(g,walnut,[.017,.366,.014],.005,[6,16,6],spindle);
  }

  for(const s of [-1,1]){
    const rear=[V(.224*s,.003,.243),V(.189*s,.355,.173),V(.189*s,.502,.188),bow(.207*s,-.015,-.001)];
    const front=[V(.215*s,.003,-.208),V(.191*s,.376,-.169)];
    const arc=new T.CatmullRomCurve3(rear);
    const rearPost=(x,y,z)=>{
      const f=y/.841+.5,p=arc.getPointAt(f);
      const b=.63+.37*sin(PI*f)+.24*pow(f,7);
      const angle=.77*s*pow(f,5);
      p.x+=(x*cos(angle)+z*sin(angle))*b;
      p.z+=(z*cos(angle)-x*sin(angle))*b;
      return p;
    };
    panel(g,walnut,[.041,.841,.04],.009,[8,36,8],rearPost);
    const frontPost=(x,y,z)=>{
      const f=y/.38+.5, p=front[0].clone().lerp(front[1],f), b=.61+.42*sin(1.72*f);
      const angle=.77*s*pow(f,5);
      p.x+=(x*cos(angle)+z*sin(angle))*b;
      p.z+=(z*cos(angle)-x*sin(angle))*b;
      return p;
    };
    panel(g,walnut,[.041,.38,.04],.009,[8,14,8],frontPost);
    for(const [a,b] of [rear,front]){
      const c=a.clone().lerp(b,.052);
      rod(g,brass,a,c,.0185);
      rod(g,dark,V(a.x,0,a.z),a,.016);
    }
    for(const [x,y] of [[.208*s,0],[.247*s,-.007]]){
      const p=bow(x,y,.0164), pin=item(g,new T.SphereGeometry(.0044,10,6),brass,p.x,p.y,p.z);
      pin.scale.z=.43;
      pin.rotation.y=s*.73;
    }
    rod(g,walnut,V(.201*s,.167,-.19),V(.202*s,.167,.204),.0115);
  }
  rod(g,bent,V(-.205,.165,.018),V(.205,.165,.018),.013);
  for(const s of [-1,1]){
    item(g,new RoundedBoxGeometry(.36,.051,.026,2,.005),walnut,0,.34,.167*s);
    item(g,new RoundedBoxGeometry(.024,.047,.341,2,.005),walnut,.189*s,.34,0);
  }
  const seat=(x,y,z)=>{
    const u=x/.23,v=z/.206;
    return V(x*(1-.065*v),y+.382+.016*u*u-.009*v,z);
  };
  panel(g,bent,[.458,.042,.412],.014,[28,8,24],seat);
  const cushion=(x,y,z)=>{
    const u=x/.222,v=z/.201,p=seat(x,y,z);
    p.y+=.046+.014*(1-u*u)*(1-v*v)*(y/.035);
    return p;
  };
  panel(g,leather,[.444,.07,.402],.029,[36,10,32],cushion);
  welt(g,seam,.213,.192,.021,(x,z)=>cushion(x,.026,z),.0024);
  welt(g,seam,.219,.198,.026,(x,z)=>cushion(x,-.019,z),.0018);
  const stitches=outline(.204,.183,.014,(x,z)=>{
    const dx=max(0,abs(x)-.193),dz=max(0,abs(z)-.172);
    return cushion(x,.006+Math.sqrt(.029**2-dx*dx-dz*dz),z);
  });
  saddleStitch(g,mat('cloth',0xc09166),new T.CatmullRomCurve3(stitches,true));
}

function armCrown(z) {
  return .61+.264*pow((.384-z)/.767,3)+.012*cos(8*z);
}
function readingChair(parent,mat){
  const g=child(parent,1.16,0,-.26,-.62);
  g.name='Fireside chair';
  const wood=mat('wood',0x55311b,{roughness:.36});
  const brass=mat('metal',0xb8935b,{metalness:.8,roughness:.42});
  const fabric=mat('velvet',0x676945,{roughness:.82});
  const side=mat('velvet',0x5c603d,{roughness:.85});
  const cord=mat('velvet',0x565839);
  const button=mat('velvet',0x484a2e);

  for(const s of [-1,1]) for(const q of [-1,1]){
    const foot=V(.354*s,.001,.334*q-.007),top=V(.326*s,.159,.298*q-.007);
    rod(g,wood,foot,top,.025,.042,24);
    rod(g,brass,foot,foot.clone().lerp(top,.135),.0254,.0282,24);
    rod(g,wood,top.clone().lerp(foot,.27),top,.046,.043,24);
  }
  item(g,new RoundedBoxGeometry(.802,.05,.781,3,.016),wood,0,.147,-.012);
  const base=(x,y,z)=>V(x,y+.227,z-.009+.006*cos(5*x)*z/.404);
  panel(g,side,[.852,.149,.807],.047,[24,10,24],base);
  welt(g,cord,.42,.397,.044,(x,z)=>base(x,-.051,z),.0032);

  const shell=(x,y,z)=>V(x+.012*x*y,y+.593-.028*pow(x/.412,4),
    z-.356-.173*y+.053*pow(x/.412,2));
  panel(g,side,[.827,.736,.131],.062,[28,22,10],shell);
  welt(g,cord,.397,.351,.056,(x,y)=>shell(x,y,-.046));
  for(const s of [-1,1]){
    const arm=(x,y,z)=>{
      const crown=armCrown(z);
      const f=y/.424+.5;
      const u=x/.081;
      const crease=.0032*bell((z+.138+.085*(1-f))/.021)+.004*bell((z-.287-.014*u)/.023);
      return V(.353*s+x+.008*s*f+.009*u*sin(f*PI)-u*crease*bell((f-.81)/.21),
        .216+f*(crown-.216)+(.012-.012*u*u-crease)*f,z+.009);
    };
    panel(g,side,[.162,.424,.768],.059,[14,18,32],arm);
    for(const direction of [-1,1])
      welt(g,cord,.193,.365,.043,(y,z)=>arm(direction*.065,y,z),.003);
    welt(g,cord,.065,.196,.043,(x,y)=>arm(x,y,.368),.0024);
  }
  const seat=(x,y,z)=>{
    const u=x/.286,v=z/.33,t=y/.077;
    const pinch=bell((x+.156+.31*(.33-z))/.014)+.68*bell((x-.224-.135*(.33-z))/.021)
      +.63*bell((x-.144+.17*(.33-z))/.016);
    const folds=.005*bell((v-.83)/.184)*pinch+.004*bell((abs(u)-.83)/.17)*bell((z-.14+.26*x)/.017);
    return V(x+.004*u*cos(3*z),.367+y+t*(.018*(1-u*u)*(1-v*v)-folds)+.012*v,
      .082+z+.014*v*(1-u*u));
  };
  panel(g,fabric,[.572,.154,.66],.055,[42,12,38],seat);
  for(const s of [-1,1]) welt(g,cord,.27,.314,.041,(x,z)=>seat(x,.061*s,z),.0031);
  const back=(x,y,z)=>{
    const u=x/.299,v=y/.271,f=z/.067;
    const dx=abs(x)-.126,dy=y-.023;
    const theta=Math.atan2(dy,dx),dist=Math.hypot(dx,dy);
    const dimple=.034*bell(dist/.045)+.008*bell(dist/.103);
    const pleat=.011*bell(dist/.114)*pow(.5+.5*cos(6*theta+.3*sin(41*x)+6*y),7);
    const crease=.009*bell((y+.199)/.048)*bell((abs(x)+.32*y-.074)/.013)+
      .008*bell((y-.215)/.048)*bell((abs(x)-.24*y-.141)/.014);
    const crown=.042*(1-u*u)*(1-v*v);
    return V(x*(1-.017*v),
      y+.69+.009*v*(1-u*u)+.003*sin(22*x)*pow(v,4),
      z-.224-.215*y+.047*u*u+max(0,f)*(crown-dimple-pleat-crease));
  };
  panel(g,fabric,[.598,.542,.134],.063,[68,62,12],back);
  welt(g,cord,.282,.254,.047,(x,y)=>back(x,y,.047),.003);
  welt(g,cord,.296,.268,.06,(x,y)=>back(x,y,-.022),.0024);
  for(const s of [-1,1]){
    const p=back(.126*s,.023,.067);
    const stitch=item(g,new T.SphereGeometry(.0135,20,10),button,p.x,p.y,p.z+.007);
    stitch.scale.z=.57;
    stitch.rotation.x=-.21;
  }
  throwBlanket(g,mat);
}

// Generate one tile of stockinette. Each stitch is a swept strand with a
// relief, a twist and short fibre variation. Lighting comes from normals,
// so the yarn still turns towards the window as the blanket folds over.
let yarnMaps;
function stockinette(){
  if(yarnMaps) return yarnMaps;
  const n=512, relief=new Float32Array(n*n);
  let seed=88675123;
  const noise=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)-.5;
  const colour=new Uint8Array(n*n*4),normal=new Uint8Array(n*n*4);
  const index=(i,j)=>(j&(n-1))*n+(i&(n-1));
  const twisted=(x,y,f)=>cos(.63*y+.9*x+f)+.25*cos(2.31*y+3.16*x+f);
  for(let j=0;j<n;j++){
    for(let i=0;i<n;i++) {
      const x=i/n*12,y=j/n*16;
      const a=x+.013*cos(tau*y)+.016*sin(tau*(x/4-y/8));
      const b=y+.031*sin(tau*x/4)+.019*cos(tau*(x/3-y/4));
      const u=(a-Math.round(a))*n/12;
      let h=0,tip=0;
      for(let r=-1;r<=1;r++){
        const v=b-Math.round(b)+r;
        const d=(abs(u)-(10.6+v*8.1+sin(v*4)*.72));
        const edge=max(0,abs(v)-.34)*32;
        const height=Math.sqrt(max(0,119-d*d-edge*edge));
        const k=height-9.8*pow(max(0,abs(v)-.3),1.2)-3*v*v;
        if(k>h) {h=k;tip=twisted(d,v*32,u<0?0:.73)}
      }
      const strand=.57*tip+noise()*.93;
      const c=clamp(136+9.45*h+19*strand+14*noise()+5*sin(tau*x/6),60,255);
      const id=index(i,j);
      relief[id]=h*.63+strand*.54;
      colour.set([c,c,c,255],id*4);
    }
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++){
    const dx=(relief[index(i-1,j)]-relief[index(i+1,j)])*.5;
    const dy=(relief[index(i,j-1)]-relief[index(i,j+1)])*.5;
    const l=127/Math.sqrt(1+dx*dx+dy*dy);
    normal.set([128+l*dx,128+l*dy,128+l,255],4*index(i,j));
  }
  const tile=(data,space)=>{
    const m=new T.DataTexture(data,n,n);
    m.colorSpace=space;
    m.generateMipmaps=true;
    m.minFilter=T.LinearMipmapLinearFilter;
    m.magFilter=T.LinearFilter;
    m.wrapS=m.wrapT=T.RepeatWrapping;
    m.anisotropy=4;
    m.needsUpdate=true;
    return m;
  };
  yarnMaps={map:tile(colour,T.SRGBColorSpace),normalMap:tile(normal,T.NoColorSpace)};
  return yarnMaps;
}

function throwBlanket(g,mat){
  const options={...stockinette(),roughness:.92,side:T.DoubleSide};
  const wool=mat('knit',0xf6e2c3,options);
  const rust=mat('knit',0xb7502e,options);
  const cocoa=mat('knit',0x693e30,options);
  const fringe=mat('cloth',0xc9b895,{roughness:.92});
  const trim=mat('cloth',0x9e472b,{roughness:.9});

  // The warp follows a cross section over the arm. Its control points move
  // independently along the weft, gathering material near the chair seat.
  const rows=156,columns=96;
  const drape=[];
  for(let j=0;j<=columns;j++){
    const v=j/columns,z=.155+.421*(v-.5);
    const front=pow(v,5),rear=pow(1-v,4);
    const gather=.017*sin(tau*v*2.27)+.016*cos(tau*v*3.16+.51);
    const tip=.017*cos(tau*3*v)+.035*sin(9*v)+.028*front;
    const fall=.023*sin(8*v+.81)-.024*rear;
    const roll=armCrown(z-.028)+.0148;
    const profile=new T.CatmullRomCurve3([
      V(-.486+fall,.195+tip,z+.035),
      V(-.479+fall,.294+tip*.52,z+.032),
      V(-.466+fall*.64,.447,z+.014),
      V(-.457,roll-.073,z-.005),
      V(-.439,roll-.017,z-.009),
      V(-.399,roll,z-.014),
      V(-.337,roll,z-.021),
      V(-.277,roll-.019,z-.022),
      V(-.263,.535,z-.01),
      V(-.233,.473,z+.012),
      V(-.184,.461+gather*.089,z+.029+.056*front),
      V(-.086,.463+gather*.049,z+.067+.098*front),
      V(.001+gather,.465+.01*rear,z+.084+.128*front),
      V(.105+gather,.463+.005*rear,z+.103+.123*front-.016*rear),
      V(.173+gather,.460+.002*rear,z+.137+.120*front-.025*rear)
    ]);
    const rest=profile.getSpacedPoints(rows),p=rest.map(v=>v.clone());
    for(let i=0;i<=rows;i++){
      const u=i/rows;
      const tangent=rest[min(i+1,rows)].clone().sub(rest[max(0,i-1)]).normalize();
      const phase=3.74*v+.39*cos(8*u+v)+.145*sin(11*v+5*u)+.28*sin(9*u-2*v);
      const ridge=pow(.5+.5*cos(tau*phase),1.6);
      const fold=pow(.5+.5*sin(tau*(7*v-1.24*u+.39*sin(16*u+v*4))),2);
      const crown=.009+.016*pow(cos(PI*u),2)+.034*bell((u-.755)/.131);
      const pleat=.023*bell((u-.846-.104*(v-.62))/.041)*bell((v-.82)/.318);
      const relief=crown*ridge+.009*fold+.002*cos(tau*(v*10+.53*cos(9*u)))+pleat;
      const rib=.0016*cos(tau*v*14);
      const amp=relief+rib;
      p[i].x-=tangent.y*amp;
      p[i].y+=tangent.x*amp;
      p[i].z+=.004*ridge*sin(16*u+18*v);
      if(p[i].x>-.237 && p[i].z>.371) {
        const overhang=p[i].z-.371;
        const angle=min(PI/2,overhang/.07),radius=.07+p[i].y-.456;
        p[i].y=.386+radius*cos(angle)-max(0,overhang-.07*PI/2);
        p[i].z=.371+radius*sin(angle);
      }
    }
    drape.push(p);
  }
  const positions=[],uv=[],indices=[];
  for(let j=0;j<=columns;j++) for(let i=0;i<=rows;i++){
    const p=drape[j][i];
    positions.push(p.x,p.y,p.z);
    // Correct the increasing stitch spacing as the outer corner
    // unrolls over the lip. Each warp row is one course of stitches.
    const u=i/rows,v=j/columns,skew=clamp((u-.525)/.38,0,1);
    uv.push(5.3*v+1.69*skew*skew*(3-2*skew)*v**4,(i+.5)/16);
    if(i&&j){
      const a=i+j*(rows+1),b=a-rows-1;
      indices.push(b-1,a-1,a,b-1,a,b);
    }
  }
  const mesh=geometry(positions,uv,indices);
  const swatches=new Map([[wool,[]],[rust,[]],[cocoa,[]]]);
  const swatch=i=>{
    const t=min(i,rows-1-i);
    if(t===3||t===14) return cocoa;
    if(t===1||t===5||t>=8&&t<=11||t===16) return rust;
    return wool;
  };
  for(let k=0;k<indices.length;k+=6)
    swatches.get(swatch(indices[k]%(rows+1))).push(...indices.slice(k,k+6));
  for(const [material,ids] of swatches){
    const used=new Map(),pos=[],normals=[],tex=[],tri=[];
    for(const id of ids){
      if(!used.has(id)){
        used.set(id,pos.length/3);
        pos.push(...positions.slice(id*3,id*3+3));
        normals.push(...mesh.attributes.normal.array.subarray(id*3,id*3+3));
        tex.push(uv[id*2],uv[id*2+1]);
      }
      tri.push(used.get(id));
    }
    const cloth=geometry(pos,tex,tri);
    cloth.setAttribute('normal',new T.Float32BufferAttribute(normals,3));
    item(g,cloth,material);
  }
  for(const j of [0,columns]){
    pipe(g,fringe,drape[j],.0047);
    pipe(g,trim,drape[j===0?1:columns-1],.0016);
  }
  for(const i of [0,rows]) pipe(g,fringe,drape.map(a=>a[i]),.0048);
  // Loose knotted fringe at the hanging end. Each bundle separates into
  // three strands with a slightly different length, twist and gravity arc.
  for(let j=1;j<columns;j+=3){
    const a=drape[j][0],b=a.clone().add(V(.002*cos(j),-.014,.002*sin(j)));
    const end=V(.006*cos(j),-.073-.015*sin(2*j),.014*cos(.3*j));
    rod(g,fringe,a,b,.0047,.0038,8);
    const knot=b.clone().add(V(0,-.007,0));
    const knotCentre=b.clone().lerp(knot,.5);
    const tied=item(g,new T.SphereGeometry(.006,8,6),fringe,...knotCentre.toArray());
    tied.scale.set(.95,1.09,.95);
    for(let k=0;k<3;k++){
      const points=[];
      for(let s=0;s<=6;s++){
        const t=s/6,h=t*5.6+k*tau/3+j;
        const r=.0029+t*t*.0026;
        points.push(knot.clone().addScaledVector(end,t)
          .add(V(cos(h)*r,t*.004*sin(k+j),sin(h)*r)));
      }
      const strand=pipe(g,fringe,points,.00224,false,6,10);
      const {position,normal}=strand.geometry.attributes;
      for(let l=0;l<position.count;l++){
        const f=clamp((Math.floor(l/7)-7)/3,0,1);
        const p=V().fromBufferAttribute(position,l).addScaledVector(V().fromBufferAttribute(normal,l),-.00192*f*f);
        position.setXYZ(l,p.x,p.y,p.z);
      }
    }
  }
}

export function seats(parent,mat){
  writingChair(parent,mat);
  readingChair(parent,mat);
}
