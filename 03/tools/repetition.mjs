// Supply a rectification grid for the plate shot straight at the cup.
// Camera: [0.15,0.82,-1.195,0.15,0.82,-1.39,32], 1408 x 880.
// At fixed x,y in the material, find the frontmost actual triangle.
import {body} from '../objects/kiln.js';
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
export function positions(){
  const g=body().rotateY(-.53),p=g.attributes.position,I=g.index.array;
  const w=361,h=626,x0=-18,y0=19;
  const z=new Float64Array(w*h).fill(-1e4);
  const read=i=>new T.Vector3().fromBufferAttribute(p,i).multiplyScalar(1000);
  for(let t=0;t<I.length;t+=3){
    const a=read(I[t]),b=read(I[t+1]),c=read(I[t+2]);
    if(Math.max(a.z,b.z,c.z)<0)continue;
    const left=Math.max(0,Math.ceil(10*(Math.min(a.x,b.x,c.x)-x0)));
    const right=Math.min(w-1,Math.floor(10*(Math.max(a.x,b.x,c.x)-x0)));
    const bottom=Math.max(0,Math.ceil(10*(Math.min(a.y,b.y,c.y)-y0)));
    const top=Math.min(h-1,Math.floor(10*(Math.max(a.y,b.y,c.y)-y0)));
    if(right<left||top<bottom)continue;
    b.sub(a);c.sub(a);
    const den=b.x*c.y-b.y*c.x;
    if(den<1e-9)continue;
    for(let i=bottom;i<=top;i++)for(let j=left;j<=right;j++){
      const x=j*.1+x0-a.x,y=i*.1+y0-a.y;
      const u=(x*c.y-y*c.x)/den,v=(b.x*y-b.y*x)/den;
      if(u>=-1e-6&&v>=-1e-6&&u+v<=1.000001){
        z[i*w+j]=Math.max(z[i*w+j],a.z+b.z*u+c.z*v);
      }
    }
  }
  const samples=[];
  for(let i=0;i<h-473;i++)for(let j=0;j<w;j++){
    const q=[];
    for(const index of [i,i+473]){
      const d=z[index*w+j];
      assert.ok(d>25);
      const f=440/(Math.tan(16*Math.PI/180)*(195-d));
      q.push(703.5+f*(x0+j*.1),439.5-f*(y0+index*.1-50));
    }
    samples.push(q);
  }
  return samples;
}
if(process.argv[1].endsWith('/repetition.mjs'))process.stdout.write(JSON.stringify(positions()));
