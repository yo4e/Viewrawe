import * as T from '../../vendor/three.module.js';
import {rnd,material,group,Skin,tau,repeat,mix,smooth,mesh} from '../forms.js';
import {soften,join} from '../mill.js';
import {V,lamina,leafMaterial} from './lamina.js';
const {sin,cos,exp,pow,sqrt,min,max,abs,PI}=Math;
export const well=8.838;

// A twisted sheaf. At the cut all the culms touch the same floor.
// Their slopes carry them against different parts of the rolled lip.
export const cuts=[
  // bearing, bottom radius, turn, throat radius, first spikelet, bend x/z, grain angle
  [.071,18.61,2.355,12.4,281,  17, -2,1.909],
  [.811,19.38,2.294,12.616,351,  16,  7,.743],
  [1.59,17.76,2.355,12.881,254, -12, 12,.188],
  [2.43,19.86,2.332,12.377,307, -29,  6,2.87],
  [3.24,18.79,2.293,12.645,340, -26, -7,2.261],
  [4.05,19.89,2.269,12.844,262,  -5,-16,1.356],
  [4.79,17.31,2.358,12.592,324,   8,-12,.412],
  [5.52,18.89,2.348,12.477,301,  25, -9,2.126],
  [.355, .67,1.11, 3.713,370,  -4,  8,1.036]
];
const at=(a,r,y)=>V(r*cos(a),y,r*sin(a));
export function route(row,seed){
  const [a,b,twist,r,H,bx,bz,roll]=row;
  const first=at(a+twist,b,well+.029),lip=at(a,r,174.3);
  const warp=V(bx,0,bz);
  const point=y=>{
    const t=(y-first.y)/(lip.y-first.y);
    const u=max(0.,(y-177.)/(H+54.-177.));
    const p=first.clone().lerp(lip,t).addScaledVector(warp,u*u);
    p.x+=.416*sin(t*PI)*sin(seed*7.166);
    p.z+=.594*sin(t*PI)*cos(seed*4.084);
    return p;
  };
  return {point,H,roll,a};
}

const headThickness=1.078;
function culm(g,m,layout,no,seed){
  const {H,point}=layout;
  const s=new Skin(),n=15,tone=[];
  const cut=well+.029,half=H-52.241-seed*18.3;
  const radius=1.421+seed*.18;
  const stops=[[cut,.914,-1.],[cut,.979,0],[cut+.049,1.,0],
    [cut+.671,1.,0],[47,1.,0],[87,1.,0],[104,1.,0],[108,1.,0],[112,1.,0],[116,1.,0],[125,1.,0],[149,1.,0],[163,1.,0],[175,1.,0],
    [181,1.,0]];
  for(let i=1;i<=max(0,Math.floor((half-184)/16.));i++)stops.push([181+16*i,1.,0]);
  for(const [dy,k,v] of [[-2.53,1.022,0],[-1.64,1.11,.355],[-.74,1.136,.791],[.28,1.191,1],
    [.942,1.149,.914],[1.831,1.078,.481],[2.19,1.02,.346],[2.64,1.,.133],[3.73,1.,0]])
    stops.push([half+dy,k,v]);
  for(let i=1;i<=5;i++)stops.push([mix(half+3.73,H+1,i/5),1.,0]);
  const rings=[];
  function layer(y,k,v){
    const p=point(y);
    const radiusAt=mix(radius,headThickness,(y-cut)/(H-cut))*k;
    rings.push(repeat(n,(_,u)=>{
      const a=tau*u;
      const w=radiusAt*(.987+.028*cos(3*a+y*.021)+.022*sin(2*a+seed)+.014*sin(7*a+.923));
      tone.push(cos(a),sin(a),seed);
      return s.add(p.x+cos(a)*w,y,p.z+sin(a)*w,y,v);
    }));
  }
  for(const [y,r,v] of stops)layer(y,r,v);
  for(const [y,r,v] of [[H+1,.488,-1],[H-2,.496,-1],[half+2,.54,-1],[half-2,.55,-1],
    [183,.62,-1],[125,.66,-1],[75,.64,-1],[cut,.65,-1]])layer(y,r,v);
  join(s,[...rings,rings[0]]);
  const geo=soften(s.geometry());
  geo.setAttribute('color',new T.Float32BufferAttribute(tone,3));
  const o=mesh(g,m,geo);o.name='Straw '+no;
  return o;
}

export function harvest(g,mat,rows=cuts){
  const m=material(mat,'straw','plain',0xc19a57,{vertexColors:true,roughness:.66});
  const awn=material(mat,'awn','plain',0xddb167,{roughness:.696});
  const husk=leafMaterial(mat,'glume',0xd4a967);
  const flag=leafMaterial(mat,"dryLeaf",0xbe8644);
  const sizes=[16,48,0,39,22,0,11,23,0];
  return rows.map((row,id)=>{
    const h=group(g,'Ear '+id),random=rnd(2467+id*4571),seed=random();
    const layout=route(row,seed);
    const stem=culm(h,m,layout,id,seed);
    const sleeve=sizes[id]?drySleeve(h,flag,layout,id,seed,sizes[id]):null;
    return {stem,h,layout,sleeve,...spike(h,m,awn,husk,layout,id,random)};
  });
}

// The central rachis has two ranks of nodes. Each node carries a small
// spikelet consisting here of two or three florets and two outer glumes.
function spike(g,straw,beard,husk,layout,id,random){
  const {point,H,roll}=layout;
  const n=19+Math.floor(random()*4),step=3.243+.134*random();
  const levels=repeat(n,i=>H+i*step+.28*random()+.387*sin(i*.287+roll*7.3)+3.832*(1.-exp(-.267*i)));
  const stalk=new Skin(),rings=[],colour=[];
  const pitch=(random()-.5)*.853;
  const tilt=1.078*random();
  function frame(y){
    const k=(y-H)/step;
    const a=roll+k*pitch/n+.079*sin(k*.731+tilt);
    const forward=point(y+.37).sub(point(y-.37)).normalize();
    const lateral=V().crossVectors(at(a,1,0),forward).normalize();
    const outward=V().crossVectors(forward,lateral).normalize();
    const centre=point(y).addScaledVector(outward,.264*cos(k*PI)*smooth(k));
    return {forward,lateral,outward,centre};
  }
  function course(y,r){
    const {forward,lateral,outward,centre}=frame(y);
    const station=(_,t)=>{
      const c=cos(t*tau),d=sin(t*tau);
      const p=centre.clone().addScaledVector(outward,c*r*.918).addScaledVector(lateral,d*r*1.129);
      colour.push(c,d,tilt);
      return stalk.add(p.x,p.y,p.z,y,.137);
    };
    rings.push(r?repeat(9,station):Array(9).fill(station(0,0)));
  }
  course(H-1.314,0);course(H-1.307,.697);course(H+.001,1.);
  const nodes=[],extra=[];
  const r3=rnd(563+id*119);
  for(const [i,y] of levels.entries()){
    const rank=i%2?-1:1,t=i/(n-1),size=.734+.277*sin(PI*t)**.737;
    const r=1.026-.4*t;
    if(i)course(y,r);
    if(i<n-1)course(y+step*.45,r*.791);
    const {forward,lateral,outward,centre}=frame(y);
    lateral.multiplyScalar(rank);outward.multiplyScalar(rank);
    const stem=centre.clone().addScaledVector(outward,.216);
    const halves=[];
    for(const sign of [-1,1]){
      const seed=random();
      const lift=9.86+1.733*seed+.413*sign+1.07*t*t;
      const width=(.968+.128*random())*size;
      const bend=(4.843+.91*random())*size*(1.04-.223*t*t);
      const splay=(3.102+random()*.811)*size;
      const tag=id+'.'+i+(sign<0?'-':'+');
      const along=t=>stem.clone().addScaledVector(forward,lift*t)
        .addScaledVector(lateral,sign*(.509+sin(1.484*t)*splay+.815*sin(3.04*t)*smooth(t*4.33)))
        .addScaledVector(outward,.192+bend*(t+.036*sin(3.116*t)));
      const k=seed+id*72+i*3+(sign<0?1:2);
      const side=V().copy(lateral).multiplyScalar(sign);
      const peak=1.-.136*t;
      const husks=floret(g,straw,husk,{k,tag,along,outward,lateral,forward,side,sign,width,peak});
      const length=10.347+19.18*random()+5.411*t;
      const tip=along(1);
      const line=V().copy(forward).addScaledVector(outward,.113+.176*random())
        .addScaledVector(side,.184+.068*random()).normalize();
      const awn=barb(g,beard,tag,seed,tip,along(.965),line,side,outward,length);
      halves.push({...husks,awn});
    }
    if(i>0&&t<.891&&r3()>.063){
      const seed=r3();
      const base=frame(y+1.93).centre;
      const along=t=>base.clone().addScaledVector(forward,9.338*t)
        .addScaledVector(lateral,.084*sin(2.81*t+seed*4.783))
        .addScaledVector(outward,.338+t*(5.251+.353*seed)*size);
      const lemma=floret(g,straw,null,{k:seed+id*72+i*3+3,tag:id+'.'+i+'c',along,outward,lateral,
        width:(.732+.093*seed)*size}).lemma;
      extra.push(lemma);
    }
    nodes.push(halves);
  }
  const tip=levels.at(-1);
  course(tip+1.46,.566);course(tip+4.88,.219);course(tip+7.44,.071);course(tip+7.471,0);
  join(stalk,rings);
  const geo=soften(stalk.geometry());
  geo.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  const axis=mesh(g,straw,geo);axis.name='Rachis '+id;
  return {axis,nodes,extra};
}

// Rounded lemma with a ridge; the glume folds around its outside.
// Keep the keel geometric so that its contour survives a grazing view.
function floret(g,m,husk,{k:label,tag,along,outward,lateral,forward,side,sign,width,peak}){
  const k=label%1;
  const kernel=new Skin(),colour=[];
  const r=t=>width*(.173+1.19*pow(max(0,sin(PI*pow(t,.796+.124*k))),.664+.193*k));
  const contour=(a,t)=>1.-.038*sin(3.*a+8.367*k+4.871*t)+.048*sin(8.316*t+6.828*k)+.147*pow(max(0,cos(a)),6)+.083*cos(3*a+.47)+.041*cos(a*5);
  const layers=[0,.041,.126,.209,.348,.49,.588,.714,.853,.948,.986,1];
  const rings=layers.map(t=>{
    const p=along(t),q=r(t);
    function node(_,u){
      const a=tau*u,b=q*contour(a,t);
      const v=p.clone().addScaledVector(outward,b*cos(a)).addScaledVector(lateral,b*sin(a)*1.097);
      colour.push(cos(a),sin(a),label);
      return kernel.add(v.x,v.y,v.z,t*11.,2.+t*.878);
    }
    return repeat(11,node);
  });
  function end(t){
    colour.push(0,0,label);
    return Array(11).fill(kernel.add(...along(t).toArray(),11*t,2.+t*.878));
  }
  join(kernel,[end(0),...rings,end(1)]);
  const geo=soften(kernel.geometry());
  geo.setAttribute('color',new T.Float32BufferAttribute(colour,3));
  const o=mesh(g,m,geo);o.name='Lemma '+tag;
  if(!husk)return {lemma:o};
  const leaf=lamina(label,peak);
  let prior;
  const steps=[0,.054,.133,.264,.423,.59,.753,.836,.914,.972,1];
  for(const t of steps){
    const f=t*(.693+.153*k);
    const center=along(f);
    const arc=pow(max(0,sin(t*PI)),.524+.134*k);
    const curl=.145*sin(3.7*t+8.07*k)+.068*cos(13.*t+7.*k);
    function vertex(u){
      const a=sign*(.846+.136*sin(k*12.75+3.45*t))+u*arc*(1.399+.171*k)+curl*t;
      const normal=outward.clone().multiplyScalar(cos(a)).addScaledVector(lateral,sin(a));
      const edge=pow(abs(u),2.521);
      const keel=pow(max(.0,cos((u+.092)*1.463)),8);
      const waver=.084*sin(12.63*t+11.43*k+3.926*u)*edge;
      const d=(r(f)*1.193+.137*arc+.172*keel*arc+(.099+waver)*edge*arc)*smooth(.463+5.*t);
      const v=center.clone().addScaledVector(normal,d)
        .addScaledVector(side,t**4*(.571+.418*k)).addScaledVector(forward,-.51*edge*arc*arc);
      v.addScaledVector(outward,t**4*.313);
      v.addScaledVector(forward,arc*(.242*u*sin(4.9*k)+.334*keel*t)+t**8*(.414+.851*k));
      return leaf.pair(v,normal,.083+.033*keel,u,t);
    }
    const row=t===0||t===1?Array(9).fill(vertex(0)):repeat(9,i=>vertex((i-4)/4));
    if(prior){
      for(let j=0;j<8;j++)leaf.face(prior[j],row[j],row[j+1],prior[j+1]);
      leaf.edge(prior[0],row[0]);leaf.edge(row[8],prior[8]);
    }
    prior=row;
  }
  return {lemma:o,glume:leaf.finish(g,husk,'Glume '+tag)};
}
function barb(g,m,tag,k,tip,base,d,side,outward,L){
  const s=new Skin(),n=6,across=V().crossVectors(d,side).normalize();
  const unit=V().crossVectors(across,d);
  const rings=[];
  const at=t=>t<0?base:tip.clone().addScaledVector(d,L*t).addScaledVector(side,-t*t*L*.045).addScaledVector(outward,1.916*(1.-exp(-.359*t*L)));
  function layer(t,r){
    const p=at(t);
    const add=(_,u)=>{
      const q=p.clone().addScaledVector(across,r*cos(tau*u)).addScaledVector(unit,r*sin(tau*u)*.786);
      return s.add(q.x,q.y,q.z,t,k);
    };
    rings.push(r?repeat(n,add):Array(n).fill(add(0,0)));
  }
  layer(-1,0);layer(-1,.081);layer(0,.128);layer(.031,.171);
  layer(.081,.139);layer(.165,.129);layer(.312,.109);layer(.501,.093);layer(.71,.071);layer(.91,.047);layer(1,0);
  join(s,rings);
  const o=mesh(g,m,soften(s.geometry()));o.name='Awn '+tag;
  return o;
}

// Dry remnants of the flag leaf, torn at different heights. At the
// base both edges enfold the culm, then open out and twist as they dry.
function drySleeve(g,m,layout,no,seed,L){
  const {point,H,a}=layout;
  const node=H-52.241-seed*18.3;
  const A=at(a,1,0),B=at(a+PI/2,1,0);
  const leaf=lamina(seed,.664);
  const curve=no===3||no===1;
  const tilt=(seed-.5)*1.461;
  const n=11;
  const path=t=>{
    const y=node-.927+L*(t-(curve?.858:.063)*t**3);
    return point(y).addScaledVector(A,(curve?.543:.199)*L*t*t)
      .addScaledVector(B,.164*L*(seed-.37)*sin(t*4.04)*t);
  };
  let previous;
  for(const t of [0,.026,.063,.117,.16,.208,.261,.333,.395,.454,
    .526,.581,.649,.701,.763,.812,.871,.921,.966,.988,1]){
    const p=path(t),pitch=tilt*t+.843*t*t;
    const tangent=path(t+.0001).sub(path(t-.0001)).normalize();
    const radial=V().crossVectors(tangent,B).normalize();
    const across=V().crossVectors(radial,tangent);
    function vertex(u){
      const width=1.-.37*smooth((t-.094)/.234)-.421*smooth((t-.74)/.26);
      const phi=pitch+u*width*1.973;
      const N=radial.clone().multiplyScalar(cos(phi)).addScaledVector(across,sin(phi));
      const q=p.clone().addScaledVector(N,1.027+.471*smooth(t*12.)+.061*sin(u*8.+t*7.11));
      q.addScaledVector(tangent,.167*sin(5.731*u+2.32*seed)*smooth(t*6.));
      const nick=.61*exp(-((u-.2)**2)*33.)+.266*(1.-abs(u));
      q.addScaledVector(tangent,-nick*L*.037*smooth((t-.901)/.097));
      return leaf.pair(q,N,.066+.036*(1.-t),u,t);
    }
    const row=repeat(n,(_,u)=>vertex(2.*u*n/(n-1)-1));
    if(previous){
      for(let i=0;i<n-1;i++)leaf.face(previous[i],row[i],row[i+1],previous[i+1]);
      leaf.edge(previous[0],row[0]);leaf.edge(row.at(-1),previous.at(-1));
    }else for(let i=0;i<n-1;i++)leaf.edge(row[i+1],row[i]);
    if(t===1)for(let i=0;i<n-1;i++)leaf.edge(row[i],row[i+1]);
    previous=row;
  }
  return leaf.finish(g,m,'Flag '+no);
}
