import * as T from '../vendor/three.module.js';

// Project stock textures in object space before merging. End grain can
// select a different pair of axes. Author-supplied UV sets are untouched.
function project(g,width,seed) {
  g.computeBoundingBox();
  const s=g.boundingBox.getSize(new T.Vector3()).toArray();
  const axes=[0,1,2].sort((a,b)=>s[b]-s[a]);
  const {position:p,normal:n,uv}=g.attributes;
  if(g.userData.metricUV){
    for(let i=0;i<uv.count;i++)uv.setXY(i,uv.getX(i)/width+(seed*.61803)%1,uv.getY(i)/width+(seed*.3827)%1);
    return;
  }
  for(let i=0;i<p.count;i++) {
    const a=axes[0],b=axes[1],c=axes[2];
    const u=Math.abs(n.getComponent(i,a))>.78?c:a;
    const v=Math.abs(n.getComponent(i,b))>.78?c:b;
    uv.setXY(i,p.getComponent(i,u)/width+(seed*.61803)%1,p.getComponent(i,v)/width+(seed*.3827)%1);
  }
}

// Subdivide the two independent axes of each box patch. Subdividing
// long, narrow bevels isotropically would waste most of the vertex budget.
function refine(g,step) {
  if((g.type!=='BoxGeometry'&&g.type!=='RoundedBoxGeometry')||g.attributes.color)return;
  const {position:p,normal:n,uv}=g.attributes;
  if(!g.boundingBox)g.computeBoundingBox();
  if(g.boundingBox.getSize(new T.Vector3()).length()<step)return;
  const src=g.index?.array,N=src?.length??p.count;
  const P=[],U=[],B=[],ids=[];
  const v=i=>src?src[i]:i;
  const dist=(a,b)=>Math.hypot(p.getX(a)-p.getX(b),p.getY(a)-p.getY(b),p.getZ(a)-p.getZ(b));
  for(let i=0;i<N;i+=6){
    const a=v(i),b=v(i+1),c=v(i+2),d=v(i+4);
    const nx=Math.ceil(dist(a,b)/step+.0001),ny=Math.ceil(dist(a,c)/step+.0001);
    const start=P.length/3;
    function field(A,dest,size,u,t){
      for(let j=0;j<size;j++)
        dest.push((A[size*a+j]*(1-u)+A[size*b+j]*u)*(1-t)+(A[size*c+j]*(1-u)+A[size*d+j]*u)*t);
    }
    for(let y=0;y<=ny;y++)for(let x=0;x<=nx;x++){
      const u=x/nx,t=y/ny;
      field(p.array,P,3,u,t);field(n.array,B,3,u,t);field(uv.array,U,2,u,t);
      if(x<nx&&y<ny){
        const k=start+y*(nx+1)+x;
        ids.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1);
      }
    }
  }
  for(const [k,a,d] of [['position',P,3],['normal',B,3],['uv',U,2]])g.setAttribute(k,new T.Float32BufferAttribute(a,d));
  g.setIndex(ids);
}
export function compile(root) {
  root.updateMatrixWorld(true);
  const batches=new Map();
  let serial=0;
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material,g=o.geometry.clone();
    if(!g.attributes.normal)g.computeVertexNormals();
    if(!g.attributes.uv)g.setAttribute('uv',new T.BufferAttribute(new Float32Array(g.attributes.position.count*2),2));
    if(m.userData.project)project(g,m.userData.project,++serial);
    g.applyMatrix4(o.matrixWorld);
    g.computeBoundingBox();
    const c=g.boundingBox.getCenter(new T.Vector3());
    const key=[m.id,Math.floor(c.x/1.1+.4),Math.floor(c.y/1.25),Math.floor(c.z/1.1+.45)].join(',');
    if(!batches.has(key))batches.set(key,{m,parts:[]});
    refine(g,o.userData.pitch??(c.z<-.9&&c.y<1.18&&c.y>.68&&c.x<.6?.038:.092));
    batches.get(key).parts.push(g);
  });
  const groups=[];
  for(const {m,parts} of batches.values()){
    const g=new T.BufferGeometry();
    let len=0,ix=0;
    for(const p of parts){len+=p.attributes.position.count;ix+=p.index?.count??p.attributes.position.count}
    const I=new (len>65535?Uint32Array:Uint16Array)(ix);
    for(const k of ['position','normal','uv',...(m.vertexColors?['color']:[])]){
      const size=k==='uv'?2:3;
      const buf=new Float32Array(len*size);
      let base=0;
      for(const p of parts){
        const a=p.attributes[k];
        if(a)buf.set(a.array,base);
        base+=p.attributes.position.count*size;
      }
      g.setAttribute(k,new T.BufferAttribute(buf,size));
    }
    let j=0,v=0;
    for(const p of parts){
      const count=p.attributes.position.count;
      if(p.index)for(const a of p.index.array)I[j++]=v+a;
      else for(let i=0;i<count;i++)I[j++]=v+i;
      v+=count;
    }
    g.setIndex(new T.BufferAttribute(I,1));g.computeBoundingBox();g.computeBoundingSphere();
    const mesh=new T.Mesh(g,m);
    mesh.castShadow=!m.transparent;mesh.receiveShadow=true;
    mesh.matrixAutoUpdate=false;
    groups.push(mesh);
  }
  return groups;
}

export function transport(groups,bytes){
  let cursor=0;
  for(const {geometry:g} of groups){
    const len=g.attributes.position.count*3;
    const a=bytes?bytes.subarray(cursor,cursor+len):new Uint8Array(len).fill(83);
    if(a.length!==len)throw new Error('Light field length mismatch');
    g.setAttribute('bounce',new T.BufferAttribute(a,3,true));
    cursor+=len;
  }
  if(bytes&&cursor!==bytes.length)throw new Error('Stale light field');
  return cursor/3;
}
