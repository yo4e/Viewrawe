// Exit surface queries for small, closed solids. Build only for objects
// explicitly selected by the caller. The vertices and shading normals
// come from the same BufferGeometry as the raster pass, in millimetres
// relative to a local origin to retain precision. Nothing is downloaded.
import * as T from '../vendor/three.module.js';

function code(n){
  n.divideScalar(Math.abs(n.x)+Math.abs(n.y)+Math.abs(n.z));
  const x=n.z<0?Math.sign(n.x||1)*(1-Math.abs(n.y)):n.x;
  const y=n.z<0?Math.sign(n.y||1)*(1-Math.abs(n.x)):n.y;
  return Math.round(2047.5*(1+x))+4096*Math.round(2047.5*(1+y));
}
function faces(o,origin,out){
  const g=o.geometry;
  const matrix=new T.Matrix3().getNormalMatrix(o.matrixWorld);
  const a=g.attributes;
  const pos=Array.from({length:a.position.count},(_,i)=>{
    const p=new T.Vector3().fromBufferAttribute(a.position,i).applyMatrix4(o.matrixWorld);
    const n=new T.Vector3().fromBufferAttribute(a.normal,i).applyNormalMatrix(matrix);
    return [...p.sub(origin).multiplyScalar(1000).toArray(),code(n)];
  });
  const I=g.index.array;
  for(let i=0;i<I.length;i+=3){
    const a=pos[I[i]],b=pos[I[i+1]],c=pos[I[i+2]];
    const box=empty();
    for(let j=0;j<3;j++){
      box[j]=Math.min(a[j],b[j],c[j]);box[j+3]=Math.max(a[j],b[j],c[j]);
    }
    box[6]=1;
    out.push({a,b,c,box,x:a[0]+b[0]+c[0],y:a[1]+b[1]+c[1],z:a[2]+b[2]+c[2]});
  }
}

function empty(){
  return [Infinity,Infinity,Infinity,-Infinity,-Infinity,-Infinity,0];
}
function expand(a,b){
  for(let i=0;i<3;i++){
    a[i]=Math.min(a[i],b[i]);a[i+3]=Math.max(a[i+3],b[i+3]);
  }
  a[6]+=b[6];return a;
}
function cost(b){
  if(!b[6])return 0;
  const x=b[3]-b[0],y=b[4]-b[1],z=b[5]-b[2];
  return (x*y+y*z+x*z)*b[6];
}
// Approximate surface area heuristic. Try eight bins on all three
// axes rather than committing to a world-axis median on rolled parts.
function divide(tris,depth){
  let split=null,best=Infinity;
  for(const axis of ['x','y','z']){
    let lo=Infinity,hi=-Infinity;
    for(const t of tris){lo=Math.min(t[axis],lo);hi=Math.max(t[axis],hi)}
    if(hi-lo<.0001)continue;
    const bins=Array.from({length:8},empty);
    const index=t=>Math.min(7,Math.floor((t[axis]-lo)*8/(hi-lo)));
    for(const t of tris)expand(bins[index(t)],t.box);
    const rights=new Float64Array(8),right=empty(),left=empty();
    for(let j=7;j>0;j--)rights[j]=cost(expand(right,bins[j]));
    for(let i=0;i<7;i++){
      expand(left,bins[i]);
      const loss=cost(left)+rights[i+1];
      if(left[6]&&left[6]<tris.length&&loss<best){
        best=loss;split={axis,i,index};
      }
    }
  }
  if(!split||depth>15){
    tris.sort((a,b)=>a.x-b.x);const m=tris.length>>1;
    return [tris.slice(0,m),tris.slice(m),'x'];
  }
  const left=[],right=[];
  for(const t of tris)(split.index(t)<=split.i?left:right).push(t);
  return [left,right,split.axis];
}

// Packed pre-order. Lower.w points beyond the subtree. A negative
// upper.w packs the right child and split axis, otherwise the leaf
// records immediately follow the two texels of the node.
function write(data,tris,stats,depth){
  const j=data.length;
  const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
  for(const {a,b,c} of tris)for(let i=0;i<3;i++){
    lo[i]=Math.min(lo[i],a[i],b[i],c[i]);hi[i]=Math.max(hi[i],a[i],b[i],c[i]);
  }
  stats.nodes++;stats.depth=Math.max(stats.depth,depth);
  const count=tris.length<=5?tris.length:0;
  data.push(...lo,0,...hi,count);
  if(count){
    for(const t of tris)data.push(...t.a,...t.b,...t.c);
  }else{
    const [left,right,axis]=divide(tris,depth);
    write(data,left,stats,depth+1);
    data[j+7]=-(data.length+('xyz'.indexOf(axis)));
    write(data,right,stats,depth+1);
  }
  data[j+3]=data.length/4;
}
export function boundaries(model,names,origin){
  const bins=new Map(names.map(k=>[k,[]]));
  model.traverse(o=>{
    if(!o.isMesh)return;
    const list=bins.get(o.material.userData.finish);
    if(list)faces(o,origin,list);
  });
  const offsets={},stats={nodes:0,depth:0,faces:0},data=[];
  for(const [name,tris] of bins){
    if(tris.length===0)throw Error('Missing solid '+name);
    offsets[name]=data.length/4;
    stats.faces+=tris.length;
    write(data,tris,stats,1);
  }
  const W=512,H=Math.ceil(data.length/(4*W));
  const pixels=new Float32Array(W*H*4);
  pixels.set(data);stats.bytes=pixels.byteLength;
  if(stats.depth>24)throw Error('Exit tree depth overflow');
  const texture=new T.DataTexture(pixels,W,H,T.RGBAFormat,T.FloatType);
  texture.needsUpdate=true;
  return {origin,offsets,stats,texture};
}

export function shells(model){
  const {origin,offsets,texture,stats}=boundaries(model,['pad','acetate'],new T.Vector3(-.831,.7992,-1.136));
  texture.userData.stats=stats;
  return {boundaryTree:{value:texture},boundaryOrigin:{value:origin},
    boundaryRoot:{value:new T.Vector2(offsets.pad,offsets.acetate)},resin:{value:1}};
}
