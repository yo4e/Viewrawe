// Close-range wool. The baked mesh is immutable. Only the visible tufts
// occupy the dynamic instance buffer, and all tufts share a single draw.
import * as T from '../vendor/three.module.js';

const stride=16, pad=.0025;
const linear=new Float32Array(256);
for(let i=0;i<256;i++){
  const c=i/255;
  linear[i]=c<.04045?c/12.92:Math.pow((c+.055)/1.055,2.4);
}

// Build a small area distribution in each spatial cell. The triangle
// belongs to just one cell, whose bounds enclose the entire triangle.
function patches(knits){
  const bins=new Map(),a=new T.Vector3(),b=a.clone(),c=a.clone(),e=a.clone(),f=a.clone();
  const cell=(a,b,c)=>Math.floor((a+b+c)/(.022*3));
  for(const {mesh:{geometry:g,material:m},ix} of knits){
    const {position,normal,uv,bounce}=g.attributes;
    const src={p:position.array,n:normal.array,t:uv.array,b:bounce.array,
      image:m.map?.image,color:m.color,scale:bounce.normalized?4/(255*255):4};
    for(let k=0;k<ix.length;k+=3){
      a.fromBufferAttribute(position,ix[k]);
      b.fromBufferAttribute(position,ix[k+1]);
      c.fromBufferAttribute(position,ix[k+2]);
      const area=e.subVectors(b,a).cross(f.subVectors(c,a)).length()*.5;
      if(!(area>0))continue;
      const key=cell(a.x,b.x,c.x)*65536+cell(a.y,b.y,c.y)*256+cell(a.z,b.z,c.z);
      if(!bins.has(key))bins.set(key,{seed:(Math.imul(key,1103515245)+12345)>>>0,
        tris:[],area:0,box:new T.Box3(),count:0,cache:null,used:0});
      const patch=bins.get(key);
      patch.box.expandByPoint(a).expandByPoint(b).expandByPoint(c);
      patch.area+=area;
      patch.tris.push({src,a:ix[k],b:ix[k+1],c:ix[k+2],sum:patch.area});
    }
  }
  for(const patch of bins.values()){
    patch.box.expandByScalar(pad);
    patch.centre=patch.box.getCenter(new T.Vector3());
  }
  return Array.from(bins.values());
}

// A repeatable prefix for each cell keeps existing hairs in place as
// density changes. Interpolate irradiance in linear space before repacking.
function populate(patch,count){
  let x=patch.seed;
  const random=()=>((x=Math.imul(x,1664525)+1013904223>>>0)/4294967296);
  const data=new Float32Array(stride*count),tris=patch.tris;
  for(let i=0;i<data.length;i+=stride){
    const pick=random()*patch.area;
    let lo=0,hi=tris.length-1;
    while(lo<hi){
      const m=(lo+hi)>>1;
      if(pick<tris[m].sum)hi=m;
      else lo=m+1;
    }
    const {src,a,b,c}=tris[lo],{p,n,t,b:light,image,color,scale}=src;
    const r=Math.sqrt(random()),u=1-r,v=r*random(),w=r-v;
    for(let j=0;j<3;j++){
      const A=a*3+j,B=b*3+j,C=c*3+j;
      data[i+j]=p[A]*u+p[B]*v+p[C]*w;
      data[i+3+j]=n[A]*u+n[B]*v+n[C]*w;
      const l=light[A],m=light[B],h=light[C];
      data[i+6+j]=Math.sqrt((l*l*u+m*m*v+h*h*w)*scale)*.5;
    }
    let yarn=.68;
    if(image?.data){
      const s=t[2*a]*u+t[2*b]*v+t[2*c]*w;
      const q=t[2*a+1]*u+t[2*b+1]*v+t[2*c+1]*w;
      const tx=Math.floor((s-Math.floor(s))*image.width);
      const ty=Math.floor((q-Math.floor(q))*image.height);
      yarn=linear[image.data[4*(tx+ty*image.width)]];
    }
    const dye=(.17+.89*yarn)*(.77+random()*.66);
    data[i+9]=color.r*dye;data[i+10]=color.g*dye;data[i+11]=color.b*dye;
    const angle=6.2831853*random();
    data[i+12]=Math.cos(angle);data[i+13]=Math.sin(angle);
    data[i+14]=(.00023+.00049*random()+.0013*random()**18)*(.69+.37*yarn);
    data[i+15]=random();
  }
  return data;
}

function pile(scene,base,limit){
  const geometry=new T.InstancedBufferGeometry();
  const buffer=new T.InstancedInterleavedBuffer(new Float32Array(stride*limit),stride);
  buffer.setUsage(T.DynamicDrawUsage);
  // A tapered five-triangle ribbon. The centreline is a bent curve in
  // object space, only its cross section is oriented toward the camera.
  geometry.setAttribute('position',new T.Float32BufferAttribute([
    0,-1,0, 0,1,0, .34,-1,0, .34,1,0, .68,-1,0, .68,1,0, 1,0,0
  ],3));
  geometry.setIndex([0,2,1,1,2,3,2,4,3,3,4,5,4,6,5]);
  for(const [key,offset] of [['rootPoint',0],['normal',3],['bounce',6],['color',9],['curl',12]]){
    geometry.setAttribute(key,new T.InterleavedBufferAttribute(buffer,offset===12?4:3,offset));
  }
  const material=new T.MeshStandardMaterial({vertexColors:true,side:T.DoubleSide,roughness:.97});
  material.customProgramCacheKey=()=>'wool-pile';
  material.onBeforeCompile=(s,renderer)=>{
    // Share the cloth's daylight, shadows, nap response and baked GI uniforms.
    // The vertex dye already contains the sampled textile colour.
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','');
    base.onBeforeCompile(s,renderer);
    s.vertexShader='attribute vec3 rootPoint; attribute vec4 curl;\n'+s.vertexShader
      .replace('#include <beginnormal_vertex>',`
        vec3 axis=normalize(normal);
        vec3 sideU=normalize(cross(axis,abs(axis.y)>.92?vec3(0.,0.,1.):vec3(0.,1.,0.)));
        vec3 sideV=cross(axis,sideU);
        vec3 lean=sideU*curl.x+sideV*curl.y;
        vec3 eyeDir=normalize(cameraPosition-rootPoint);
        float t=position.x;
        vec3 initial=axis*(.81+.23*curl.w)+lean*.52;
        vec3 bend=lean*(.19+.38*curl.w)-axis*(.18+.64*curl.w)+cross(axis,lean)*(.57*curl.w-.28);
        vec3 strand=rootPoint+curl.z*(t*initial+t*t*bend)-.000018*axis;
        vec3 tangent=initial+2.*t*bend;
        vec3 across=cross(eyeDir,tangent);
        float halfWidth=.000026*(.82+.53*curl.w)*(1.-.65*t);
        strand+=position.y*halfWidth*across*inversesqrt(max(.00001,dot(across,across)));
        vec3 objectNormal=normalize(axis+lean*.21+eyeDir*(.07+.15*t));
      `).replace('#include <begin_vertex>','vec3 transformed=strand;')
        .replace('vRoom=position;', 'vRoom=strand;');
  };
  const mesh=new T.Mesh(geometry,material);
  mesh.name='Wool fibres';
  // An individual fibre is thinner than the depth kernel used by the
  // screen-space contact pass. Keep the weave as the continuous receiver.
  material.depthWrite=false;
  mesh.renderOrder=2;
  mesh.receiveShadow=true;
  mesh.frustumCulled=false;
  mesh.matrixAutoUpdate=false;
  mesh.raycast=()=>{};
  scene.add(mesh);
  return {mesh,buffer};
}

export function fibres(scene,groups){
  // Preserve the full triangle list before view culling can rewrite the
  // draw indices. Vertex and lighting buffers are shared with the cloth.
  const knits=groups.filter(o=>o.material.userData.kind==='knit'&&o.geometry.attributes.bounce)
    .map(mesh=>({mesh,ix:mesh.geometry.index.array.slice()}));
  const limit=globalThis.matchMedia?.('(pointer:coarse)').matches?16000:46080;
  const delta=new T.Vector3(),axis=new T.Vector3();
  let bins,batch,frame=0,active=false;
  return function update(camera,height,frustum,enabled=true){
    // The representative 0.5 mm strand must subtend a pixel. Reject
    // distant groups before touching per-triangle data.
    const ppm=.5*height*camera.projectionMatrix.elements[5];
    if(!enabled||!knits.length||!knits.some(({mesh})=>mesh.visible&&mesh.geometry.boundingBox.distanceToPoint(camera.position)<ppm*.00052)){
      if(batch)batch.mesh.visible=false;
      return 0;
    }
    if(!bins)bins=patches(knits);
    camera.getWorldDirection(axis);
    let request=0;
    for(const bin of bins){
      bin.wanted=0;
      if(!frustum.intersectsBox(bin.box))continue;
      const depth=delta.subVectors(bin.centre,camera.position).dot(axis);
      const px=.0005*ppm/Math.max(.035,depth);
      if(px<1)continue;
      bin.wanted=bin.area*Math.min(4e6,134000*(px-1)**1.75);
      request+=bin.wanted;
    }
    const ratio=Math.min(1,limit/Math.max(1,request));
    let dirty=!active,count=0;
    for(const bin of bins){
      // Quantisation prevents subpixel jitter from forcing new uploads.
      const n=16*Math.floor(ratio*bin.wanted/16);
      if(n!==bin.count)dirty=true;
      count+=n;bin.count=n;
    }
    active=count>0;
    if(!active){if(batch)batch.mesh.visible=false;return 0}
    if(!batch)batch=pile(scene,knits[0].mesh.material,limit);
    batch.mesh.visible=true;
    if(dirty){
      const {mesh,buffer}=batch;
      let offset=0;
      frame++;
      for(const bin of bins){
        if(!bin.count){
          if(frame-bin.used>4)bin.cache=null;
          continue;
        }
        bin.used=frame;
        if(!bin.cache||bin.cache.length<bin.count*stride){
          bin.cache=populate(bin,Math.ceil(bin.count*1.16));
        }
        const n=stride*bin.count;
        if(bin.cache.length>4*n)bin.cache=bin.cache.slice(0,2*n);
        buffer.array.set(bin.cache.subarray(0,n),offset);
        offset+=n;
      }
      mesh.geometry.instanceCount=count;
      buffer.clearUpdateRanges();buffer.addUpdateRange(0,offset);buffer.needsUpdate=true;
    }
    return count*5;
  };
}
