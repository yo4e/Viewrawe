// Triangle queries in the common assembled frame. Independent of the bake.
// Used to check less obvious interfaces, including all the needle returns.
import * as T from '../../vendor/three.module.js';
function make(tris){
  const box=new T.Box3();
  for(const t of tris)box.union(t.bbox);
  if(tris.length<12)return {box,tris};
  const size=box.getSize(new T.Vector3());
  const k=size.x>size.y&&size.x>size.z?'x':size.y>size.z?'y':'z';
  const mid=Math.floor(tris.length/2),along=t=>t.bbox.min[k]+t.bbox.max[k];
  tris.sort((a,b)=>along(a)-along(b));
  return {box,children:[make(tris.slice(0,mid)),make(tris.slice(mid))]};
}
const temp=new T.Vector3(),d=temp.clone(),ray=new T.Ray();
function crosses({a,b,c},other){
  for(const [x,y] of [[a,b],[b,c],[c,a]]){
    ray.origin.copy(x);
    const len=d.subVectors(y,x).length();
    ray.direction.copy(d).normalize();
    if(ray.intersectTriangle(other.a,other.b,other.c,false,temp)&&temp.distanceTo(x)<len)return true;
  }
  return false;
}
function overlap(tree,q){
  if(!tree.box.intersectsBox(q.bbox))return false;
  if(tree.children)return tree.children.some(child=>overlap(child,q));
  return tree.tris.some(t=>q.bbox.intersectsBox(t.bbox)&&(crosses(t,q)||crosses(q,t)));
}

const registry=new WeakMap();
export function soup(o){
  if(registry.has(o))return registry.get(o);
  o.updateWorldMatrix(true,false);
  const g=o.geometry,p=g.attributes.position;
  const vertices=Array.from({length:p.count},(_,i)=>new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(o.matrixWorld));
  const count=(g.index?.count??p.count)/3;
  const at=i=>vertices[g.index?g.index.getX(i):i];
  const tris=Array.from({length:count},(_,i)=>{
    const a=at(3*i),b=at(3*i+1),c=at(3*i+2);
    return {a,b,c,i,bbox:null};
  });
  for(const t of tris){
    t.bbox=new T.Box3().setFromPoints([t.a,t.b,t.c]);
  }
  const obj={tris,vertices,tree:make(tris.slice())};
  registry.set(o,obj);return obj;
}
export function hits(o,target,all=false){
  const {tris}=soup(o),{tree}=soup(target),result=[];
  for(const q of tris)if(overlap(tree,q)){
    if(!all)return true;
    result.push(q.i);
  }
  return all?result:false;
}
export function inside(p,target){
  const {tree}=soup(target);
  ray.origin.copy(p);ray.direction.set(.78384,.43561,-.43913).normalize();
  function count(cell){
    if(!ray.intersectsBox(cell.box))return 0;
    if(cell.children)return count(cell.children[0])+count(cell.children[1]);
    let n=0;
    for(const t of cell.tris)if(ray.intersectTriangle(t.a,t.b,t.c,false,temp))n++;
    return n;
  }
  return count(tree)%2===1;
}

// For indexed meshes sharing their seam vertices. Neighbouring faces
// sharing an endpoint touch by construction. Only test unrelated faces.
export function selfCross(o,all=false){
  const {tris,tree}=soup(o),result=[];
  function visit(cell,t){
    if(!cell.box.intersectsBox(t.bbox))return false;
    if(cell.children)return cell.children.some(c=>visit(c,t));
    for(const q of cell.tris){
      if(q.i<=t.i||!q.bbox.intersectsBox(t.bbox))continue;
      if(q.a===t.a||q.b===t.a||q.c===t.a||
         q.a===t.b||q.b===t.b||q.c===t.b||
         q.a===t.c||q.b===t.c||q.c===t.c)continue;
      if(crosses(t,q)||crosses(q,t)){
        if(!all)return true;
        result.push([t.i,q.i]);
      }
    }
    return false;
  }
  for(const t of tris)if(visit(tree,t))return true;
  return all?result:false;
}

// Nearly coplanar walls can return an ill-conditioned ray parameter.
// Accept a candidate only after proving separation on a unit axis. The
// two additional in-plane families also work for coplanar triangles.
export function separation(a,b){
  const triangle=q=>[q.a,q.b,q.c];
  const edges=t=>t.map((v,i)=>v.clone().sub(t[(i+1)%3]));
  const p=triangle(a),q=triangle(b),u=edges(p),v=edges(q);
  const A=u[0].clone().cross(u[1]),B=v[0].clone().cross(v[1]);
  const directions=[A,B,...u.flatMap(d=>v.map(e=>d.clone().cross(e))),
    ...u.map(d=>A.clone().cross(d)),...v.map(d=>B.clone().cross(d))];
  const gap=Math.max(...directions.map(d=>{
    d.normalize();
    const x=p.map(t=>d.dot(t)),y=q.map(t=>d.dot(t));
    return Math.max(Math.min(...x)-Math.max(...y),Math.min(...y)-Math.max(...x));
  }));
  return gap;
}
