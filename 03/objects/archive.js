// Bureau pigeonholes and the low bookcase across the room. Place each
// sloping volume against an actual partition. The last few tenths are the
// thickness of the hinge roll and are included in the measured bounds.
import {rnd} from '../forms.js';
import {millwork} from './joinery.js';
import {shelve} from './volumes.js';
const {PI}=Math;
function rows(g,lib,x1,x2,y,spec,id,near=false){
  const seed=rnd(1300+id);
  let x=x1+.431;
  for(const [w,h,d,colour,lean=0] of spec){
    const last=lean<0;
    const book=lib.volume(g,id++%64,colour,w,h,d,near);
    const front=near?-6-seed()*6.8:133-seed()*25;
    const z=front-d*.5;
    const fit=shelve(book,last?x2:x,y,z,lean,0,last?1:-1);
    if(fit.left<x-.01||fit.right>x2+.01)throw Error('Shelf width exceeded at '+book.name+' ('+(fit.left-x).toFixed(2)+' mm)');
    if(near&&z-fit.depth*.5< -149.52)throw Error('Shelf depth exceeded at '+book.name);
    x=fit.right+.428+seed()*1.163;
  }
}

export function pigeonholes(g,mat,lib){
  const kit=millwork(mat);
  const {frame,face,shaded,liner,board,profile}=kit;
  g.name='Pigeonholes';
  const base=kit.timber(0x7d4828,.418);
  base.userData.receive=['pigeonEast','pigeonWest','letterShelf','letterLo','letterHi'];
  board(g,liner,0,144,-156,1338,264,13,1.05,0,47);
  board(g,base,0,6,-80,1364,12,165,1.66,0,41);
  for(const x of [-665,-350,-89,173,377,665]){
    const width=Math.abs(x)>650?20:12;
    board(g,frame,x,144,-78.25,width,264,151,1.27,1,39);
    board(g,face,x,144,-2.27,width+.36,264,5.89,1.77,1,24);
  }
  board(g,shaded,0,281,-80,1352,10,160,1.44);
  profile(g,frame,0,0,-80,1365,168,8.5,[
    [286,5.94],[286,3.18],[286.31,2.7],[286.97,2.11],[287.3,1.302],[287.91,.51],
    [288.71,.095],[289.61,0],[290.32,.32],[291.04,1.137],[291.73,2.1],
    [292.4,2.37],[293.51,2.38],[294.1,2.5],[294.1,4]
  ]);
  profile(g,face,0,0,-80,1376,172,10,[
    [294.1,5.8],[294.1,3.96],[294.79,2.31],[295.63,.943],[297.13,.11],
    [298.53,0],[302.13,0],[304.39,.58],[305.78,1.91],[306.5,3.94],[306.5,4.8]
  ]);
  for(const y of [100,188])board(g,base,-505.5,y,-76.37,299,10,148,1.61,0,25);
  for(const x of [-219.5,42])board(g,base,x,85,-76.37,x<0?249:250,12,148,1.72,0,24);

  rows(g,lib,179.19,370.82,12,[
    [37,228,132,0],[41,231,131,2],[28,212,127,11],[35,191,121,1,-.184]
  ],0,true);
  rows(g,lib,383.19,654.82,12,[
    [38,227,130,7],[41,222,135,1],[28,211,122,8],[38,235,123,3],[42,239,131,0],[37,221,128,4,-.185]
  ],4,true);
  let baseY=91;
  for(const [i,w,h,d,tint,yaw] of [[0,31,221,124,3,.027],[1,36,209,127,5,-.035],[2,25,213,122,8,.016]]){
    const volume=lib.volume(g,10+i,tint,w,h,d,true);
    baseY=shelve(volume,-219.5+i*1.665,baseY,-76,PI/2,yaw).top;
  }
  return kit;
}

function bookcase(g,mat,lib){
  g.name='Bookcase';
  // Move the back clear of the two knee-wall posts.
  g.position.x=-1.592;
  const kit=millwork(mat);
  const {board,profile,frame,shaded,face,liner}=kit;
  const shelf=kit.timber(0x815133,.415);
  shelf.userData.receive=['bookcase1','bookcase2','bookcase3'];
  board(g,liner,0,414,-141,1290,744,19,1,2,43);
  for(const x of [-634,634]){
    board(g,shaded,x,411,0,44,766,300,3.1,1);
    for(const z of [138,-122])board(g,shaded,x,25,z,61,50,59,7.1,1);
  }
  board(g,shaded,0,414,0,37,761,298,2.31,1);
  for(const y of [93,446]){
    for(const x of [-315.25,315.25])board(g,shelf,x,y,7,593.5,37,285,2.81,2,37);
  }
  for(const x of [-634,0,634]){
    const width=x?51:42;
    board(g,face,x,420,149.08,width,734,14.5,3.68,1);
    for(const s of [-1,1])board(g,frame,x+s*(width*.5-6),414,156.19,4.21,695,3.922,1.89,1);
    for(const y of [80,751])board(g,frame,x,y,150.68,width+.42,38,19.63,2.87,2);
  }
  for(const x of [-315.25,315.25])for(const height of [93,446]){
    board(g,frame,x,height,151,589,35,14,3.13,2);
    board(g,shaded,x,height-6.24,157,589,4.2,5.99,2.01,2);
  }
  profile(g,frame,0,0,0,1331,315,13,[
    [27,8],[27,3.29],[27.51,1.93],[28.72,.71],[31.41,.18],[33.22,0],[44.03,0],
    [45.86,.31],[47.61,1.57],[49.57,4.07],[51.72,6.31],[54,7.7],[55.31,8.61],[55.31,10.11]
  ],2);
  profile(g,shelf,0,0,0,1350,322,14,[
    [786,11.4],[786,9.91],[786.72,8.34],[788.91,8.03],[790.56,9.87],[793.52,10.28],[796.15,9.92],
    [799.45,8.81],[802.47,6.98],[806,3.21],[809,1.41],[811.31,.48],[815.05,.0],[819.34,.27],
    [821.62,1.15],[823.26,2.84],[824.94,5.93],[825.5,8.01],[825.5,8.46]
  ],2);
  const seed=rnd(81021);
  let title=14;
  for(const y of [111.5,464.5])for(const side of [-1,1]){
    const n=side<0?-612:18.5,sections=[];
    for(let i=0;i<10;i++){
      const w=Math.round(30+seed()*19),h=Math.round(202+seed()*86),d=Math.round(162+seed()*52);
      sections.push([w,h,d,Math.floor(seed()*16)]);
    }
    sections.push([36,239,187,Math.floor(seed()*15),-.349]);
    rows(g,lib,n,n+593.5,y,sections,title);
    title+=sections.length;
  }
}

function pile(g,lib,count,high,id){
  let y=0;
  const seed=rnd(1957+id*103);
  for(let i=0;i<count;i++){
    const w=26.2+seed()*23.5;
    const h=258+seed()*40,d=156+seed()*56.5;
    const volume=lib.volume(g,(id+i)%64,(Math.floor(15*seed())+i)%16,w,h,d);
    const tilt=(seed()-.5)*(high?.2:.33);
    const top=shelve(volume,10*(seed()-.5),y,17*(seed()-.5),PI/2,tilt);
    y=top.top;
  }
}

export function library(root,mat,lib){
  // Find the previous fixtures by their authored datums, not by child
  // index; other props may have already been replaced.
  function renew(x,z,name){
    const g=root.children.find(o=>o.isGroup&&o.position.x===x&&o.position.z===z);
    if(!g)throw Error('Missing furniture '+name);
    g.clear();g.name=name;
    return g;
  }
  bookcase(renew(-1.676,.34,'Bookcase'),mat,lib);
  const stacks=[
    [-1.659,.17,3,-1.585,.17,825.5],[-1.672,.711,2,-1.586,.731,825.5],
    [-1.34,-1.58,5,-1.345,-1.554,0],[1.016,-1.35,7,.917,-1.319,0],[1.303,-1.46,4,1.373,-1.513,0]
  ];
  let id=42;
  for(const [x,z,count,nx,nz,y] of stacks){
    const g=renew(x,z,'Stack '+id);
    g.position.set(nx,y*.001,nz);
    pile(g,lib,count,y>0,id);
    id+=count;
  }
}
