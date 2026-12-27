// Navigator and autofocus share a small hierarchy over the uncut
// triangles. The render index changes with each eye, light and mirror.
// A pick must also see what has just left the currently drawn frustum.
import * as T from '../vendor/three.module.js';

export const leaf=48*3,fan=6;
function hierarchy(mesh){
  const g=mesh.geometry,p=g.attributes.position.array;
  const ids=g.userData.fullIndex||g.index.array;
  const n=Math.ceil(ids.length/leaf),levels=[];
  let count=n,previous;
  while(count){
    const b=new Float32Array(6*count);
    for(let k=0;k<count;k++){
      let x=Infinity,y=Infinity,z=Infinity,X=-Infinity,Y=-Infinity,Z=-Infinity;
      if(!previous){
        const end=Math.min(ids.length,(k+1)*leaf);
        for(let i=k*leaf;i<end;i++){
          const o=3*ids[i],u=p[o],v=p[o+1],w=p[o+2];
          x=Math.min(x,u);X=Math.max(X,u);
          y=Math.min(y,v);Y=Math.max(Y,v);
          z=Math.min(z,w);Z=Math.max(Z,w);
        }
      }else{
        const end=Math.min(previous.length,6*(k+1)*fan);
        for(let o=6*k*fan;o<end;o+=6){
          x=Math.min(x,previous[o]);X=Math.max(X,previous[o+3]);
          y=Math.min(y,previous[o+1]);Y=Math.max(Y,previous[o+4]);
          z=Math.min(z,previous[o+2]);Z=Math.max(Z,previous[o+5]);
        }
      }
      const a=6*k;
      b[a]=x-5e-7;b[a+1]=y-5e-7;b[a+2]=z-5e-7;
      b[a+3]=X+5e-7;b[a+4]=Y+5e-7;b[a+5]=Z+5e-7;
    }
    previous=b;
    levels.push(b);
    count=count===1?0:Math.ceil(count/fan);
  }
  return {mesh,p,ids,levels};
}

export function survey(groups){
  const bvh=groups.map(hierarchy);
  const raycaster=new T.Ray();
  const triangle=new T.Triangle();
  const result=new T.Vector3(),centre=new T.Vector3();
  const stats={bytes:0,objects:bvh.length,tests:0};
  for(const {levels} of bvh)for(const a of levels)stats.bytes+=a.byteLength;
  const {a,b,c}=triangle;
  let vx,vy,vz,lo,hi,d2,object,face;
  function trace(data,l,start){
    const {levels,p,ids,mesh}=data;
    const boxes=levels[l],end=Math.min(start+fan,boxes.length/6);
    const {x,y,z}=raycaster.origin;
    for(let k=start;k<end;k++){
      const j=k*6;
      const ax=(boxes[j]-x)*vx,bx=(boxes[j+3]-x)*vx;
      const ay=(boxes[j+1]-y)*vy,by=(boxes[j+4]-y)*vy;
      const az=(boxes[j+2]-z)*vz,bz=(boxes[j+5]-z)*vz;
      if(Math.max(Math.min(ax,bx),Math.min(ay,by),Math.min(az,bz),lo)>
        Math.min(Math.max(ax,bx),Math.max(ay,by),Math.max(az,bz),hi)+1e-9)continue;
      if(l){trace(data,l-1,k*fan);continue}
      const limit=Math.min(ids.length,(k+1)*leaf);
      stats.tests+=(limit-k*leaf)/3;
      for(let i=k*leaf;i<limit;i+=3){
        a.fromArray(p,ids[i]*3);b.fromArray(p,ids[i+1]*3);c.fromArray(p,ids[i+2]*3);
        if(!raycaster.intersectTriangle(a,b,c,false,result))continue;
        const dist=raycaster.origin.distanceTo(result);
        if(dist>=lo&&dist<hi){
          hi=dist;object=mesh;face=i/3;
        }
      }
    }
  }
  function sphere(data,l,start){
    const {levels,p,ids}=data;
    const boxes=levels[l],end=Math.min(start+fan,boxes.length/6);
    for(let k=start;k<end;k++){
      const j=k*6;
      const x=Math.max(0,boxes[j]-centre.x,centre.x-boxes[j+3]);
      const y=Math.max(0,boxes[j+1]-centre.y,centre.y-boxes[j+4]);
      const z=Math.max(0,boxes[j+2]-centre.z,centre.z-boxes[j+5]);
      if(x*x+y*y+z*z>d2)continue;
      if(l){if(sphere(data,l-1,k*fan))return true;continue}
      const limit=Math.min(ids.length,(k+1)*leaf);
      stats.tests+=(limit-k*leaf)/3;
      for(let i=k*leaf;i<limit;i+=3){
        a.fromArray(p,ids[i]*3);b.fromArray(p,ids[i+1]*3);c.fromArray(p,ids[i+2]*3);
        triangle.closestPointToPoint(centre,result);
        if(centre.distanceToSquared(result)<=d2)return true;
      }
    }
    return false;
  }
  const invert=x=>x===0?1e30:1/x;
  function hit(origin,direction,near=0,far=Infinity,glass=false){
    raycaster.set(origin,direction);
    vx=invert(direction.x);vy=invert(direction.y);vz=invert(direction.z);
    stats.tests=0;lo=near;hi=far;object=null;
    for(const data of bvh){
      if(!glass&&data.mesh.material.transparent)continue;
      trace(data,data.levels.length-1,0);
    }
    if(!object)return null;
    return {object,faceIndex:face,point:raycaster.at(hi,new T.Vector3()),distance:hi};
  }
  function close(point,radius){
    centre.copy(point);d2=radius*radius;stats.tests=0;
    for(const data of bvh)if(sphere(data,data.levels.length-1,0))return true;
    return false;
  }
  return {hit,close,stats,bvh};
}
