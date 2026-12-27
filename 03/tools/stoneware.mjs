import {body} from '../objects/kiln.js';
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
// Angle between adjacent geometric normals. The mask is determined from
// each edge midpoint, independent of the order of the faces and winding.
function hinges(g){
  const {position:p}=g.attributes,I=g.index.array;
  const edges=new Map(),groups={collar:[],tail:[],strap:[],rim:[]};
  const a=new T.Vector3(),b=a.clone(),c=a.clone(),mid=a.clone();
  for(let i=0;i<I.length;i+=3){
    a.fromBufferAttribute(p,I[i]);b.fromBufferAttribute(p,I[i+1]);c.fromBufferAttribute(p,I[i+2]);
    const face=b.sub(a).cross(c.sub(a)).normalize();
    for(let j=0;j<3;j++){
      const u=I[i+j],v=I[i+(j+1)%3];
      const k=Math.min(u,v)*p.count+Math.max(u,v);
      if(!edges.has(k)){edges.set(k,face.clone());continue}
      const {x,y,z}=mid.fromBufferAttribute(p,u).add(c.fromBufferAttribute(p,v)).multiplyScalar(500);
      const region=x>53?'strap':
        x>36&&Math.abs(z)<13&&Math.abs(y-30)<13?'tail':
        x>39&&Math.abs(z)<14.5&&Math.abs(y-74)<12?'collar':
        y>86?'rim':null;
      if(region)groups[region].push(face.angleTo(edges.get(k))*180/Math.PI);
      edges.delete(k);
    }
  }
  assert.equal(edges.size,0);
  for(const key in groups){
    const list=groups[key];
    list.sort((a,b)=>b-a);
    groups[key]={edges:list.length,max:list[0],p99:list[Math.floor(list.length*.01)]};
  }
  return groups;
}
const before=hinges(body(false)),after=hinges(body());
console.log({before,after});
for(const k in before){
  assert.ok(after[k].p99<before[k].p99*.67);
  assert.ok(after[k].max<before[k].max*.8);
}
