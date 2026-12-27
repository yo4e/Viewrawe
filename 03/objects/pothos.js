import {rnd,material} from '../forms.js';
import {V,cane,basis,leafMaterial,cordate} from './lamina.js';
const rad=Math.PI/180;
// Each node may support a petiole. Directions are in degrees from
// cabinet X towards the viewer (+Z). Units remain local millimetres.
export const vines=[
  {
    shoot:[[12,92,15],[13,116,22],[21,133,41],[27,134,69],[35,119,93],
      [39,91,109],[46,53,119],[58,9,128],[76,-26,136],[96,-64,142],[111,-75,145]],
    leaves:[
      [1,[58,160,22],14,51,-14,77,28],
      [3,[8,165,94],108,59,11,72,29],
      [5,[83,127,124],32,71,34,83,29],
      [6,[12,77,132],165,81,-23,71,31],
      [7,[103,37,159],46,64,-19,77,30],
      [9,[64,-39,165],104,99,6,63,24],
      [10,[142,-86,169],74,42,-12,45,19]
    ]
  },
  {
    shoot:[[-8,92,-12],[-13,135,-9],[-36,167,-21],[-75,183,-26],[-118,191,-24],
      [-146,211,-12],[-172,224,5],[-204,226,11]],
    leaves:[
      [1,[-41,183,9],130,44,11,79,28],
      [2,[-48,217,-47],-124,21,17,76,31],
      [3,[-99,230,19],108,47,-19,88,35],
      [4,[-132,239,-47],-141,26,-8,81,31],
      [5,[-163,245,45],133,44,14,89,29],
      [6,[-193,263,-13],-165,29,4,71,28],
      [7,[-229,241,39],154,51,5,53,21]
    ]
  },
  {
    shoot:[[13,94,-15],[12,134,-18],[16,172,-17],[23,201,-17],[32,229,-8],
      [53,254,-8],[68,268,-4]],
    leaves:[
      [1,[38,169,-61],-26,41,23,72,27],
      [2,[-11,216,22],93,47,18,74,29],
      [3,[67,224,14],32,46,-21,81,32],
      [4,[21,269,-47],-152,14,-18,77,31],
      [5,[51,298,19],70,43,-12,78,29],
      [6,[95,293,-24],-27,27,-14,64,26]
    ]
  },
  {
    shoot:[[-17,94,12],[-34,125,16],[-64,122,33],[-87,101,53],[-111,78,69],
      [-147,64,96],[-164,42,114],[-169,7,123]],
    leaves:[
      [1,[-69,141,-3],-167,31,9,65,26],
      [2,[-62,137,87],95,79,-14,78,27],
      [4,[-156,110,54],169,35,29,75,31],
      [5,[-119,86,141],71,53,-3,77,33],
      [6,[-196,64,131],114,74,-15,67,25],
      [7,[-148,-15,157],95,73,29,46,19]
    ]
  },
  {
    shoot:[[-26,93,-10],[-37,124,-27],[-62,143,-37],[-86,160,-47],
      [-119,164,-72],[-161,156,-71],[-196,134,-52],[-224,122,-34]],
    leaves:[
      [1,[-33,151,-56],-59,46,-11,58,23],
      [2,[-79,163,-102],-186,69,13,58,22],
      [4,[-141,179,-48],81,54,-21,70,27],
      [5,[-191,194,-43],-142,38,33,75,28],
      [6,[-231,155,-15],127,67,8,77,26],
      [7,[-257,117,-68],177,44,-23,53,21]
    ]
  }
];

export function pothos(g,mat,layout=vines){
  const foliage=leafMaterial(mat,'cordate',0x648039);
  const tissue=material(mat,'rib','plain',0x769038,{roughness:.467});
  const stems=[],roots=[],joints=[];
  let id=0;
  const random=rnd(4935);
  for(const [index,{shoot,leaves}] of layout.entries()){
    const path=shoot.map(p=>V(...p));
    const width=path.map((_,i)=>3.13-1.292*i/(path.length-1));
    const tail=path.at(-1),lead=tail.clone().sub(path.at(-2)).normalize();
    const last=tail.clone().addScaledVector(lead,4.614);
    const furl=last.clone().addScaledVector(lead,3.51);
    furl.x+=1.006;furl.z+=.311;furl.y+=.668;
    const tip=furl.clone().addScaledVector(lead,4.133);
    tip.x+=1.717;tip.y+=.841;tip.z+=.293;
    const main=cane(g,tissue,[...path,last,furl,tip],[...width,1.737,1.107,.112],'Vine '+index,5,14,8,random());
    stems.push(main);
    for(const [i,p,az,el,rot,L,B] of leaves){
      const yaw=az*rad,tilt=el*rad,roll=rot*rad;
      const start=path[i].clone(),end=V(...p);
      if(i===path.length-1)start.addScaledVector(lead,-1.45);
      const {normal,forward,across}=basis(yaw,tilt,roll);
      const seed=random();
      const blade=cordate(g,foliage,id,end,yaw,tilt,roll,L,B,seed);
      const dir=end.clone().sub(start).normalize();
      const route=path[Math.min(i+1,path.length-1)].clone().sub(path[i-1]).normalize();
      const heading=dir.clone().lerp(route,.342).normalize();
      const neck=end.clone().addScaledVector(normal,-.21);
      const reach=start.distanceTo(neck);
      const knee=start.clone().addScaledVector(heading,.317*reach);
      knee.y+=3.734;
      const upper=neck.clone().addScaledVector(normal,-.244*reach).addScaledVector(forward,-.164*reach);
      upper.y+=3.11;
      function arc(t){
        const a=start.clone().lerp(knee,t),b=knee.clone().lerp(upper,t);
        const c=upper.clone().lerp(neck,t);
        return a.lerp(b,t).lerp(b.lerp(c,t),t).addScaledVector(across,6.5*t*(1.-t)*(seed-.5));
      }
      const k=.87+.24*seed;
      const stalk=[start,arc(.108),arc(.191),arc(.332),arc(.461),arc(.646),arc(.839),
        neck.clone().addScaledVector(normal,-2.291).addScaledVector(forward,-.921),neck];
      const stem=cane(g,tissue,stalk,
        [1.404,2.277,1.937,1.674,1.497,1.348,1.186,1.201,.741].map(q=>q*k),'Rib '+id,2,16,4,seed);
      // Short adventitious roots emerge just below a leaf node.
      const angle=V().crossVectors(dir,route).normalize().multiplyScalar(id%2?1:-1);
      const out=angle.clone().addScaledVector(dir,-.814);
      out.addScaledVector(route,-out.dot(route)).normalize();
      const dot=path[i].clone().lerp(path[i-1],(i===path.length-1?6.28:4.73)/path[i].distanceTo(path[i-1]));
      const baseR=dot.clone().addScaledVector(out,3.33);
      const joint=baseR.clone().addScaledVector(out,1.836).addScaledVector(route,-.814);
      const rootEnd=joint.clone().addScaledVector(out,.44+seed*1.637);
      rootEnd.y-=.54+seed*1.42;rootEnd.z+=.43;
      const root=cane(g,tissue,[dot,baseR,joint,rootEnd],[1.366,1.364,.971,.506],
        'Rootlet '+id,6,9,3,seed);
      roots.push({root,main});
      joints.push({id,blade,stem,main});id++;
    }
  }
  return {stems,joints,roots};
}
