// Layout adapted from the 02 house design. Retain the printed foil,
// ivory and ink skips as separate linear masks for the material.
import * as T from '../../vendor/three.module.js';
import {rnd as random} from '../forms.js';
export function printDie(perimeter){
  if(typeof document==='undefined')return null;
  const {sin,cos,PI}=Math;
  const w=1792,h=896,rnd=random(229),front=11.26,back=-18.83;
  const canvas=document.createElement('canvas');
  canvas.width=w;canvas.height=h;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  ctx.scale(w/perimeter,h/(front-back));ctx.translate(perimeter*.5,0);
  const gold='#f00',ivory='#0f0',cut='#00f';
  ctx.fillStyle='#000';
  ctx.fillRect(-perimeter*.5,0,perimeter,30);
  ctx.fillStyle=gold;
  for(const [y,d] of [[1.02,.279],[1.79,.096],[28.21,.096],[28.98,.279]])
    ctx.fillRect(-perimeter*.5,y-d/2,perimeter,d);
  ctx.textBaseline='middle';ctx.textAlign='center';
  function print(text,y,size,tracking,face,colour){
    // Work at a useful font size even on devices that clamp small fonts.
    ctx.save();ctx.translate(0,y);ctx.scale(.01,.01);
    ctx.font=100*size+'px '+face;
    const advance=Array.from(text,ch=>ctx.measureText(ch).width+tracking*100);
    let x=(tracking*100-advance.reduce((a,b)=>a+b,0))*.5;
    ctx.fillStyle=colour;
    Array.from(text,(ch,i)=>{
      ctx.fillText(ch,x+(advance[i]-tracking*100)*.5,0);
      x+=advance[i];
    });
    ctx.restore();
  }
  ctx.fillStyle=gold;
  ctx.save();ctx.translate(0,5.15);
  ctx.beginPath();
  for(let i=0;i<16;i++){
    const r=i%2?.39:i%4?.92:1.5;
    ctx.lineTo(r*cos(i*PI/8),r*sin(i*PI/8));
  }
  ctx.fill();ctx.restore();
  for (const s of [-1,1]) ctx.fillRect(s*3.38-1.6,5.08,3.2,.112);
  print('VIEWRAWE',8.03,1.33,.32,'Georgia,serif',gold);
  print('Nº 20',13.31,5.13,.03,'Georgia,serif',ivory);
  print('PLASTIC',19.26,1.87,.48,'sans-serif',ivory);
  print('ERASER',21.98,1.87,.54,'sans-serif',ivory);
  ctx.fillStyle=gold;ctx.fillRect(-2.35,24.84,4.7,.135);
  for (const s of [-1,1]){
    ctx.save();ctx.translate(s*perimeter*.25,15.16);ctx.rotate(s*PI/2);
    print('Nº 20     •     SOFT',.02,1.5,.17,'Georgia,serif',gold);
    ctx.restore();
  }
  ctx.lineCap='round';ctx.strokeStyle=cut;
  for(let i=0;i<694;i++){
    const x=(rnd()-.5)*perimeter;
    const y=i%3 ? (i%2===0?0:30)+(rnd()-.5)*1.28 : rnd()*30;
    ctx.lineWidth=.013+.057*rnd()**2;
    ctx.beginPath();ctx.moveTo(x,y);
    ctx.lineTo(x+.54*rnd()**3,y+.19*rnd()-.09);ctx.stroke();
  }
  const t=new T.CanvasTexture(canvas);
  t.anisotropy=8;
  return t;
}
