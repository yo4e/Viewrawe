// Orthographic side profiles of the actual temple triangles, in mm.
// Reflect one side for comparison. The room geometry never moves.
import * as T from '../../vendor/three.module.js';
import {writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {mat} from './model.mjs';
import {spectacles} from '../objects/optic.js';

const profiles=[];
for(const revised of [false,true]){
  const g=new T.Group();spectacles(g,mat,revised);g.updateMatrixWorld(true);
  let group;
  for(const mesh of g.children){
    if(mesh.name==='Folded temple'){
      const pin=mesh.position.clone().multiplyScalar(1000);
      group={revised,pin,side:Math.sign(pin.x),parts:[]};
      profiles.push(group);
    }
    if(!['Temple core','Ferrule','acetate'].includes(mesh.name))continue;
    const {pin,side}=group;
    const p=mesh.geometry.attributes.position,I=mesh.geometry.index.array;
    const points=Array.from({length:p.count},(_,i)=>{
      const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(mesh.matrixWorld);
      v.multiplyScalar(1000).sub(pin);
      const z=v.z;
      v.applyAxisAngle(new T.Vector3(0,0,1),side*86*Math.PI/180);
      assert(Math.abs(v.z-z)<1e-10);
      return [-v.y,v.z];
    });
    // Intersect every projected edge with vertical scan lines, retaining
    // extrema only. The drilled cavity is hidden by the outer wall.
    const step=.125, low=[],high=[];
    function add(a,b){
      if(a[0]>b[0])[a,b]=[b,a];
      if(a[0]===b[0])return;
      for(let i=Math.ceil(a[0]/step);i<=Math.floor(b[0]/step);i++){
        const z=a[1]+(b[1]-a[1])*(i*step-a[0])/(b[0]-a[0]);
        low[i]=Math.min(low[i]??Infinity,z);
        high[i]=Math.max(high[i]??-Infinity,z);
      }
    }
    for(let i=0;i<I.length;i+=3){
      const a=points[I[i]],b=points[I[i+1]],c=points[I[i+2]];
      add(a,b);add(b,c);add(c,a);
    }
    const first=low.findIndex(v=>v!==undefined);
    assert(first>=0&&high.length===low.length);
    const indices=Array.from({length:low.length-first},(_,i)=>i+first);
    assert(indices.every(i=>Number.isFinite(low[i]+high[i])));
    const outline=limit=>indices.reduce((list,i)=>{
      const p=[i*step,limit[i]];
      if(list.length>=2){
        const [a,b]=list.slice(-2);
        if(Math.abs((p[1]-a[1])*(b[0]-a[0])/(p[0]-a[0])+a[1]-b[1])<.00015)list.pop();
      }
      list.push(p);return list;
    },[]);
    const polygon=outline(low).concat(outline(high).reverse());
    group.parts.push({name:mesh.name,polygon});
    if(mesh.name==='acetate'){
      group.tip=points.at(-1);
      const end=Math.round((group.tip[0]-10)/step);
      group.fall=group.tip[1]-.5*(high[end]+low[end]);
    }
  }
}
assert.equal(profiles.length,4);
for(const a of profiles){
  assert.equal(a.parts.length,3);
  const up=!a.revised&&a.side<0;
  assert(up?a.tip[1]<-14&&a.fall<0:a.tip[1]>15&&a.fall>0);
  if(a.revised)assert(a.tip[1]<19&&a.fall>7&&a.fall<12);
  console.log(a.revised?'revised':'preview',a.side<0?'front left':'front right',
    'mm below pin',a.tip[1].toFixed(4),'last 10 mm',a.fall.toFixed(4));
}
const w=1280,h=738;
const inks=['#ad773c','#c79c5b','#643d2d'];
const f=x=>Number(x.toFixed(2));
const tag=(x,y,t,size=20,color='#292a22',weight=400,anchor='start')=>
  `<text x="${x}" y="${y}" fill="${color}" text-anchor="${anchor}" font-size="${size}" font-weight="${weight}">${t}</text>`;
let graphic=`<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img">
<title>眼鏡のつるを開いた時の形</title>
<desc>蝶番を原点にして、つるの三角形を真横から投影。旧版の上向きの耳当てが、修正後は下向きになる。</desc>
<rect width="${w}" height="${h}" fill="#f6f3eb"/>
<g font-family="Hiragino Sans, Noto Sans JP, system-ui, sans-serif">
${tag(54,53,'つるを開いて、真横から見る',32,'#232b23',600)}
${tag(1225,48,'VIEWRAWE   /   03',18,'#796d5b',600,'end')}
${tag(55,94,'左右とも、図の左が蝶番、右が耳の側。細い横線は蝶番の中心の高さ。',19,'#5e5b50')}
<path d="M54 119H1226 M640 140V668" fill="none" stroke="#d9d2c2"/>
${tag(54,164,'公開途中版',23,'#785034',600)}
${tag(678,164,'修正版',23,'#235846',600)}
`;
for(const {tip,side,revised,parts} of profiles){
  const x=revised?680:56,y=side<0?302:514;
  const s=3.82;
  const tx=x+s*tip[0],ty=y+s*tip[1];
  const col=revised?'#235846':'#8c4c30';
  graphic+=tag(x,y-89,side<0?'正面から見て左の蝶番':'正面から見て右の蝶番',18,'#625e54');
  graphic+=tag(x+538,y-89,(tip[1]<0?'上へ ':'下へ ')+Math.abs(tip[1]).toFixed(2)+' mm',23,col,600,'end');
  graphic+=`<path d="M${x} ${y}h538" stroke="#afa693" stroke-dasharray="6 6" stroke-width="1.4"/>
  <path d="M${f(tx+18)} ${y}V${f(ty)}m-6 0h12M${f(tx+12)} ${y}h12" stroke="${col}" stroke-width="1.8" fill="none"/>`;
  parts.forEach(({polygon},j)=>{
    const pts=polygon.map(([u,z])=>[f(x+s*u),f(y+s*z)].join(',')).join(' ');
    graphic+=`<polygon fill="${inks[j]}" points="${pts}"/>\n`;
  });
  graphic+=`<rect x="${x-6}" y="${y-9}" width="13" height="18" rx="3" fill="#a57034"/>
  <circle cx="${x}" cy="${y}" r="2.6" fill="#fff6d5"/>
  <circle cx="${f(tx)}" cy="${f(ty)}" r="3.3" fill="${col}"/>\n`;
}
graphic+=tag(55,710,'3D形状から計算した側面図　／　開き角 各86°　／　数値は蝶番の中心から耳当て先端の中心までの高低差',17,'#625e54');
graphic+='</g>\n</svg>\n';
if(process.argv[2])writeFileSync(process.argv[2],graphic);
