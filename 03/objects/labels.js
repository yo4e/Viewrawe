// Pierced label holders with a rolled lip, a recessed paper slip and a
// separate finger rail below. Positive Y becomes +Z at the front.
import * as T from '../../vendor/three.module.js';
import {Skin,group,mesh,material} from '../forms.js';
import {join,cap,path,waist,soften,strand} from '../mill.js';
import {sheet} from './papers.js';
import {alloys,revolving,slottedScrew} from './brasses.js';

function script(){
  if(typeof document==='undefined')return new T.Texture();
  const w=768,h=432;
  const tile=document.createElement('canvas');
  tile.width=w;tile.height=h;
  const c=tile.getContext('2d',{willReadFrequently:true});
  c.lineWidth=1.65;c.strokeStyle=c.fillStyle='#fff';
  c.textBaseline='middle';c.textAlign='center';
  c.font='italic 127px Georgia, serif';
  for(const [i,text] of ['Maps','Letters'].entries()){
    c.save();c.translate(384,108+216*i);
    c.strokeRect(-334,-78,668,156);
    c.rotate(i?.004:-.008);
    c.fillText(text,0,4,474);
    for(const sign of [-1,1]){
      c.save();c.scale(sign,1);c.translate(270,0);
      c.beginPath();c.moveTo(-22,0);c.lineTo(22,0);c.stroke();
      c.rotate(Math.PI/4);c.fillRect(-5.6,-5.6,11.2,11.2);c.restore();
    }
    c.restore();
  }
  const data=c.getImageData(0,0,w,h),ink=new Uint8Array(w*h);
  for(let i=0;i<ink.length;i++)ink[i]=data.data[4*i+3];
  const t=new T.DataTexture(ink,w,h,T.RedFormat);
  t.anisotropy=8;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.generateMipmaps=t.needsUpdate=true;
  return t;
}

export function surround(){
  const s=new Skin(),outer=path(77,28,4.38,8),inner=path(57.8,16.6,.947,6);
  const edge=(x,z,y,wear)=>[wear,0];
  const rim=waist(s,outer,[[0,.681,.91],[.087,.29,.63],[.288,.05,.43],[.621,0,.31],
    [.882,.114,.21],[1.046,.36,.067],[1.173,.75,.05],[1.213,1.371,.28],[1.246,1.82,.524],[1.294,2.64,.37]],0,0,edge);
  const aperture=waist(s,inner,[[0,-.62,.92],[.391,-.37,.76],[.519,-.071,.71],[.743,.0,.362],
    [2.377,0,.296],[2.617,-.196,.037],[2.729,-.493,.016],[2.687,-.82,.051],
    [2.437,-1.04,.237],[2.24,-1.11,.581],[2.023,-1.26,.692],[1.76,-1.49,.671],
    [1.45,-1.96,.47],[1.294,-2.74,.248]],0,0,edge);
  join(s,rim);join(s,aperture,true);
  cap(s,rim[0],[aperture[0]],1,-1);cap(s,rim.at(-1),[aperture.at(-1)]);
  return soften(s.geometry()).rotateX(Math.PI/2);
}

export function trays(g,kit,mat){
  const a=alloys(mat),surrounds=surround();
  const label=material(mat,'slip','plain',0xf3e0b2,{map:script(),roughness:.832});
  const front=kit.timber(0x824827,.374);
  front.userData.receive=['tags'];
  for(const [i,x] of [-219.5,42].entries()){
    const t=group(g,'Card index',x,45.5,0);
    kit.board(t,kit.liner,0,0,-76,246.8,65.6,125,.8,0,30);
    kit.board(t,front,0,0,-7,245,62.8,18,2.46,0,17);
    mesh(t,a.cast,surrounds,0,5.97,2);
    const card=sheet(18,8,(u,v,f,step)=>[
      (u-.5)*(58.12+step),f*.234,(v-.5)*(16.99+step),u,(i+v)*.5
    ],[[.13,.067],[.87,.067]]);
    mesh(t,label,card.rotateX(Math.PI/2),0,5.97,2.012);
    for(const sign of [-1,1]){
      const px=33.66*sign;
      revolving(t,a.old,px,5.97,2,[[0,1.2],[2.83,1.2,.59],[2.98,1.385,.26],[2.784,1.569,.18],[2.41,1.61,.39],[0,1.61,.73]],2,28);
      slottedScrew(t,a,px,5.97,3.591,.48+i*.81-.287*sign,2.47);
      revolving(t,a.cast,sign*27.4,-13.21,2,[[0,0],[4.38,0,.48],[4.614,.491,.44],[4.196,.926],[3.421,1.23,.18],
        [2.89,1.79,.24],[2.864,3.44,.31],[0,3.44,.23]],2,23);
    }
    strand(t,a.bright,2.351,[
      [-27.4,-13.21,4.1],[-27.4,-13.21,8.941],[-26.8,-13.61,11.68],
      [-25.2,-14.1,13.83],[-22.36,-14.7,14.8],[-16.32,-14.82,15.19],
      [0,-14.91,15.39],[16.32,-14.82,15.19],[22.36,-14.7,14.8],
      [25.2,-14.1,13.83],[26.8,-13.61,11.68],[27.4,-13.21,8.941],[27.4,-13.21,4.1]
    ],52,16);
  }
}
