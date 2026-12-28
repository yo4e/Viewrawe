// Traditional cased glass and spun brass. The shade tilts around the two
// pivots and the pull falls vertically from its switch in the tilted socket.
import * as T from '../../vendor/three.module.js';
import {group,turn,mesh,material,Skin,tau,repeat,mix,smooth} from '../forms.js';
import {strand,plate,soften,cap,relax,join} from '../mill.js';
import {slottedScrew} from './brasses.js';
const {sin,cos,abs,PI}=Math;

export function brassSet(mat){
  const brass=material(mat,'brass','metal',0xd6a65e,{metalness:.85,roughness:.32},0x976536);
  const clean=material(mat,'gilt','metal',0xe4b96c,{metalness:.91,roughness:.259},0xac7137);
  const aged=material(mat,'bronze','metal',0x9a6435,{metalness:.741,roughness:.419},0x724528);
  const brown=material(mat,'bronze','metal',0x593821,{metalness:.61,roughness:.451},0x3f2c24);
  return {brass,aged,clean,brown};
}
function spun(parent,mat,rows,n=72,x=0,y=0,z=0,fn){
  const surface=turn(rows,n,(r,h,a,b=0)=>{
    const d=fn?fn(r,h,a,b):r;
    return [d*cos(a),h,d*sin(a),b,r];
  });
  return mesh(parent,mat,soften(surface),x,y,z);
}
function mould(g,m,y,r,h=2,n=56){
  const b=Math.min(h*.48,.75);
  return spun(g,m,[[0,0],[r-b,0],[r-.33*b,.18*b],[r,.84*b],[r,h-b*.84],
    [r-.33*b,h-.18*b],[r-b,h],[0,h]],n,0,y);
}

const exitAngle=7*PI/6,exitHeight=8.34;
function skirt(profile){
  const s=new Skin(),n=132,j0=3,j1=25,span=3;
  // Mark the whole meridian of the pressed foot in mm. Tool marks
  // follow it through a step or a recess, including a vertical return.
  let distance=0;
  const rows=profile.map(([r,y,b=0],j)=>{
    if(j)distance+=Math.hypot(r-profile[j-1][0],y-profile[j-1][1]);
    if(!r)return Array(n).fill(s.add(0,y,0,b,distance));
    return repeat(n,(i,t)=>{
      const q=cos(tau*t),v=sin(tau*t);
      if(j>j0&&j<j1&&Math.min(i,n-i)<span)return -1;
      return s.add(r*q,y,r*v,b,distance);
    });
  });
  for(let j=1;j<rows.length;j++){
    for(let i=0;i<n;i++){
      if(j>j0&&j<=j1&&(i<span||i>=n-span))continue;
      const k=(i+1)%n;
      s.quad(rows[j-1][i],rows[j][i],rows[j][k],rows[j-1][k]);
    }
  }
  const loop=[];
  for(let i=-span;i<span;i++)loop.push(rows[j0][(i+n)%n]);
  for(let j=j0;j<j1;j++)loop.push(rows[j][span]);
  for(let i=span;i>-span;i--)loop.push(rows[j1][(i+n)%n]);
  for(let j=j1;j>j0;j--)loop.push(rows[j][n-span]);
  // A pressed seat straddles the two beads at the back of the casting.
  // The recess is part of the actual shadow surface.
  const hole=[
    [77.78,5.58,.28],[77.78,4.67,.08],[77.75,4.52,.11],[77.56,4.38,.36],
    [77.22,4.345,.62],[68.56,4.345,.89],[68.29,4.16,.92]
  ].map(([x,r,d])=>repeat(48,(_,t)=>
    s.add(x,exitHeight+r*cos(t*tau),r*sin(t*tau),d,x)));
  const start=s.index.length;
  cap(s,loop,[hole[0]],0);
  relax(s,start,0);
  join(s,hole,true);
  cap(s,hole.at(-1),[],0);
  return soften(s.geometry()).rotateY(-exitAngle);
}

function base(g,mat,metal){
  const {brass,aged,clean,brown}=metal;
  const felt=mat('cloth',0x222620,{roughness:.96});
  spun(g,felt,[[0,0],[70.9,0],[71.72,.21],[72,.73],[72,2.36],[0,2.36]],96);
  // One continuous profile, including the two turned beads, narrow
  // patinated recesses, foot, throat and rounded cast spindle.
  const rows=[
    [0,2.24],[72,2.24],[73,2.33,.7],[74,2.53,.42],[75.33,2.82],
    [76.68,3.43],[77.62,4.11],[78,4.91],[78.08,5.44],[78.04,6.12],
    [77.84,6.49],[77.55,6.73],[77.16,6.81],[76.89,6.97,.47],[76.85,7.37,.85],
    [76.93,7.58,.59],[77.32,7.72],[77.69,8.13],[77.81,8.76],[77.62,9.45],
    [77.24,10.02],[76.28,10.89],[74.72,11.76],[72.81,12.57],[72.24,13.2,.4],
    [72.08,14.49,.74],[72.23,14.88],[72.48,15.23],[72.55,15.71],
    [72.45,16.12],[72.16,16.41],[71.67,16.62],[70.91,16.69],[70.46,16.94,.58],
    [70.27,17.48,.29],[69.9,18.19],[69.42,18.79],[68.69,19.16],[67.74,19.39],
    [66.79,19.4,.33],[66.53,19.25,.88],[66.29,19.13,.81],[66.04,19.35],
    [65.64,19.51],[63.97,19.71],[61.71,20.11],[59.17,20.8],[57.69,21.31],
    [55.81,22.22],[53.12,23.44],[52.69,23.56,.22],[52.03,23.55,.86],
    [51.76,23.72,.36],[51.54,24.08],[51.07,24.45],[50.57,24.74],
    [48,25.93],[45,27.08],[42,28.02],[39,28.7],[36,29.23],[33,29.79],[31,30.31],
    [29.68,30.96],[28.63,31.69],[27.64,32.76],[27.04,34.15],[26.58,34.86,.42],
    [25.96,35,.78],[25.43,35.08,.7],[24.56,35.36],[24.11,35.6],[23.66,36.38],
    [23.51,37.61],[23.31,38.27,.23],[23,38.45,.54],[0,38.45]
  ];
  mesh(g,brass,skirt(rows)).name='Spinning';
  mould(g,clean,38.45,24,2.31);
  spun(g,aged,[
    [0,40.76],[23.21,40.76,.5],[23.79,41.17],[24.11,41.82],[24.14,42.36],
    [23.88,43.09],[23.26,43.81],[21.66,44.55],[18.21,45.81],[17.19,46.45,.48],
    [16.79,47.81,.61],[16.88,48.67],[17.56,50.84],[18.91,54],[19.49,57.09],
    [19.78,60.51],[19.37,64.47],[18.43,67.45],[16.51,70.95],[12.46,75.07],
    [11,77],[10.45,78.5],[10.28,81],[0,81]
  ],96,0,0,0,(r,y,a)=>r+.49*smooth((y-47)/8)*(1-smooth((y-72)/7))*cos(12*a));
  mould(g,clean,81,13.81,3.9);
  const staff=[[0,84.9],[12.71,84.9],[12.7,85.36],[11.22,86.69],[10.56,88.25],
    [10.29,90.18],[10.58,90.67],[11.44,91.07],[11.52,92.29],
    [10.84,92.99],[9.68,93.47],[9.17,94.19]];
  for(let i=0;i<=13;i++)staff.push([9.14,94.88+i*6.2]);
  staff.push([9.19,176],[9.4,176.46],[11.28,176.93],[11.66,177.51],[11.71,178.39],
    [11.36,179.15],[10.69,179.31],[10.48,180.15],[11.35,182.59],[13.14,184.95],
    [13.84,185.61],[13.93,187.41],[0,187.41]);
  spun(g,brass,staff,96,0,0,0,(r,y,a)=>r-.618*smooth((y-94)/3.2)*(1-smooth((y-172)/3.9))*(.5+.5*cos(16*a))**2);
  mould(g,clean,187.41,14.29,2.17);
  spun(g,aged,[
    [0,189.58],[13.16,189.58],[15.08,190.68],[16.09,191.89],[16.28,193.26],
    [16.04,194.91],[15.01,196.09],[13.07,197.64],[12.34,198.91],[12,201.28],
    [12,204.87],[12.61,207.19],[14.72,210.26],[17.59,214.19],[18.78,218.03],
    [19,222],[18.52,226.1],[17.46,229.91],[14.38,233.33],[10.22,235.82],
    [7.75,236.96],[7.13,238.19],[0,238.19]
  ],72);
  mould(g,brown,238.19,7.74,1.93);
  mould(g,clean,240.12,8.54,2.87);
}


// Joined interior and exterior including the rolled lip. Top and bottom
// caps are single poles, not stacks of coplanar end discs.
export function glass(){
  const s=new Skin(),n=176;
  const profile=[
    [54.36,0,0,0],[54.34,48,3,0],[54.18,77,6,0],[53.55,90,11,0],
    [52.4,98,17,0],[50.76,104,23,0],[48.21,109,29,0],[44.65,113,35,0],
    [40.21,116,41,0],[34.32,118,47,0],[26.83,119,52.6,0],[18.42,120,56.9,0],
    [7.5,120.56,60.08,0],[-2.7,120.88,62.1,0],[-12,120.83,63.21,0],
    [-22,120.57,63.64,0],[-30,120.8,64.1,0],[-35,121.28,64.6,0],
    [-39,121.87,65.1,0],[-42,122.04,65.38,0],[-44.15,122.14,65.5,0],
    [-45.37,122.31,65.67,.06],[-46.12,122.8,66.1,.61],[-46.73,123.64,66.91,.97],
    [-47.05,124.91,68.11,1],[-47.12,126.36,69.48,1],[-46.83,127.56,70.61,1],
    [-46.27,128.49,71.42,1],[-45.37,128.99,71.89,1],[-44.31,129.11,72.04,1],
    [-43.1,128.97,71.89,1],[-41.26,128.51,71.46,1],[-39.2,127.89,70.92,1],
    [-36.41,127.22,70.14,1],[-33.57,126.72,69.68,1],[-30,126.56,69.47,1],
    [-23,126.58,69.19,1],[-14,126.84,68.58,1],[-4,126.92,67.61,1],
    [6.2,126.66,66.19,1],[14,126.11,64.28,1],[22,125.57,61.65,1],
    [28.54,124.61,58.78,1],[34.47,123.16,55.51,1],[39.62,121.89,51.94,1],
    [44.34,120,47.66,1],[48.81,117.87,42.42,1],[52.74,114.66,36.37,1],
    [55.85,111.11,30.07,1],[58.03,107.29,24.21,1],[59.54,102.99,18.28,1],
    [60.54,98.14,12.46,1],[61.06,89.58,7.34,1],[61.25,76,4,1],
    [61.29,47,2.66,1],[61.3,0,0,1]
  ];
  // Two turned pivots go through the end walls. Retain the original
  // superellipse grid outside each seat, then transition to circles
  // around the local X axis. No cap under the shaft.
  const cuts=[[11,15],[36,41]],span=9;
  const offset=i=>Math.abs((i+3*n/4)%(n/2)-n/4);
  const grid=profile.map(([y,A,B,green],j)=>{
    if(A===0)return Array(n).fill(s.add(0,y,0,green,y));
    return repeat(n,(i,t)=>{
      if(cuts.some(([a,b])=>j>a&&j<b)&&offset(i)<span)return -1;
      const a=tau*t,u=cos(a),v=sin(a);
      const r=1/(abs(u)**3.77+abs(v)**3.77)**(1/3.77);
      const w=smooth(B/31);
      const ripple=w*(.174*cos(4*a+.028*y)+.082*sin(9*a+.036*y)+.078*cos(15*a-.047*y));
      const lift=w*(.188*sin(5*a+.033*y)+.075*sin(8*a-.021*y));
      return s.add((A+ripple)*u*r,y+lift,(B+ripple)*v*r,green,y);
    });
  });
  for(let j=1;j<grid.length;j++){
    for(let i=0;i<n;i++){
      if(cuts.some(([a,b])=>j>a&&j<=b)&&offset(i+.5)<span)continue;
      const k=(i+1)%n;
      s.quad(grid[j-1][i],grid[j][i],grid[j][k],grid[j-1][k]);
    }
  }
  for(const sign of [-1,1]){
    const id=(j,i)=>grid[j][(n+(sign===1?0:n/2)+i)%n];
    const seats=[
      [120.78,14.34,0],[120.78,11.24,0],[120.78,6.44,0],
      [120.83,6.17,0],[120.99,5.99,.03],[121.29,5.92,.11],
      [123.4,5.92,.27],[126.35,5.92,.88],[126.63,6.02,.96],
      [126.77,6.21,1],[126.82,6.56,1],[126.82,11.42,1],[126.82,14.34,1]
    ].map(([x,r,color])=>repeat(48,(_,t)=>{
      const y=r*cos(tau*t);
      return s.add(sign*x,y,sign*r*sin(tau*t),color,y);
    }));
    join(s,seats);
    for(const [index,[a,b]] of cuts.entries()){
      const loop=[];
      for(let i=-span;i<span;i++)loop.push(id(a,i));
      for(let j=a;j<b;j++)loop.push(id(j,span));
      for(let i=span;i>-span;i--)loop.push(id(b,i));
      for(let j=b;j>a;j--)loop.push(id(j,-span));
      const start=s.index.length;
      cap(s,loop,[seats.at(index===0?0:-1)],0,sign*(index===0?-1:1));
      relax(s,start,0);
    }
  }
  return soften(s.geometry());
}

// Closed profile around a through axle. Height measured from the centre
// of the bulb. Chamfers are real geometry, including the inner bore.
function annulus(g,m,name,profile,n=48){
  const s=new Skin();
  const rows=profile.map(([r,h,b=0])=>repeat(n,(_,t)=>
    s.add(r*cos(t*tau),h,r*sin(t*tau),b,r)));
  join(s,rows);s.bridge(rows.at(-1),rows[0]);
  const o=mesh(g,m,soften(s.geometry()));
  o.name=name;
  return o;
}
function axles(g,metal,mat){
  const fibre=mat('plain',0x3d261b,{roughness:.77});
  for(const d of [-1,1]){
    const bearing=group(g,'Bearing',0,333,3);
    bearing.rotation.z=-d*PI/2;
    // Flat pressed-fibre washers protect the blown glass during tilt.
    // Clearance to each glass seat is 0.003 mm.
    for(const h of [119.297,126.823]){
      annulus(bearing,fibre,'Fibre washer',[
        [5.51,h],[11.84,h],[12.12,h+.07],[12.25,h+.26],[12.32,h+.56],
        [12.27,h+1.23],[12.15,h+1.39],[11.96,h+1.48],[5.46,h+1.48],
        [5.394,h+1.39],[5.394,h+.19]]);
    }
    spun(bearing,metal.brown,[[0,119.296],[5.339,119.296],[5.339,128.305],[0,128.305]],40).name='Pivot';
    annulus(bearing,metal.aged,'Inside backing',[
      [4.26,117.01,.67],[9.01,117.01],[10.99,117.23],[11.84,117.58],
      [12.28,118.08],[12.38,118.67],[12.32,119.01],[12.11,119.295],
      [4.76,119.295,.92],[4.26,119.1,.62]]);
    if(d<0){
      spun(bearing,metal.clean,[
        [0,110.7],[2.04,110.83],[4.01,111.29],[5.64,112.19],[6.36,113.14],
        [6.49,113.9],[6.49,114.21],[6.31,114.58],[6.17,114.8,.11],[6.24,115.16,.42],
        [7.94,115.31],[8.32,115.58],[8.38,116.41],[8.21,116.97],[7.94,117.005],[0,117.005]],52);
    }
  }
}

function hardware(g,metal){
  const {brass,clean,aged,brown}=metal;
  for(const sign of [-1,1]){
    strand(g,brass,5.57,[[16.7*sign,222,0],[40*sign,222,0],[72*sign,222,0],
      [95*sign,222.7,0],[110*sign,225,0],[124*sign,231.94,.31],[133*sign,241,.66],
      [141*sign,255.1,1.12],[144.86*sign,274,2.02],[145*sign,303.15,3],[145*sign,333,3]],72,20);
    const near=group(g,'Socket neck',sign*17.32,222,0);
    near.rotation.z=-sign*Math.PI/2;
    spun(near,aged,[[0,-1.26],[8.24,-1.26],[8.19,1.5],[7.68,1.86],[7.54,3.29],[6.8,4.27],[6.17,5.6],[0,5.6]],36);
    const socket=group(g,'Tilt screw',sign*145,333,3);
    socket.rotation.z=-sign*Math.PI/2;
    socket.rotation.x=sign*.51;
    spun(socket,brass,[[0,-16.694],[12.44,-16.694],[12.95,-16.52],[13.19,-16.24],[13.28,-15.72],
      [13.06,-15.18],[12.66,-14.7],[10.02,-13.51],[9.1,-12],[8.95,-10.88],[9.27,-10],[11.1,-8.8],
      [12.8,-8.35],[13.76,-7.39],[13.97,-6.19],[13.97,.89],[13.82,1.85],
      [12.57,2.71],[11.9,2.91],[0,2.91]],52);
    // A knurled collar and recessed screw. The groove is cut into the face
    // by two halves with polished shoulders and a dark screwdriver slot.
    spun(socket,clean,[[0,2.91],[10.48,2.91],[10.94,3.42],[10.94,6.71],
      [10.4,7.37],[9.89,7.59],[7.34,7.63],[0,7.63]],112,0,0,0,(r,h,a)=>
      r+(h>3&&h<7?.224*cos(56*a):0));
    mould(socket,brown,7.63,7.02,.56,48);
    const q=group(socket,'Nut',0,8.19,0,.57);
    for(const d of [-1,1]){
      const s=new Skin();
      const rings=[];
      for(const [y,r] of [[0,6.54],[1.53,6.54],[1.99,6.25],[2.19,5.77]]){
        const a=Math.asin(.713/r);
        const row=repeat(25,i=>{
          const t=a+(Math.PI-2*a)*i/24;
          return s.add(d*r*cos(t),y,d*r*sin(t));
        });
        rings.push(row);
      }
      for(let j=1;j<rings.length;j++)s.bridge(rings[j-1],rings[j]);
      const last=rings.at(-1),first=rings[0];
      for(let k=2;k<last.length;k++){
        s.index.push(last[0],last[k],last[k-1],first[0],first[k-1],first[k]);
      }
      mesh(q,aged,soften(s.geometry()));
    }
    const shank=group(g,'Collar',145*sign,312,3);
    mould(shank,aged,0,6.73,5.82,36);
    mould(shank,clean,5.82,7.44,2.06,36);
  }
}

function chain(g,metal){
  const {aged,clean,brass,brown}=metal;
  const x=104,y=298,z=20.1;
  strand(g,brown,3.95,[[104,320,8],[104,312,15],[104,305,19.3],[104,y,z]],12,14);
  const line=group(g,'Pull chain',x,y,z);
  mould(line,clean,-3.14,4.77,3.14,28);
  mould(line,aged,-5.37,3.67,2.23,24);
  const count=26,spacing=5.12;
  // Pressed beads with a pierced seat around each link.
  const bead=turn([[0,-2],[.63,-2],[1.22,-1.68],[1.79,-1.02],
    [2.01,-.31],[1.96,.5],[1.69,1.16],[1.22,1.66],[.61,1.97],[0,1.97]],18);
  for(let k=0;k<count;k++){
    const cy=-8.86-k*spacing;
    const ball=mesh(line,k%7?clean:brass,bead,0,cy,0);
    ball.rotation.y=k*1.618;
    // A short link needs samples in free space between the beads.
    // An end-only cylinder would interpolate two occluded endpoints.
    const span=k===0?3.62:1.55;
    spun(line,aged,[[0,0],[.44,0],[.49,.16],[.49,.29],[.385,.41],
      [.362,span*.5],[.378,span-.36],[.48,span-.22],[.48,span],[0,span]],10,0,cy+1.81);

  }
  const lower=-8.86-(count-1)*spacing;
  spun(line,aged,[[0,0],[1.06,0],[1.09,.31],[.81,.73],[.54,.97],[.47,2.27],[.416,3.39],[.601,3.71],[.64,4.5],[0,4.5]],14,0,lower-6.21);
  spun(line,brass,[
    [0,0],[1.38,.12],[2.77,.63],[4.1,1.47],[5.34,2.92],[5.97,4.76],[6.18,6.71],
    [5.91,8.38],[5.03,10.26],[4.06,11.81],[3.48,13.42],[3.25,15.07],
    [3.29,16.5],[3.7,17.29],[4.15,18.26],[4.11,19.46],[3.74,20.29],[3.38,20.58],
    [2.34,20.88],[2.23,21.7],[0,21.7]
  ],40,0,lower-27.62);
  mould(line,clean,lower-11.07,3.98,1.11,32);
}

function flex(g,mat){
  const resin=material(mat,'bakelite','plain',0x231e1b,{roughness:.47});
  const braid=material(mat,'braid','plain',0x3f2c1f,{roughness:.79});
  const end=group(g,'Cable bush',0,exitHeight,0,-exitAngle);
  end.rotation.z=-PI/2;
  annulus(end,resin,'Grommet',[
    [2.95,69],[4.13,69],[4.29,69.21],[4.29,77.785],
    [5.14,77.785],[5.38,77.93],[5.48,78.27],[5.51,78.72],
    [5.48,79.31],[5.32,79.62],[5.03,79.91],[4.76,79.95],
    [4.42,80.17],[4.11,80.72],[3.86,81.74],[3.79,82.32],
    [3.62,82.73],[3.33,82.96],[3.07,82.98],[2.928,82.81],[2.91,82.51]]);
  const rubber=material(mat,'bakelite','plain',0x312620,{roughness:.437});
  const trim=brassSet(mat);
  const h0=-491.674; // local +Z out from a skirting face at -1911.68
  const outlet=group(g,'Outlet',20,-698,h0);
  outlet.rotation.x=PI*.5;
  plate(outlet,trim.brown,0,0,0,82,7.27,79,6.7,.87).name='Outlet plate';
  annulus(outlet,trim.aged,'Bezel',[
    [16.09,7.272],[27.25,7.272],[28.69,7.38],[29.53,7.94],[30.18,8.65],
    [30.31,9.23],[30.18,9.82],[29.83,10.31],[29.12,10.87],[28.04,11.12],
    [27.51,11.08,.78],[27.35,11.48],[27.09,11.81],[26.74,12.07],
    [26.21,12.18],[18.52,12.18],[18.33,12.09],[18.31,11.64,.66],
    [16.22,11.61,.77],[16.09,11.33,.87]],64);
  spun(outlet,rubber,[
    [0,7.28],[15.84,7.28],[15.92,9.23],[15.92,12.4],[17.97,12.4],
    [18.19,12.52],[18.51,12.98],[18.66,14.82],[18.41,15.12],
    [17.87,15.36],[17.76,16.12],[17.93,16.24],[18.12,16.89],
    [17.94,23.68],[17.72,29.92],[17.38,32.48],[16.88,34.29],
    [15.97,35.96],[14.38,37.55],[12.62,38.76],[10.49,39.46],
    [9.22,39.48],[8.81,39.65],[8.29,40.1],[7.73,40.64],[7.3,41.6],[0,41.6]
  ],80,0,0,0,(r,h,a)=>r-.646*smooth((h-16)/3)*smooth((36-h)/4)*(.5+.5*cos(16*a))**2
  ).name='Plug';
  const grip=[[2.99,41.61],[6.86,41.61]];
  for(let i=0;i<7;i++){
    const r=6.61-i*.375,h=41.82+i*1.76;
    grip.push([r,h],[r,h+.72],[r-.16,h+.95],[r-.61,h+1.12],[r-.68,h+1.31],[r-.57,h+1.52]);
  }
  grip.push([3.51,54.37],[3.15,54.37],[2.965,54.22],[2.933,54.01]);
  annulus(outlet,rubber,'Strain relief',grip,36);
  for(const sign of [-1,1]){
    const screw=slottedScrew(outlet,{pin:trim.clean},sign*32,7.42,sign*31,sign*.48,2.25);
    screw.rotation.order='XZY';screw.rotation.x=-PI/2;
  }
  const radial=r=>[r*cos(exitAngle),exitHeight,r*sin(exitAngle)];
  // Bend gently over the bullnose, come to rest in the floorboard
  // trough, then return to the plug coaxially through its relief.
  const tube=strand(g,braid,2.84,[
    radial(68.35),radial(76),radial(85),radial(91),
    [-91,6.1,-51.4],[-110,3.41,-55.9],[-124,2.907,-56.38],[-137,2.86,-54.2],
    [-157,2.917,-42],[-174,2.9,-23],[-181,2.879,-15.8],
    [-187,2.17,-9.49],[-192,-.29,-4.6],[-196,-6.41,.32],[-198,-13.2,2.67],[-199,-32,4],
    [-203,-165,11],[-197,-329,5],[-186,-547,-31],[-184,-705,-88],
    [-188,-742,-117],[-191,-758,-135],[-191.6,-764.42,-150],
    [-189,-766.69,-166],[-182,-766.926,-203],[-154,-767,-312],[-113,-766.96,-361],
    [-79,-766.888,-377],[-53,-766.737,-386],[-21,-763,-393.97],
    [3,-752,-396],[15,-730,-400],[19,-709,-409],[20,-698.93,-419],
    [20,-698,-427.2],[20,-698,-437],[20,-698,h0+41.65]
  ],512,20);
  const a=tube.geometry.attributes,p=a.position;
  let distance=0;
  for(let j=0;j<=512;j++){
    const i=j*21,k=i-21;
    if(j)distance+=1000*Math.hypot(p.getX(i)-p.getX(k),p.getY(i)-p.getY(k),p.getZ(i)-p.getZ(k));
    for(let t=0;t<=20;t++)a.uv.setX(i+t,distance);
  }
}
function holder(shade,mat){
  const socket=group(shade,'Lampholder',0,0,0);
  socket.rotation.z=-PI/2;
  const {brass,clean,aged,brown}=brassSet(mat);
  const nickel=material(mat,'gilt','metal',0xc6b9a1,{metalness:.923,roughness:.268},0x8f816f);
  const porcelain=material(mat,'bakelite','plain',0x321f16,{roughness:.263});
  // A turned plug enters the backing ring. A dark flared recess
  // separates the porcelain insulator from the moving brass shell.
  spun(socket,aged,[
    [0,98.79],[19.04,98.79,.77],[19.45,99.05],[19.87,99.68],
    [20.19,100.48],[20.24,103.47],[20.13,103.92],[19.99,104.13],
    [19.92,104.32,.73],[19.84,104.68,.88],[19.99,104.89,.31],[20.14,105.18],
    [20.17,106.77],[19.98,108.84],[19.28,110.72],[18.34,112.24],
    [16.9,113.39],[14.85,114.28],[12.11,114.79],[9.57,115.16],
    [8.38,115.34],[8.19,115.64],[8.17,116.82],[7.98,117.005],[0,117.005]
  ],64).name='Switch body';
  annulus(socket,clean,'Shell bead',[
    [20.25,100.58],[20.45,100.58],[20.88,100.75],[21.03,100.98],
    [21.08,102.42],[20.96,102.81],[20.61,102.99],[20.25,103.01]],64);
  // Four rounded moulded ribs. The inside is a single continuous bore.
  const ribs=[[13.99,76.55],[16.97,76.55],[17.49,76.66],[18.07,77.02],
    [18.44,77.52],[18.54,78.25],[18.46,78.73],[18.12,79.37],[17.66,79.82]];
  for(let i=0;i<4;i++){
    const y=80.38+i*4.44;
    ribs.push([17.41,y],[17.41,y+.84],[17.79,y+1.21],[18.28,y+1.67],
      [18.41,y+2.03],[18.4,y+2.65],[18.29,y+2.97],[17.95,y+3.59],[17.58,y+3.94]);
  }
  ribs.push([17.47,98.32],[17.42,98.788],[13.65,98.788],[13.43,98.53],
    [13.43,77.27],[13.53,76.94],[13.71,76.68]);
  annulus(socket,porcelain,'Socket bore',ribs,64);
  annulus(socket,brass,'Throat lip',[
    [13.181,77.13],[13.351,77.13],[13.42,77.42],[13.42,94.46],[13.184,94.46]],64);
  spun(socket,brown,[[0,94.47],[13.42,94.47,.82],[13.42,98.78],[0,98.78]],64);
  // One spiral, fading into rolled edges, not a stack of flat rings.
  const thread=[[0,67.09],[11.32,67.09],[11.79,67.17],[12.18,67.44]];
  for(let j=0;j<78;j++)thread.push([12.284,67.705+.256*j,.42]);
  thread.push([12.13,87.62],[11.94,87.91],[10.96,88.13],[0,88.13]);
  spun(socket,nickel,thread,64,0,0,0,(r,h,a,k)=>{
    const phase=tau*(h-67.62)/3.63-a+.96;
    return r+(k?.733*smooth((h-67.7)/.84)*smooth((87.45-h)/1.31)*cos(phase):0);
  }).name='Screw shell';
  annulus(socket,nickel,'Rolled seal',[
    [10.55,65.06],[11.13,65.06],[11.67,65.21],[12.19,65.63],[12.41,66.11],
    [12.36,66.51],[12.13,66.9],[11.78,67.087],[10.55,67.087]],64);
  const filament=material(mat,'bulb','plain',0xfff0cd,{emissive:0xffdea3,emissiveIntensity:6.76,roughness:.29});
  filament.userData.bulb=true;
  spun(socket,filament,[
    [0,-87],[3.5,-86.91],[6,-86.54],[8,-86.11],[10,-85.48],[11.85,-84.62],
    [13.5,-83.61],[15.01,-82.29],[15.82,-81.19],[16.57,-79.93],[17.14,-78.44],
    [17.58,-76.96],[17.88,-75.26],[18,-72],[18,47],[17.91,51],[17.59,54],[17.14,55.27],
    [16.24,57],[14.91,58.71],[13.2,60.49],[11.72,62.03],[10.9,63.2],
    [10.53,64.5],[10.48,65.23],[10.48,67.085],[0,67.085]
  ],72).name='Envelope';
}
export function lamp(g,mat){
  const metal=brassSet(mat);
  base(g,mat,metal);
  hardware(g,metal);axles(g,metal,mat);
  const shade=group(g,'Opaline',0,333,3);
  shade.rotation.x=-.143;
  const opal=material(mat,'cased','plain',0xffffff,{roughness:.162},0x7c9174);
  mesh(shade,opal,glass());
  holder(shade,mat);
  chain(g,metal);flex(g,mat);
}
