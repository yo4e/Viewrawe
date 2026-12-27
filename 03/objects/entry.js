// Room side of a closed, four-panel door. The tongues, grooves and
// hardware are sized in one frame. Local +Z points into the room.
import {group,mesh,Skin,repeat} from '../forms.js';
import {path,join,cap,soften} from '../mill.js';
import {keyProfile,millwork} from './joinery.js';
import {surround} from './mould.js';
import {alloys,slottedScrew,revolving} from './brasses.js';
import {sleeve,plate} from './ironwork.js';

const {ceil,PI}=Math;
const latch=-364,keyHeight=906,spindle=998;
const grooves=[
  [.17,66.713],[11.68,66.713],[11.731,87.98],[12.3,88.057],[24.98,88.057],
  [25.521,88.144],[25.73,88.451],[25.714,90.654],[25.24,90.989],[23.319,91.032],
  [22.8,91.349],[22.176,93.254],[21.12,94.581],[19.62,95.51],[18.071,95.968],
  [16.73,96.056],[15.38,95.718],[13.83,94.916],[12.816,93.717],[12.163,92.617],
  [11.41,92.177],[10.976,92.527],[10.41,93.089],[9.11,93.537],[8,93.536],
  [7.315,93.206],[7.065,92.42],[7.032,90.812],[6.722,90.191],[5.13,89.674],
  [3.27,88.331],[1.81,86.258],[.73,83.463],[.391,80.016],[.141,79.43]
];
const jamb=[
  [0,1.031],[71,1.03],[71,85.72],[70.69,86.733],[69.812,87.481],[69.448,88.1],
  [69.43,98.94],[68.81,99.357],[65.913,99.51],[65.35,99.893],[64.712,102.84],
  [63.58,105.12],[61.59,106.92],[59,108.034],[56.01,108.29],[53.41,107.57],
  [51.307,105.81],[49.78,103.223],[49.318,101.521],[48.657,100.79],[47.046,101.91],
  [45.31,102.09],[44.84,101.576],[44.684,99.178],[41.526,98.837],[33.68,96.05],
  [28.1,94.98],[22.457,95.15],[18.51,96.32],[16.581,97.64],[14.713,99.04],
  [12.275,99.32],[10.837,98.62],[9.75,97.436],[9.257,95.123],[8.519,94.13],
  [6.729,94.02],[6.12,93.67],[6.06,90.117],[5.674,89.85],[1.426,89.627],
  [.62,89.22],[.17,88.465],[0,87.962],[0,43.31]
];

// Equally many segments on corresponding sides of every rectangle.
// Preserve a continuous normal where a coved edge turns into a flat.
function rectangle(nx,ny,node){
  return [...repeat(nx,i=>node(i,0)),...repeat(ny,j=>node(nx,j)),
    ...repeat(nx,i=>node(nx-i,ny)),...repeat(ny,j=>node(0,ny-j))];
}
function field(width,height,warp,hole=false){
  const nx=ceil(width/23),ny=ceil(height/26),s=new Skin();
  const section=hole?[
    [1.49,44],[.95,44],[.317,44.23],[.076,44.689],[0,45.124],[.0,86.38],
    [.137,87.1],[.484,87.66],[.958,87.936],[1.39,88],[1.71,88]
  ]:[
    [3.114,54.01],[1.97,54.093],[.879,54.852],[.63,56.731],[.63,64.52],
    [1.08,65.621],[2.317,66.19],[11.997,66.19],[14.14,66.315],[15.67,66.762],
    [17.531,67.318],[26.47,70.49],[34.613,73.353],[37.54,74.668],
    [38.626,75.512],[39.478,76.923],[40.22,79.929],[40.855,80.371],
    [41.614,80.22],[42.441,79.786],[43.267,79.737],[43.992,80.494],
    [44.472,82.671],[45.253,83.629],[46.187,84.11],[47.49,84.25],[48.04,84.25]
  ];
  const ring=([inset,z])=>(i,j)=>{
    const u=2*i/nx-1,v=2*j/ny-1;
    return s.add((width/2-inset)*u,(height/2-inset)*v,z+warp*(1-u*u)*(1-v*v));
  };
  const rows=section.map(d=>rectangle(nx,ny,ring(d)));
  join(s,rows,true);
  const box=[Math.floor(nx/2)-1,Math.floor((keyHeight-10)/height*ny)-1,3,3];
  const [a,b,n,k]=box;
  const masks=[];
  for(const sign of [-1,1]){
    const index=sign>0?rows.length-1:0;
    const edges=rows[index].slice(),nodes=Array.from({length:ny+1},()=>[]);
    rectangle(nx,ny,(i,j)=>nodes[j][i]=edges.shift());
    const put=ring(section[index]);
    for(let j=1;j<ny;j++)for(let i=1;i<nx;i++){
      if(hole&&i>a&&i<a+n&&j>b&&j<b+k)continue;
      nodes[j][i]=put(i,j);
    }
    for(let j=0;j<ny;j++)for(let i=0;i<nx;i++){
      if(hole&&i>=a&&i<a+n&&j>=b&&j<b+k)continue;
      const p=nodes[j],q=nodes[j+1],face=[p[i],p[i+1],q[i+1],q[i]];
      s.quad(...(sign>0?face:face.reverse()));
    }
    if(hole)masks.push(rectangle(n,k,(i,j)=>nodes[j+b][i+a]));
  }
  if(hole){
    const profile=[[44,1],[44.7,.95],[87,.95],[88,1]];
    const cut=profile.map(([z,r])=>keyProfile(3.324*r).map(([x,y])=>s.add(x+1,-y+keyHeight-998,z)));
    join(s,cut,true);
    cap(s,masks[0],[cut[0]],2,-1);cap(s,masks[1],[cut.at(-1)],2,1);
  }
  return soften(s.geometry());
}

function joinery(g,w){
  const leaf=group(g,'Door leaf');
  const raised=w.timber(0x955c39,.438,'entry'),surrounds=w.timber(0x7a4528,.401,'entry');
  const stile=w.timber(0x875132,.421,'entry'),rail=w.timber(0x805032,.438,'entry');
  const frame=w.timber(0x694029,.483,'entry');
  surround(g,frame,w.mark,0,994.5,868,1989,jamb,{name:'Casing',pieces:[1,2,3],
    extend:(i,d,t)=>i===1&&t<0||i===3&&t>0?0:d});
  w.board(g,w.shaded,0,994.5,21.8,867.91,1988.89,43.114,1.24,1,127).name='Stop';
  w.board(g,w.frame,0,3.88,78.87,867.72,6.95,70.27,2.571,0,49).name='Threshold';
  w.board(leaf,stile,365,998,66,132,1976,44,1.462,1,28).name='Hanging stile';
  w.mark(mesh(leaf,stile,field(132,1976,0,true),-365,998,0),1).name='Lock stile';
  for(const [a,b] of [[10,201],[832,1002],[1854,1986]]){
    w.board(leaf,rail,0,(a+b)/2,66,597.786,b-a,44,1.136,0,26).name='Rail';
  }
  for(const [a,b,warp] of [[201,832,-.43],[1002,1854,1.076]]){
    const y=(a+b)/2;
    w.board(leaf,stile,0,y,66,101,b-a-.216,44,1.174,1,31).name='Muntin';
    for(const sign of [-1,1]){
      const x=sign*174.75;
      const board=mesh(leaf,raised,field(248.5,b-a,sign*warp),x,y,0);
      w.mark(board,1);board.name='Floating panel';
      surround(leaf,surrounds,w.mark,x,y,224.5,b-a-24,grooves,{name:'Ovolo',pitch:33});
    }
  }
  return leaf;
}

// A shallow border follows the eased waist of the plate. The slot and
// its worn lip go through the thickness of the casting into the stile.
function escutcheon(g,a){
  const s=new Skin(),rim=path(59.12,201.29,28.181,12,9);
  const lip=[[0,1.116,.72],[.21,.614,.61],[.503,.211,.31],[1.236,0,.228],
    [2.818,0,.136],[3.447,.208,.091],[3.841,.782,.033],[3.811,1.34,.087],
    [3.51,1.876,.091],[3.11,2.366,.35],[2.887,2.799,.686],[2.936,3.081,.67],
    [3.18,3.437,.213],[3.71,3.862,.02],[3.774,4.017,0],[3.553,4.486,.21],
    [3.421,4.917,.184],[3.39,5.583,.061]];
  const edge=lip.map(([z,r,k])=>rim(r).map(([x,y])=>{
    const tint=(y+4)*.032;
    return s.add(x*(1-.171*Math.exp(-tint*tint)),y+952,z+88.041,k,y);
  }));
  const slots=[[0,2.851,.87],[.31,2.691,.81],[2.924,2.691,.59],
    [3.217,2.773,.19],[3.39,2.958,0]].map(([z,r,k])=>
    keyProfile(r).map(([x,y])=>s.add(x,keyHeight-y,z+88.041,k,y)));
  join(s,edge,true);join(s,slots,true);
  cap(s,edge[0],[slots[0]],2,-1);cap(s,edge.at(-1),[slots.at(-1)],2,1);
  const plate=mesh(g,a.cast,soften(s.geometry()),latch,0,0);
  plate.name='Keyhole plate';
  for(const [i,[x,y]] of [[0,1041],[0,863],[-13.211,954],[13.211,954]].entries()){
    slottedScrew(g,a,latch+x,y,91.608,.335+2.39*i,3.357);
  }
}
function grip(g,a){
  escutcheon(g,a);
  const rose=[
    [0,0],[20.391,0,.53],[21.317,.12,.51],[22.126,.614,.21],[22.546,1.231,.07],
    [22.606,1.89,0],[22.317,2.588,.01],[21.661,3.023,.11],[20.815,3.102,.17],
    [20.184,2.917,.42],[19.817,2.531,.69],[19.181,2.437,.83],[18.73,2.711,.473],
    [18.441,3.084,.187],[18.122,3.81,.026],[17.57,4.411,.032],[16.612,4.937,.09],
    [15.33,5.113,.26],[13.921,5.031,.57],[13.22,5.39,.431],[12.597,6.293,.18],
    [12.33,7.526,.07],[12.174,8.811,.01],[11.971,9.031,.24],[10.946,9.32,.72],
    [9.82,9.32,.87],[9.815,9.632,.912],[9.724,9.917,.94],[0,9.917,.41]
  ];
  revolving(g,a.cast,latch,spindle,91.466,rose,2,72,.342).name='Rose';
  const shank=[[0,0],[9.816,0,.798],[10.177,.221,.376],[10.619,1.19,.12],
    [10.718,2.919,.094],[10.336,4.211,.263],[9.758,4.745,.39],[9.297,5.031,.52],
    [8.78,5.598,.18],[8.112,7.11],[7.771,9.71],[7.621,11.24],[7.64,12.917],
    [8.073,15.726],[8.771,17.15],[9.692,18.032,.091],[10.72,18.637,.31],
    [12.04,19.213,.16],[12.823,19.752],[13.182,20.826],[13.011,21.614],
    [12.413,22.22,.143],[11.128,22.741,.29],[10.82,23.173,.643],
    [10.916,23.941,.34],[11.451,24.42,.19],[11.838,24.61,.11]];
  // Curved grip with a shallow parting line, cast rings and bright end.
  const body=[
    [13.646,24.934],[16.138,25.702],[18.778,26.866],[20.996,28.411],
    [23.038,30.45],[24.648,32.56],[25.797,34.811],[26.467,37.214],
    [26.593,39.17],[26.568,40.37],[26.339,40.621,.136],[26.015,40.866,.57],
    [26.036,41.153,.64],[26.268,41.327,.163],[26.543,41.701,.03],[26.552,42.613],
    [26.177,45.038],[25.62,46.847],[24.664,48.881],[23.213,50.868],
    [21.818,52.423],[20.127,53.878],[18.317,55.105],[16.675,56.031],
    [15.311,56.657],[14.724,56.649,.07],[14.048,56.512,.313],
    [13.631,56.627,.561],[13.369,56.941,.21],[13.071,57.453,.034],
    [12.229,57.916],[11.616,57.948,.122],[11.007,57.614,.342],
    [10.67,57.592,.317],[9.917,57.731,.056],[8.438,58.16],[6.722,58.482],
    [4.439,58.764],[2.433,58.926],[0,58.99]
  ];
  const hand=revolving(g,a.bright,latch,spindle,101.434,[...shank,...body],2,96);
  hand.name='Door knob';
}
function hinges(g,a){
  for(const y of [282,1008,1741]){
    const h=group(g,'Butt hinge',432.5,y,96.67);
    const end=[[2.936,49.965,.46],[5.802,50.076,.084],[6.139,50.611],[6.259,51.537],
      [5.776,52.289],[4.291,52.719,.19],[2.989,53.11,.61],[2.862,53.447,.56],
      [3.277,54.267,.187],[4.757,55.614],[5.426,57.313],[5.497,58.617],
      [5.023,60.309],[4.078,61.727],[2.743,62.772],[1.435,63.319],[0,63.537]];
    revolving(h,a.pin,0,0,0,[...end.slice().reverse().map(([r,u,k])=>[r,-u,k]),...end],1,36).name='Hinge pin';
    for(let i=0;i<5;i++){
      const u=(i-2)*20;
      sleeve(h,i%2?a.old:a.cast,u-9.911,u+9.911,6.252);
      plate(h,a.old,0,u,-34.46,2.766,19.44,1.06,28.143,.14,.44).name='Let-in leaf';
    }
  }
}
export function entry(root,mat){
  const g=group(root,'Four panel door',-120,0,2160,PI);
  const a=alloys(mat),b=alloys(mat);
  for(const m of Object.values(a))m.userData.probe='entry';
  a.bright.userData.finish='knob';
  a.cast.userData.finish='escutcheon';
  a.bright.userData.exclude='knob';
  const leaf=joinery(g,millwork(mat));
  grip(leaf,a);hinges(g,b);
  return g;
}
