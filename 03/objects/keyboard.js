import * as T from '../../vendor/three.module.js';
import {Skin,material,mesh,tau,repeat,rnd} from '../forms.js';
import {path,cap,join,waist,soften,plate} from '../mill.js';
import {part} from './pivot.js';
import {patch,seatOn} from './pressure.js';

const half=18.4/2;
const W=282,D=110,Z=-32.5;
const fkeys=Array.from({length:12},(_,i)=>'F'+(i+1));
export function layout(){
  const rows=[
    [['esc',1.5],...fkeys,['power',1.5]],
    [...'\u00601234567890-=', ['delete',2]],
    [['tab',1.5],...'QWERTYUIOP[]',['\\',1.5]],
    [['caps lock',1.75],..."ASDFGHJKL;'",['return',2.25]],
    [['shift',2.25],...'ZXCVBNM,./',['shift',2.75]],
    ['fn','ctrl','alt',['cmd',1.25],['',5.5],['cmd',1.25],'alt','←','↓','→']
  ];
  const keys=[];
  rows.forEach((row,j)=>{
    let x=-138;
    const z=j?-61.1+(j-1)*18.2:-78.1;
    row.forEach(k=>{
      const [label,units]=Array.isArray(k)?k:[k,1];
      const span=units*half*2;
      const width=span-2.17;
      const arrow=j===5&&['←','↓','→'].includes(label);
      keys.push({label,x:x+span/2,z:arrow?z+4.35:z,w:width,d:j===0?12.46:arrow?7.04:16,row:j});
      if(label==='↓')keys.push({label:'↑',x:x+span/2,z:z-4.35,w:width,d:7.04,row:j});
      x+=span;
    });
    if(Math.abs(x-138)>1e-8)throw Error('Key pitch '+j);
  });
  return keys;
}

// Black and white mask only. Convert one physical keyboard layout to atlas
// coordinates, so a wide spacebar never stretches its neighbouring letters.
function engraving(keys){
  if(typeof document==='undefined')return new T.Texture();
  const m=matchMedia('(pointer:coarse)').matches?8:14;
  const page=document.createElement('canvas');
  const w=page.width=W*m,h=page.height=D*m;
  const c=page.getContext('2d',{willReadFrequently:true});
  c.scale(m,m);c.translate(W/2,D/2-Z);
  c.textBaseline='middle';c.textAlign='center';c.fillStyle=c.strokeStyle='#fff';
  c.lineCap='round';c.lineJoin='round';c.lineWidth=.177;
  const alternate=['~','!','@','#','$','%','^','&','*','(',')','_','+','{','}','|',':','"','<','>','?'];
  const punct=[...'\u00601234567890-=[]\\;\',./'];
  function print(x,y,str,size,weight=400){
    if(!str)return;
    c.save();c.translate(x,y+.083);c.scale(.01,.01);
    c.font=weight+' '+size*100+'px Arial, sans-serif';c.fillText(str,0,0);c.restore();
  }
  function line(...pairs){
    c.beginPath();c.moveTo(...pairs[0]);for(const q of pairs.slice(1))c.lineTo(...q);c.stroke();
  }
  function circle(x,y,r,fill=false){c.beginPath();c.arc(x,y,r,0,tau);fill?c.fill():c.stroke()}
  function icon(i){
    c.save();c.translate(0,-1.55);
    if(i<=2){
      circle(0,0,i===1?.68:.87);
      for(let a=0;a<8;a++){
        c.rotate(Math.PI/4);line([0,i===1?1:1.29],[0,i===1?1.32:1.72]);
      }
    }else if(i===3){
      c.strokeRect(-1.93,-1.11,2.25,1.53);c.strokeRect(-.72,.02,2.63,1.34);
    }else if(i===4){
      for(const x of [-.86,.86])for(const y of [-.86,.86])c.strokeRect(x-.52,y-.52,1.04,1.04);
    }else if(i<=6){
      line([-1.8,.03],[-1.8,1.1],[1.8,1.1],[1.8,.03]);
      for(let j=-2;j<=2;j++)line([j*.43,-.12],[j*.62,i===6?-1.33:-.84]);
    }else if(i===7||i===9){
      if(i===9)c.scale(-1,1);
      for(const x of [-.12,1.27])line([x,-1],[x-1.31,0],[x,1],[x,-1]);
    }else if(i===8){
      line([-1.68,-1.03],[-.17,0],[-1.68,1.03],[-1.68,-1.03]);line([.42,-1.03],[.42,1.03]);line([1.16,-1.03],[1.16,1.03]);
    }else{
      line([-1.79,-.61],[-1.21,-.61],[-.25,-1.24],[-.25,1.24],[-1.21,.61],[-1.79,.61],[-1.79,-.61]);
      if(i===10){line([.48,-.56],[1.63,.56]);line([.48,.56],[1.63,-.56])}
      for(let j=0;j<i-10;j++){c.beginPath();c.arc(-.51,0,1.36+j*.72,-.65,.65);c.stroke()}
    }
    c.restore();
  }
  for(const {label:l,x,z,w,d,row} of keys){
    c.save();c.translate(x,z);
    const index=punct.indexOf(l);
    if(l==='power'){
      c.lineWidth=.22;c.beginPath();c.arc(0,0,1.53,-1.04,Math.PI+1.04);c.stroke();line([0,-1.93],[0,-.24]);
    }else if(l==='esc')print(-w*.5+5,1.99,l,2.34);
    else if(row===0){icon(Number(l.slice(1)));print(0,2.28,l,1.54)}
    else if(index>=0){
      print(0,-3.58,alternate[index],2.98);
      print(0,3.16,l,3.19);
    }else if(['←','→','↓','↑'].includes(l)){
      c.rotate({'←':Math.PI,'→':0,'↓':Math.PI*.5,'↑':-Math.PI*.5}[l]);
      c.lineWidth=.267;line([-2.06,0],[2.06,0]);line([.94,-1.02],[2.06,0],[.94,1.02]);
    }else if(l.length===1)print(0,.02,l,3.63);
    else if(l){
      const right=x>0?1:-1,tx=right*(w/2-3.1);
      c.textAlign=right===1?'right':'left';
      print(tx,d/2-3.66,l,2.27);
      if(l==='cmd'||l==='alt'||l==='ctrl'){
        c.textAlign='center';
        print(-right*(w/2-4.25),-3.51,l==='cmd'?'⌘':l==='alt'?'⌥':'⌃',3.33);
      }
      if(l==='shift'){
        c.save();c.translate(tx-1.49*right,-3.34);
        line([-.71,1.38],[.71,1.38],[.71,0],[1.4,0],[0,-1.36],[-1.4,0],[-.71,0],[-.71,1.38]);c.restore();
      }
      if(l==='return'){
        c.save();c.translate(tx-1.7,-3.1);line([1.54,-1.31],[1.54,.41],[-1.79,.41]);line([-.88,-.46],[-1.79,.41],[-.88,1.28]);c.restore();
      }
    }
    c.restore();
  }
  const bytes=new Uint8Array(w*h),rgba=c.getImageData(0,0,w,h).data;
  for(let i=0;i<bytes.length;i++)bytes[i]=rgba[i*4+3];
  page.width=1;page.height=1;
  const t=new T.DataTexture(bytes,w,h,T.RedFormat);
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;
  return t;
}

export function keyboard(g,mat){
  const keys=layout(),random=rnd(946);
  const caps=material(mat,'keytop','plain',0xffffff,{roughness:.51,map:engraving(keys)},0x25252a);
  const frame=material(mat,'well','plain',0x29282b,{roughness:.43,metalness:.19});
  const black=material(mat,'liner','plain',0x101014,{roughness:.707});
  const button=mat('plain',0x070709,{roughness:.68});
  const support=mat('plain',0x1c191a,{roughness:.59});
  const body=new Skin(),mask=new Skin(),markers=new T.Group();
  const border=waist(mask,path(280,109.4,4.98,9),[[9.76,.28],[9.78,0],[11.41,0],[11.63,.083],[11.74,.27],[11.74,.32]],0,Z);
  join(mask,border);
  const holes=[],under=[],dish=[];
  for(const {x,z,w,d,label} of keys){
    const r=d<8?1.99:2.43;
    const count=d<8?11:12;
    const pocket=path(w+1.08,d+1.08,r+.54,count);
    const bore=waist(mask,pocket,[[11.74,-.165],[11.74,-.135],[11.689,-.041],[11.592,0],[9.76,0]],x,z);
    join(mask,bore);holes.push(bore[0]);under.push(bore.at(-1));
    const slope=(random()-.5)*.0054;
    const rest=13.12+.047*(random()-.5);
    const depth=Math.min(.298,d*.021);
    const shape=path(w,d,r,count,5.93),s=body;
    const uv=(a,b)=>[(x+a)/W+.5,(z+b-Z)/D+.5];
    const row=waist(s,shape,[
      [10.76,.19],[10.79,.084],[10.91,.019],[11.12,0],[rest-.87,.156],
      [rest-.58,.219],[rest-.339,.324],[rest-.167,.467],[rest-.054,.63],
      [rest,.87]
    ],x,z,uv);
    const A=w*.5-.87,B=d*.5-.87;
    // Smooth rectangular bowl with zero slope at the rolled edge.
    // Use the differential of the same function for the broad highlight;
    // radial fan triangles would otherwise leave a visible X in the cap.
    const push=(a,b)=>{
      const u=a/A,v=b/B,fx=1-u*u,fz=1-v*v;
      const off=(depth-slope*a),h=rest-off*fx*fx*fz*fz;
      const nx=-fx*fz*fz*(slope*fx+4*off*u/A);
      const nz=-4*off*v*fx*fx*fz/B;
      const i=s.add(x+a,h,z+b,...uv(a,b));
      dish.push([i,nx,nz]);return i;
    };
    for(const i of row.at(-1))dish.push([i,0,0]);
    for(const k of [.914,.795,.64,.475,.31,.16])
      row.push(shape(.87).map(([u,v])=>push(u*k,v*k)));
    row.push(Array(row[0].length).fill(push(0,0)));
    join(s,row);
    cap(s,row[0],[],1,-1);
    const foot=new Skin();
    const sockets=waist(foot,path(Math.min(11,w*.68),d*.63,1.069,2),[[9.766,.21],[9.989,0],[10.754,0]]);
    join(foot,sockets);cap(foot,sockets[0],[],1,-1);cap(foot,sockets.at(-1));
    mesh(g,support,soften(foot.geometry()),x,0,z).name='Key plunger';
    if(label==='F'||label==='J'){
      const nub=plate(markers,support,x,rest,z+5.72,4.41,.189,.62,.302,.116,5);
      nub.name='Home bar';
    }
    if(label==='caps lock'){
      const lamp=part(markers,button,'Lock indicator',[
        [0,0],[.656,0],[.653,.068],[.617,.109],[.562,.129],[.46,.136],[0,.138]
      ],28);
      lamp.position.set(.001*(x-w*.5+4.08),.001*rest,.001*(z-4.53));
    }
  }
  cap(mask,border.at(-1),holes);
  cap(mask,border[0],under,1,-1);
  const keyGeometry=soften(body.geometry());
  const normals=keyGeometry.attributes.normal;
  for(const [i,x,z] of dish){
    const h=Math.hypot(x,1,z);normals.setXYZ(i,x/h,1/h,z/h);
  }
  // Conform the whole marker to the already triangulated dish, not just
  // its centre. Solve against a copy in keyboard space before attachment.
  const seat=new T.Mesh(keyGeometry,caps);
  for(const m of [...markers.children]){
    m.updateMatrixWorld(true);
    const fit=patch(m,[seat]),origin=m.position,p=m.geometry.attributes.position;
    for(let i=0;i<p.count;i++){
      const h=fit.height({x:1000*(p.getX(i)+origin.x),z:1000*(p.getZ(i)+origin.z)});
      p.setY(i,p.getY(i)+h*.001-origin.y);
    }
    seatOn(m,fit);soften(m.geometry);
    g.add(m);
  }
  mesh(g,caps,keyGeometry);
  mesh(g,frame,soften(mask.geometry()));
  plate(g,black,0,9.216,Z,279.2,.538,108.6,4.5,.17);
}
