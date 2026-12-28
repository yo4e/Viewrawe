// Original die drawn in millimetres. The mask records the hot-stamped
// portion of the cover, leaving the woven support to a separate shader.
import * as T from '../../vendor/three.module.js';
import {Skin,group,material,mesh,repeat,mix,rnd,tau} from '../forms.js';
import {plate,path,join,cap,soften} from '../mill.js';
import {spectacles} from './optic.js';
const {sin,cos,PI}=Math;
function gilding(){
  if(typeof document==='undefined')return new T.Texture();
  const k=matchMedia('(pointer:coarse)').matches?6:10;
  const w=164*k,h=216*k;
  const paper=document.createElement('canvas');
  paper.width=w;paper.height=h;
  const c=paper.getContext('2d',{willReadFrequently:true});
  c.scale(k,k);c.translate(82,108);
  c.lineJoin='round';c.lineCap='round';c.fillStyle=c.strokeStyle='#fff';
  const random=rnd(1917);
  function line(x,y,X,Y,width=.19){
    c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(X,Y);c.stroke();
  }
  function point(x,y,r){c.beginPath();c.arc(x,y,r,0,tau);c.fill()}
  function letters(y,str,size,spacing){
    c.font='500 '+size*100+'px Georgia,serif';
    c.textBaseline='middle';c.textAlign='center';
    c.save();c.scale(.01,.01);
    const runs=Array.from(str,t=>[t,c.measureText(t).width]);
    let x=-(runs.reduce((n,[,v])=>n+v,0)+(runs.length-1)*spacing*100)/2;
    for(const [s,u] of runs){c.fillText(s,x+u/2,y*100);x+=u+spacing*100}
    c.restore();
  }
  for(const [margin,width] of [[8.46,.26],[9.41,.69],[10.92,.16],[13.84,.19]]){
    c.lineWidth=width;
    c.strokeRect(-82+margin,-108+margin,164-margin*2,216-margin*2);
  }
  for(let i=-23;i<=23;i++)for(const s of [-1,1])point(i*2.768,s*95.63,.182);
  for(let i=-32;i<=32;i++)for(const s of [-1,1])point(s*69.67,i*2.768,.182);
  function leaf(h,w,vein){
    c.beginPath();c.moveTo(0,0);
    c.bezierCurveTo(-w,-h*.32,-w*.57,-h*.66,0,-h);
    c.bezierCurveTo(.42*w,-.72*h,.89*w,-.38*h,0,0);
    c.fill();
    if(vein){
      c.save();c.globalCompositeOperation='destination-out';
      line(0,-h*.083,-.07*w,-h*.77,.175);
      for(let j=1;j<4;j++)line(0,-j*h*.16,-.41*w,-j*h*.16-h*.14,.125);
      c.restore();
    }
  }
  function rosette(x,y,r){
    c.save();c.translate(x,y);
    for(let i=0;i<9;i++){
      c.rotate(tau/9);
      leaf(r*(.79+random()*.21),r*.304,true);
    }
    point(0,0,.196*r);c.restore();
  }
  function pit(x,y,angle,len,w,count){
    c.save();c.translate(x,y);c.rotate(angle);
    c.lineWidth=.249;c.beginPath();c.moveTo(0,0);c.quadraticCurveTo(-len*.104,-len*.5,0,-len);c.stroke();
    for(let j=0;j<count;j++)for(const side of [-1,1]){
      const f=.072+.89*(j+(side>0?.32:0))/count;
      const wide=w*(.074+.926*sin(f*PI)**.73)*(.907+.192*random());
      c.save();c.translate(-2*len*.104*f*(1-f),-len*f);
      c.rotate(side*(1.198-.564*f+.159*random())+.143*f);
      leaf(wide,Math.min(wide*.155,len/count*.462),wide>6);
      c.restore();
    }
    c.translate(0,-len*.967);leaf(len*.122,w*.106,false);c.restore();
  }
  for(const x of [-1,1])for(const y of [-1,1]){
    c.save();c.scale(x,y);c.translate(-61,-87);
    rosette(0,0,6.17);
    pit(3,3,PI*.51,15,3.48,7);pit(3,3,PI*.95,17,3.82,8);
    c.restore();
  }
  letters(-69.5,'FLORA',14.57,3.15);
  letters(-55.63,'ALPINA',7.34,3.86);
  for(const x of [-1,1]){
    line(3*x,-46,26*x,-46,.24);line(6*x,-45.25,22*x,-45.25,.121);
    point(x*29,-46,.65);point(x*31.1,-46,.31);
  }
  rosette(0,-45.8,2.76);
  for(const [x,y,a,l,w,n] of [
    [-2,60,-.146,86,14.6,24],[-3,55,-.618,79,12.2,21],[-3,58,-1.127,54,9.74,16],
    [2,55,.339,88,17.22,25],[1,60,.871,66,12.1,18],[2,59,1.338,46,7.97,13]
  ])pit(x,y,a,l,w,n);
  line(-3,55,3,70,.47);line(6,55,-2,69,.49);
  for(const x of [-1,1]){
    line(6*x,64,37*x,64,.42);line(12*x,65.35,36*x,65.35,.149);
    rosette(x*41,64,3.06);
  }
  letters(81.1,'MCMXXVI',4.36,1.27);
  const mask=new Uint8Array(w*h),raw=c.getImageData(0,0,w,h).data;
  for(let i=0;i<mask.length;i++)mask[i]=raw[4*i+3];
  paper.width=1;paper.height=1;
  const t=new T.DataTexture(mask,w,h,T.RedFormat);
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.anisotropy=8;
  t.generateMipmaps=t.needsUpdate=true;
  return t;
}

function leaves(g,mat){
  const s=new Skin(),seed=rnd(959);
  const outline=path(157.8,208.46,1.54,5,6.41);
  const count=16,bound=[];
  // Slightly concave fore edge. Independent gathered sections survive
  // silhouette views, while finer page lines come from the cut-edge BRDF.
  for(let j=0;j<count;j++){
    const drift=(seed()-.5)*.294;
    for(const [q,step] of [[.0,.18],[.082,.027],[.32,0],[.73,.021],[.91,.051]]){
      const f=(j+q)/count;
      const row=outline(step+.18-drift).map(([x,z])=>{
        const h=3.61+21.94*f+sin(f*PI)*(.023*sin(.106*x)+.026*cos(z*.164));
        return s.add(x-1.52*sin(f*PI)+.57,h,z+.041*sin(.479*j),j+q,0);
      });
      bound.push(row);
    }
  }
  bound.push(outline(.372).map(([x,z])=>s.add(x+.57,25.55,z,count,0)));
  join(s,bound);cap(s,bound[0],[],1,-1);cap(s,bound.at(-1));
  mesh(g,material(mat,'leaves','plain',0xe7ce9d,{roughness:.82}),soften(s.geometry()));
}

function spine(g,linen){
  const s=new Skin(),rows=[];
  const contour=[[-107.94,-1.1],[-107.79,-.62],[-107.48,-.26],[-107.04,-.063],[-106.4,0]];
  for(const z of [-98,-89,-61,-34,34,61,89,98]){
    for(const [offset,h] of [[-2,0],[-1.52,.052],[-1.23,.34],[-.86,.633],[0,.73],[.86,.633],[1.23,.34],[1.52,.052],[2,0]])
      contour.push([z+offset,h]);
  }
  for(const [z,h] of [...contour,[106.4,0],[107.04,-.063],[107.48,-.26],[107.79,-.62],[107.94,-1.1]]){
    const rim=repeat(37,i=>{
      const t=(i/36-.5)*PI;
      return s.add(-78.55-(7.78+h)*cos(t),14.6+(14.6+.52*h)*sin(t),z,t,z);
    });
    rim.push(s.add(-76.6,28.59,z,1.61,z),s.add(-76.6,.61,z,-1.61,z));
    rows.push(rim);
  }
  join(s,rows);cap(s,rows[0],[],2,-1);cap(s,rows.at(-1),[],2,1);
  mesh(g,linen,soften(s.geometry()));
}

export function flora(g,mat,fold=true){
  const top=material(mat,'die','plain',0x1c3d33,{roughness:.658,map:gilding()});
  top.userData.cover=true;
  const cloth=material(mat,'buckram','plain',0x1c3d33,{roughness:.77});
  plate(g,cloth,0,0,0,164,3.61,216,4.21,1.19,12);
  leaves(g,mat);
  plate(g,top,0,25.55,0,164,3.65,216,4.21,1.21,12,(x,z)=>[x/164+.5,z/216+.5]);
  spine(g,material(mat,'backstrip','plain',0x152f2b,{roughness:.671}));
  const frames=group(g,'Reading glasses',3,29.2,12,-.264);
  spectacles(frames,mat,fold);
}
