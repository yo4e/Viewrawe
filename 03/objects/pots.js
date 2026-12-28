// Both pots share a foot and planting height. A real annular section
// turns under the drainage hole. All profiles are in local millimetres.
import {group,mesh,material,Skin,repeat,rnd,smooth,tau} from '../forms.js';
import {join,soften} from '../mill.js';
const {max,sin,cos,abs,sqrt,hypot,PI}=Math;
export const supports=[
  {kind:'Pothos',p:[376,1155,-1809],scale:1,salt:true},
  {kind:'Pilea',p:[-1592,825.5,-117],scale:1.294,salt:false}
];
const saucer=[[0,1.174],[24,1.174],[34,1.174],[39.6,1.137],[40.71,.97],[41.13,.442],
  [41.93,.047],[45.16,.047],[46.017,.221],[46.69,.754],[47.651,.936],
  [49.752,1.246],[51.39,1.87],[52.94,2.891],[54.094,4.17],[55.45,6.36],
  [60.571,17.041],[61.277,18.86],[61.589,20.327],[61.48,21.416],[61.041,22.091],
  [60.403,22.541],[59.523,22.731],[57.763,22.616],[56.864,22.411],[56.071,21.601],
  [55.434,20.19],[54.173,16.384],[51.511,10.16],[50.031,8.074],[48.93,7.08],
  [47.417,6.421],[45.031,5.985],[43.203,5.82],[41,5.8],[38,5.8],[31,5.8],
  [22,5.8],[12,5.8],[0,5.8]];
const foot=[
  [5.534,7.863],[13.3,7.863],[27.37,7.863],[31.03,7.704],[31.702,7.167],
  [32.059,6.486],[32.44,6.073],[33.11,5.847],[36.451,5.847],[36.924,6.004],
  [37.581,6.78],[37.889,7.347],[38.23,8.811],[38.871,10.273],[39.282,12.061]
];

const inner=[
  [51.32,105.218],[51.32,102.936],[51.016,98.07],[50.08,91.18],
  [37.73,35.88],[34.61,18.931],[33.093,16.779],[28.306,15.19],
  [15.11,14.948],[6.529,14.914],[5.773,14.679],[5.194,14.017],
  [5.03,9.57],[5.193,8.385]
];
const tuscan=foot.concat([
  [39.587,14.131],[39.842,14.448],[39.973,14.87],[40.531,17.833],
  ...repeat(23,(i,t)=>[40.66+t*14.526,18.871+t*69.812]),
  [55.186,88.683],[55.342,89.184],[55.611,89.283],[55.701,89.919],
  [55.341,90.134],[55.511,91.167],[55.84,91.422],[56.197,92.586],
  [56.478,93.901],[57.134,94.723],[57.998,95.227],[60.079,95.734],
  [61.548,96.363],[62.17,97.19],[62.41,98.139],[62.648,101.541],
  [62.739,104.817],[62.899,107.491],[63.171,111.092],[63.177,112.67],
  [62.88,113.54],[62.333,114.088],[61.576,114.557],[60.414,114.833],
  [57.283,114.902],[55.686,114.698],[54.097,113.825],[53.189,112.438],
  [52.92,110.669],[52.713,109.763],[52.347,109.198],[51.541,108.73],[51.32,107.277]
],inner);
const glazed=foot.concat([
  [40.028,13.348],[40.788,13.667],[41.273,14.531],[41.817,15.399],
  ...repeat(32,(i,t)=>[42.14+11.47*sin(PI*.675*t)+6.55*t,15.947+77.061*t]),
  [58.47,93.42],[58.257,94.693],[58.313,95.561],[58.63,96.119],[58.711,96.571],
  [58.465,97.137],[58.306,98.06],[58.461,99.517],[59.112,101.281],
  [59.986,102.86],[60.462,104.567],[60.53,106.906],[60.122,108.772],
  [59.24,110.167],[57.88,111.047],[56.1,111.473],[54.29,111.326],
  [52.956,110.512],[51.926,109.427],[51.521,108.369],[51.32,107.23]
],inner);
function lathe(g,m,rows,tray,salt){
  const s=new Skin();
  const angles=repeat(tray?112:144,(_,t)=>t*tau);
  if(salt&&!tray){
    for(let i=angles.length-1;i>=0;i--){
      if(abs(angles[i]-1.134)<.189){
        const a=angles[i];
        angles.splice(i+1,0,...repeat(5,j=>a+tau/144*(j+1)/6));
      }
    }
  }
  const n=angles.length;
  const loops=rows.map(([r,y])=>{
    if(r===0)return Array(n).fill(s.add(0,y,0,y,0));
    return angles.map(a=>{
      const fold=.671*sin(a*3+1.2)+.462*sin(a*7+y*.04)+.311*cos(a*9);
      const dent=smooth((r-38)*.174);
      // A spall on the lip. Move only the material outside two broken
      // planes towards those planes. Keep a little rake so no polygons
      // of the original rounded edge collapse onto one another.
      const tangent=(a-1.134)*62;
      const waviness=.11*cos(3.191*tangent+.167*r)+.073*sin(4.74*y+1.42*tangent);
      const plane=max(1.151*tangent,-.994*tangent-.47,.229*tangent+.776);
      const chip=salt&&!tray?max(0,y+.946*r-167.373-plane+waviness):0;
      const wobble=.412*sin(a*2+y*.028)+.194*cos(a*5)+.447*fold;
      const dr=tray?fold*.321-.239*sin(a*2):wobble*.541-.463*chip+.087*sin(.6*y+a);
      const x=r+dr*dent;
      const lift=tray?.31*fold*smooth((r-51)/8):(.459*fold+.314*sin(a*4))*smooth((y-54)/60)-chip*.511;
      return s.add(x*cos(a),y+lift,x*sin(a),y+lift,tray?1:-smooth(chip/.66));
    });
  });
  join(s,loops);
  if(!tray)s.bridge(loops.at(-1),loops[0]);
  const item=mesh(g,m,soften(s.geometry()));
  item.name=tray?'Saucer':'Flowerpot';
  return item;
}
const soilRadius=50.544;
export const soilY=101.43;
function terrain(x,z){
  const r=hypot(x,z);
  const a=.87*sin(.112*x+.29*z)+.56*cos(.22*x-.351*z);
  const b=.711*cos(.072*x+.131*z)+.36*cos(.84*x+.67*z);
  return soilY+(1.-smooth((r-33)/17))*(a+b)+.74*sin(r*.0865)-1.21*smooth((r-44)/7);
}
// A broken collar where the compacted soil meets the lower stem.
// Keep the support lookup on the final triangle mesh, including grit.
function collar(x,z,r){
  if(r>9.5)return 0;
  const a=Math.atan2(z-.26,x);
  const foot=5.55+.39*sin(3*a+.72)+.31*cos(5*a);
  const weight=1.-smooth((r-foot+.22)*.31);
  return weight*(.868+.344*sin(4*a+.22)+.267*cos(7*a-.26)+.121*cos(x*3.17+z*1.29));
}
function compost(g,m,roots){
  const n=112,s=new Skin();
  let low=Array(n).fill(s.add(0,92,0));
  function strip(row){s.bridge(low,row);low=row}
  strip(repeat(n,(_,t)=>s.add(48*cos(t*tau),92,48*sin(t*tau))));
  strip(repeat(n,(_,t)=>s.add(49.09*cos(t*tau),94.6,49.09*sin(t*tau))));
  for(let j=27;j>0;j--){
    const r=soilRadius*j/27-.244;
    const ring=repeat(n,(_,t)=>{
      const a=t*tau+.0027*sin(j*2.58+t*43.982);
      const x=r*cos(a),z=r*sin(a);
      return s.add(x,terrain(x,z)+(roots?collar(x,z,r):0),z,0,.54);
    });
    strip(ring);
  }
  strip(Array(n).fill(s.add(0,terrain(0,0)+(roots?.868:0),0,0,.5)));
  const ground=mesh(g,m,soften(s.geometry()));
  ground.name='Soil bed';return ground;
}

// Set the perlite, bark and crumbs into the height field. The long and
// short dimensions are independent. Randomising every vertex of a sphere
// equally would give both a very similar silhouette.
// Ray through the centre of the stone. Only a 3×3 neighbourhood of
// cells can contain the hit. Sampling the original sine waves here would
// miss the chords between samples at low tessellation.
function bedding(ground,r,phi,x,z){
  const {position:p}=ground.geometry.attributes,I=ground.geometry.index.array;
  const i=Math.floor(phi/tau*112),j=27-Math.ceil((r+.244)*27/soilRadius);
  for(let v=j-1;v<=j+1;v++)for(let u=i-1;u<=i+1;u++){
    if(v<0||v>=26)continue;
    const start=112*3+(2+v)*112*6+6*((u+112)%112);
    for(const k of [start,start+3]){
      const a=I[k],b=I[k+1],c=I[k+2];
      const ox=p.getX(a),oz=p.getZ(a);
      const X=x*.001-ox,Z=z*.001-oz;
      const dx=p.getX(b)-ox,dz=p.getZ(b)-oz,ex=p.getX(c)-ox,ez=p.getZ(c)-oz;
      const d=dx*ez-dz*ex;
      const s=(X*ez-Z*ex)/d,t=(Z*dx-X*dz)/d;
      if(s>=0&&t>=0&&s+t<=1)return (p.getY(a)*(1-s-t)+p.getY(b)*s+p.getY(c)*t)*1000;
    }
  }
  throw Error('Unseated stone');
}
function grit(g,m,seed,ground){
  const random=rnd(seed),s=new Skin(),stones=[];
  for(let i=0;i<1186;i++){
    const phi=tau*random(),r=sqrt(random())*48.38;
    const x=r*cos(phi),z=r*sin(phi);
    const k=random(),type=k<.108?1:k<.32?2:3;
    const radius=.619+(i<240?3.217:1.538)*random()**1.11;
    if(r+radius>49.778||r<7.743)continue;
    if(stones.some(([px,pz,q])=>abs(x-px)<1.151*(q+radius)&&hypot(x-px,z-pz)<1.151*(q+radius)))continue;
    const a=random()*PI,L=radius*(type===2?.337:.69+random()*.284),B=radius*(type===2?.244:.49+.291*random());
    const y=bedding(ground,r,phi,x,z)-.113*B;
    const hue=random(),n=type===2?6:8;
    const shape=repeat(n,()=>.809+random()*.41);
    const levels=[[-.971,0],[-.56,.818],[.029,1],[.69,.786],[1,0]];
    const rows=levels.map(([h,section])=>{
      if(!section)return Array(n).fill(s.add(x,y+h*B,z,type,hue));
      return repeat(n,(i,t)=>{
        const size=section*shape[i]*(.821+random()*.117);
        const u=radius*size*cos(tau*t),v=L*size*sin(tau*t);
        return s.add(x+cos(a)*u+sin(a)*v,y+B*(h+.24*(random()-.51)),z-sin(a)*u+cos(a)*v,type,hue);
      });
    });
    join(s,rows);stones.push([x,z,radius,s.index.length/3]);
  }
  const pieces=mesh(g,m,soften(s.geometry()));
  pieces.name='Perlite and bark';pieces.userData.grains=stones;
  return pieces;
}
export function containers(root,mat,roots=true){
  const dirt=material(mat,'soil','plain',0x402514,{roughness:.865});
  return supports.map(({p,scale,salt,kind},i)=>{
    const g=group(root,kind,...p);
    g.scale.setScalar(scale);
    const m=material(mat,salt?'clay':'oxide','ceramic',salt?0xc57347:0xd8c194,{roughness:salt?.772:.251});
    lathe(g,m,saucer,true,salt);lathe(g,m,salt?tuscan:glazed,false,salt);
    const bed=compost(g,dirt,roots&&kind==='Pilea');grit(g,dirt,821623+i*123,bed);
    return g;
  });
}
