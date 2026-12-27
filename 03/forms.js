// Small-scale modelling in millimetres. Share vertices along each boundary
// so normals, shadow geometry and the GI solver see the same continuous form.
import * as T from '../vendor/three.module.js';
export const tau=2*Math.PI;
export const mix=(a,b,t)=>a+(b-a)*t;
export const clamp=x=>Math.min(1,Math.max(0,x));
export const smooth=x=>clamp(x)**2*(3-2*clamp(x));
export const rnd=seed=>()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
export const repeat=(n,fn)=>Array.from({length:n},(_,i)=>fn(i,i/n));
export function place(parent,obj,x=0,y=0,z=0){
  obj.position.set(x*.001,y*.001,z*.001);
  parent.add(obj);
  return obj;
}
export function group(parent,name,x,y,z,yaw=0){
  const g=place(parent,new T.Group(),x,y,z);
  g.rotation.y=yaw;g.name=name;
  return g;
}
export function mesh(parent,mat,geometry,x,y,z){
  const obj=place(parent,new T.Mesh(geometry,mat),x,y,z);
  obj.name=mat.userData.finish||'';
  return obj;
}
export function material(mat,name,kind,color,options={},albedo=color){
  const m=mat(kind,color,options);
  Object.assign(m.userData,{finish:name,fine:true,albedo});
  return m;
}
export class Skin{
  constructor(){this.p=[];this.uv=[];this.index=[]}
  add(x,y,z,u=0,v=0){
    this.p.push(x*.001,y*.001,z*.001);
    this.uv.push(u,v);
    return this.uv.length/2-1;
  }
  quad(a,b,c,d){
    if(a!==b&&b!==c&&c!==a)this.index.push(a,b,c);
    if(c!==d&&d!==a&&a!==c)this.index.push(c,d,a);
  }
  bridge(a,b,reverse=false,closed=true){
    if(a.length!==b.length)throw Error('Unmatched rings');
    if(reverse)[a,b]=[b,a];
    for(let i=0;i<a.length-Number(!closed);i++){
      const j=(i+1)%a.length;
      this.quad(a[i],b[i],b[j],a[j]);
    }
    return b;
  }
  geometry(){
    const g=new T.BufferGeometry();
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3));
    g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2));
    g.setIndex(this.index);g.computeVertexNormals();
    return g;
  }
  attach(parent,mat,...offset){return mesh(parent,mat,this.geometry(),...offset)}
}
export function turn(rows,n=72,point=(r,y,a)=>[r*Math.cos(a),y,r*Math.sin(a)]){
  const body=new Skin();
  let prev;
  for(const [r,y,...values] of rows){
    const ring=r===0?Array(n).fill(body.add(...point(0,y,0,...values))):
      repeat(n,(_,t)=>body.add(...point(r,y,t*tau,...values)));
    if(prev)body.bridge(prev,ring);
    prev=ring;
  }
  return body.geometry();
}
export function tile(bytes,w,h=w,color=false){
  const t=new T.DataTexture(new Uint8Array(bytes.buffer,bytes.byteOffset,bytes.byteLength),w,h);
  t.wrapS=t.wrapT=T.RepeatWrapping;
  t.generateMipmaps=true;t.anisotropy=8;
  t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;
  if(color)t.colorSpace=T.SRGBColorSpace;
  t.needsUpdate=true;
  return t;
}
