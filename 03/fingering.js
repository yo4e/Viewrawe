// Per-key contact estimates. Each cap has its own frame even when the
// rows stagger or the width and height change. Old, wide-area polishing
// and a newly deposited thin film have different spatial scales.
// This is a fictional distribution. No input, print or user data.
import * as T from '../vendor/three.module.js';
import {layout} from './objects/keyboard.js';
import {rnd} from './forms.js';

export function strokes(){
  const rng=rnd(29228);
  return layout().map(({x,z,w,d,label,row},id)=>{
    let wear=row===0?.048:row===1?.153:.109;
    if(label.length===1){
      if('AEIOUNSTK'.includes(label))wear=.80;
      else if('FRDYHMJ'.includes(label))wear=.54;
      else if('ZQX[]'.includes(label))wear=.185;
      else if(/[A-Z]/.test(label))wear=.354;
      else if(['←','→','↓','↑'].includes(label))wear=.243;
    }else if(['return','delete','cmd','shift'].includes(label))wear=.736;
    else if(label==='tab')wear=.415;
    else if(!label)wear=1.;
    const wide=w>19;
    // Strike Shift, Return and Delete on their inboard half.
    const inward=['shift','return','delete','tab','caps lock'].includes(label);
    const dx=(rng()-.5)*(wide?3.22:2.05)-(inward?Math.sign(x)*(w*.171):0);
    const dz=(rng()-.46)*Math.min(3.21,d*.156);
    wear=Math.min(1,wear*(.79+.433*rng()));
    return {x,z,w,d,id,label,dx,dz,wear,code:[
      Math.round(100*(x+dx)),Math.round(100*(z+dz)),id+1,
      label?Math.round(1000*wear):-1000
    ]};
  });
}

export function fingering(groups){
  const keys=strokes();
  for(const {geometry:g,material:m} of groups){
    if(m.userData.finish!=='keytop')continue;
    const a=g.attributes.uv,codes=new Int16Array(a.count*4);
    let k=0;
    for(let i=0;i<a.count;i++){
      const x=(a.getX(i)-.5)*282,z=(a.getY(i)-.5)*110-32.5;
      for(let j=0;;j++){
        const v=keys[k];
        if(Math.abs(x-v.x)<.5*v.w+.001&&Math.abs(z-v.z)<.5*v.d+.001){
          codes.set(v.code,4*i);
          break;
        }
        if(j>=keys.length-1)throw Error('Missing key '+[x,z]);
        k=(k+1)%keys.length;
      }
    }
    g.setAttribute('fingertip',new T.BufferAttribute(codes,4));
  }
}
