// A supplementary 72 × 36 mm tile. Open pores and narrow latewood streaks
// follow the long axis of the veneered desktop. One texel spans 70 microns.
// R stores reflectance variation and G/B store the slopes of the finish.
import * as T from '../vendor/three.module.js';

export function pores(){
  let seed=1337;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const w=1024,h=512;
  const a=new Float32Array(w*h);
  const index=(x,y)=>(x&(w-1))+(y&(h-1))*w;
  for(let j=0;j<h;j++){
    let streak=0;
    for(let i=0;i<w;i++){
      streak=streak*.96+(random()-.5)*.36;
      a[index(i,j)]=.15*streak+.09*(random()+random()-1);
    }
  }
  for(let j=0;j<1740;j++){
    const x=Math.floor(random()*w),y=Math.floor(random()*h);
    const length=3+Math.round(39*random()**2);
    const slope=.09*(random()-.5);
    const depth=.17+.62*random(),spread=.5+random();
    for(let i=0;i<length;i++){
      const yc=y+slope*i+.15*Math.sin(.32*i),yy=Math.floor(yc);
      const z=Math.sin(Math.PI*i/length)**.75*depth;
      for(let k=yy-2;k<=yy+2;k++)a[index(i+x,k)]-=z*Math.exp(-(((k-yc)/spread)**2));
    }
  }
  const pixels=new Uint8ClampedArray(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const p=index(x,y),k=4*p;
    pixels[k]=128+a[p]*123;
    pixels[k+1]=128+(a[index(x-1,y)]-a[index(x+1,y)])*103;
    pixels[k+2]=128+(a[index(x,y-1)]-a[index(x,y+1)])*103;
    pixels[k+3]=255;
  }
  const t=new T.DataTexture(new Uint8Array(pixels.buffer),w,h);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.generateMipmaps=true;t.anisotropy=8;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  t.needsUpdate=true;return t;
}
