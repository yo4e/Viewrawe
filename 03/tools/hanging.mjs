// A solid/solid test alone did not catch the visual tangent between the
// laurel print and the projecting sill. Test both the house and its image.
import assert from 'node:assert/strict';
import * as T from '../../vendor/three.module.js';
import {pictures,printPanes} from '../objects/herbarium.js';
import {plaster} from '../objects/shell.js';
import {timbers} from '../objects/timber.js';
import {casements} from '../objects/sash.js';
import {framing} from '../views.js';
import {hits} from './overlap.mjs';
const mat=(kind,color,p)=>new T.MeshStandardMaterial({color,...p});
const root=new T.Group();
plaster(root,mat);
const [{g:window}]=casements(root,mat);
const {products}=timbers(root,mat);
const rafter=products.find(p=>p.body.name.startsWith('West 1 principal')).body;
const box=o=>new T.Box3().setFromObject(o,true);
root.updateMatrixWorld(true);
const ledge=window.children.find(o=>box(o).max.z> -1.72&&box(o).min.x<-.87);
assert(ledge);
const sill=box(ledge);
const before=pictures(root,mat,{},false),after=pictures(root,mat);
root.updateMatrixWorld(true);
function hull(points){
  points.sort((a,b)=>a.x-b.x||a.y-b.y);
  const path=list=>{
    const result=[];
    for(const p of list){
      while(result.length>1){
        const a=result.at(-2),b=result.at(-1);
        if((b.x-a.x)*(p.y-a.y)>(b.y-a.y)*(p.x-a.x))break;
        result.pop();
      }
      result.push(p);
    }
    return result.slice(0,-1);
  };
  return path(points).concat(path(points.reverse()));
}
function silhouette(o,cam,W,H){
  const points=[];
  o.traverse(m=>{
    if(!m.isMesh)return;
    const data=m.geometry.attributes.position;
    for(let i=0;i<data.count;i++){
      const p=new T.Vector3().fromBufferAttribute(data,i).applyMatrix4(m.matrixWorld).project(cam);
      assert.ok(-1<p.z&&p.z<1);
      points.push(new T.Vector2(p.x*W/2,p.y*H/2));
    }
  });
  return hull(points);
}
// Largest separating-axis margin, in CSS px. Positive guarantees a
// visible gap. A negative sign means the two convex hulls overlap. Do
// not treat the latter as a measurement of overlapping object pixels.
function gap(A,B){
  let result=-Infinity;
  for(const outline of [A,B])for(let i=0;i<outline.length;i++){
    const edge=outline[i].clone().sub(outline.at(i-1));
    if(!edge.lengthSq())continue;
    const axis=new T.Vector2(-edge.y,edge.x).normalize();
    const a=A.map(p=>p.dot(axis)),b=B.map(p=>p.dot(axis));
    result=Math.max(result,Math.min(...a)-Math.max(...b),Math.min(...b)-Math.max(...a));
  }
  return result;
}
for(const [i,g] of after.entries()){
  const pane=printPanes()[i],glass=g.getObjectByName('Glazing');
  assert(pane.origin.distanceTo(glass.getWorldPosition(new T.Vector3()))<1e-6);
  const p=glass.geometry.attributes.position;
  for(let i=0;i<p.count;i++){
    const v=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(glass.matrixWorld).sub(pane.origin);
    assert(Math.abs(v.dot(pane.normal))<1e-6);
    assert(Math.abs(Math.abs(v.dot(pane.axis))-.5*pane.w)<1e-6);
    assert(Math.abs(v.dot(pane.axis.clone().cross(pane.normal)))<pane.h*.5);
  }
  if(i===2){
    assert(box(g).equals(box(before[i])));
    continue;
  }
  for(const part of g.children)for(const {body,pins} of products){
    for(const beam of [body,pins])if(beam&&box(part).intersectsBox(box(beam)))assert(!hits(part,beam));
  }
  const clearance=frame=>{
    const b=box(frame);
    const x=i?sill.min.x-b.max.x:b.min.x-sill.max.x;
    return [x,b.min.y-sill.max.y].map(v=>+(1000*v).toFixed(2));
  };
  const [dx,dy]=clearance(g);
  assert(dx>30&&dy>50);
  console.log(pane.key,'sill offsets (mm), x/y',clearance(before[i]),'to',[dx,dy]);
}
for(const [W,H] of [[1440,900],[1200,750],[390,844],[320,568]]){
  const [x,y,z,X,Y,Z,fov]=framing('attic',W/H);
  const cam=new T.PerspectiveCamera(fov,W/H,.005,32);
  cam.position.set(x,y,z);cam.lookAt(X,Y,Z);cam.updateMatrixWorld();
  const outline=o=>silhouette(o,cam,W,H);
  const front=outline(ledge),beam=outline(rafter);
  const score=([right,left])=>{
    const a=outline(left);
    return [gap(a,front),gap(a,beam),gap(outline(right),front)].map(v=>+v.toFixed(2));
  };
  const a=score(before),b=score(after);
  console.log(W,H,'left–sill / left–rafter / right–sill (px)',a,'to',b);
  assert(b[0]>a[0]+3&&b[1]>a[1]&&b[2]>3&&b[0]>3);
}
