// Continuous panto eyewire and saddle bridge. Profiles are in millimetres.
// Slots cut through the solder side become the first loop of the adjoining
// part. No hidden end caps and no second copy of the surface at a weld.
import * as T from '../../vendor/three.module.js';
import {Skin,tau,repeat,mix} from '../forms.js';
import {join,soften} from '../mill.js';
const {sin,cos,hypot,sqrt}=Math;
export const segments=224;
export const front=r=>2.95+sqrt(100**2-r*r)-100;
export const back=r=>.4+sqrt(170**2-r*r)-170;
export function outline(a){
  const z=sin(a);
  return [25.43*cos(a)*(1-.054*z),21.04*z*(1-.128*z)];
}

const profile=[
  [.061,0,-.008],[-.061,0,-.042],[-.176,0,-.057],[-.22,0,-.126],
  [-.203,0,-.193],[-.088,0,-.272],[.21,0,-.323],[.68,0,-.326],
  [.965,0,-.262],[1.136,0,-.094],[1.211,.077,.013],[1.228,.31,.002],
  [1.194,.419,0],[1.173,.47,0],[1.173,.526,0],[1.19,.59,0],
  [1.23,.715,0],[1.217,.923,0],[1.125,1,.109],[.964,1,.254],
  [.724,1,.316],[.192,1,.327],[-.094,1,.307],[-.23,1,.239],
  [-.268,1,.167],[-.244,1,.086],[-.193,1,.049],[-.094,1,.038],[.061,1,.015]
];
const xyz=(s,i)=>new T.Vector3().fromArray(s.p,i*3).multiplyScalar(1000);
const n=segments;
function ring(s,side,holes){
  const f=-.059*side;
  const nodes=profile.map(([dr,t,h])=>repeat(n,(i,r)=>{
    const a=r*tau,[x,z]=outline(a);
    const [X,Z]=outline(a-.0001),[U,V]=outline(a+.0001);
    const scale=dr/hypot(V-Z,U-X);
    const u=x+scale*(V-Z),v=z-scale*(U-X);
    const l=hypot(x,z),b=hypot(u,v);
    const rad=dr<0?b:l;
    const y=mix(back(rad),front(rad),t)+h;
    return [33*side+u*cos(f)+v*sin(f),y,v*cos(f)-u*sin(f),t,dr];
  }));
  const ids=nodes.map(()=>[]);
  const idx=(u,v)=>{
    v=(v+profile.length)%profile.length;u=(u+n)%n;
    return ids[v][u]??(ids[v][u]=s.add(...nodes[v][u]));
  };
  for(let v=0;v<profile.length;v++)for(let u=0;u<n;u++){
    if(holes.some(({l,r,b,t})=>v>=b&&v<t&&u>=l&&u<r))continue;
    s.quad(idx(u,v),idx(u,v+1),idx(u+1,v+1),idx(u+1,v));
  }
  return holes.map(({l,r,b,t})=>{
    const loop=[];
    for(let i=l;i<r;i++)loop.push(idx(i,b));
    for(let j=b;j<t;j++)loop.push(idx(r,j));
    for(let i=r;i>l;i--)loop.push(idx(i,t));
    for(let j=t;j>b;j--)loop.push(idx(l,j));
    return loop;
  });
}

// The frame mounts are rounded shoulders cut into the rolled profile.
// Terminate each in a flat, circular butt, with its normal in the
// direction of the tangent of the wire that continues from that face.
function neck(s,border,aim,axis,r){
  const p=border.map(i=>xyz(s,i)),o=p.reduce((v,a)=>v.add(a),new T.Vector3()).divideScalar(p.length);
  const z=new T.Vector3(0,0,1).addScaledVector(axis,-axis.z).normalize(),y=z.clone().cross(axis);
  const a=aim.clone().sub(o);
  const angles=p.map(q=>{
    const v=q.clone().sub(o);
    return Math.atan2(v.dot(y),v.dot(z));
  });
  const loops=[border];
  for(const f of [.13,.33,.55,.71,.895,1]){
    const h=f*(2-f);
    const row=angles.map((t,i)=>{
      const v=p[i].clone().sub(o).lerp(z.clone().multiplyScalar(r*cos(t)).addScaledVector(y,r*sin(t)),h);
      v.addScaledVector(a,f).add(o);
      return s.add(v.x,v.y,v.z,0,0);
    });
    loops.push(row);
  }
  join(s,loops);s.bridge(loops.at(-1),Array(border.length).fill(s.add(aim.x,aim.y,aim.z,0,0)));
}
export function mount(side,pad){
  const p=pad?[5.53*side,-2.793,-3.414]:[60.792*side,-.843,-6.292];
  const d=pad?[-.471*side,-.874,.126]:[side,0,0];
  return {o:new T.Vector3(...p),d:new T.Vector3(...d).normalize(),r:pad?.536:.748};
}

// Pair opposite holes by reflection. Rotate the transverse basis along
// the bow; keep a trace of its flattened feet before the round arch.
function bridge(s,L,R){
  const reflect=p=>new T.Vector3(-p.x,p.y,p.z);
  const lp=L.map(i=>xyz(s,i));
  const order=lp.map(p=>R.reduce((a,b)=>xyz(s,b).distanceToSquared(reflect(p))<
    xyz(s,a).distanceToSquared(reflect(p))?b:a));
  if(new Set(order).size!==L.length)throw Error('Bridge loops do not match');
  const base=lp.reduce((p,a)=>p.add(a),new T.Vector3()).multiplyScalar(1/L.length);
  const bend=[
    base,new T.Vector3(base.x+.753,base.y+.079,base.z-.322),
    new T.Vector3(-5.721,-.438,-9.58),new T.Vector3(-4.09,.206,-10.73),
    new T.Vector3(-2.186,.79,-11.794)
  ];
  const curve=new T.CatmullRomCurve3([...bend,new T.Vector3(0,1.043,-12.233),...bend.reverse().map(reflect)]);
  const basis=t=>{
    const d=curve.getTangent(t);
    const z=new T.Vector3(-d.z,0,d.x).normalize();
    return [z,z.clone().cross(d)];
  };
  const [Z,Y]=basis(0);
  const angles=lp.map(p=>{
    const d=p.clone().sub(base);
    return Math.atan2(d.dot(Y)/.849,d.dot(Z)/2.28);
  });
  const samples=[.009,.023,.041,.067,.096,...repeat(29,(i,t)=>.112+t*(.5-.112)),.5];
  const rows=[];
  for(const f of samples){
    const p=curve.getPoint(f),[z,y]=basis(f);
    const w=1.151-.149*Math.exp(-((f-.214)**2)*71);
    const t=Math.min(1,f/.112),r=1-(1-t)**3;
    const section=angles.map((a,i)=>{
      const q=p.clone().addScaledVector(z,w*Math.cos(a)).addScaledVector(y,w*.806*Math.sin(a));
      return lp[i].clone().addScaledVector(p.clone().sub(base),1).lerp(q,r);
    });
    rows.push(section);
  }
  const loops=[...rows,...rows.slice(0,-1).reverse().map(row=>row.map(reflect))];
  const ids=loops.map(line=>line.map(p=>s.add(p.x,p.y,p.z,0,0)));
  join(s,[L,...ids,order]);
}
export function rim(){
  const s=new Skin();
  let L,R;
  for(const side of [-1,1]){
    const centre=(inner,step)=>inner===(side<0)?n-step:n/2+step;
    const hole=(inner,step,x,b,t)=>({l:centre(inner,step)-x,r:centre(inner,step)+x,b,t});
    const [B,P,H]=ring(s,side,[hole(true,11,3,8,19),hole(true,3,2,5,10),hole(false,13,3,8,19)]);
    if(side<0)L=B;else R=B;
    for(const [kind,end] of [[true,P],[false,H]]){
      const {o,d,r}=mount(side,kind);
      neck(s,end,o,d,r);
    }
  }
  bridge(s,L,R);
  return soften(s.geometry());
}
