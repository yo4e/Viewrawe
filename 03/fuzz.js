// Projected-footprint streaming for short fibres. Quantised prefixes of
// seeded patches stay fixed in the room as the eye approaches. The shared
// index of the unculled triangles is immutable. No hair is baked twice.
import * as T from '../vendor/three.module.js';
import {rnd} from './forms.js';
export const stride=19;
const origin=new T.Vector3(),b=origin.clone(),c=origin.clone(),temp=origin.clone(),cross=origin.clone();
const fuzzSize=.023;

export function binsOf(g){
  const cells=new Map(),p=g.attributes.position;
  const index=g.userData.fullIndex||g.index.array;
  for(let k=0;k<index.length;k+=3){
    origin.fromBufferAttribute(p,index[k]);
    b.fromBufferAttribute(p,index[k+1]);c.fromBufferAttribute(p,index[k+2]);
    const size=cross.crossVectors(temp.subVectors(b,origin),cross.subVectors(c,origin)).length()*.5;
    if(!size)continue;
    temp.copy(origin).add(b).add(c).multiplyScalar(1/(3*fuzzSize));
    const id=(Math.floor(temp.x)*4096+Math.floor(temp.y))*4096+Math.floor(temp.z);
    let cell=cells.get(id);
    if(!cell){
      const seed=(Math.imul(id+91473,2654435761)+15913)>>>0;
      cell={box:new T.Box3(),seed,density:[],ids:[],axis:new T.Vector3(),area:0,count:0,cache:null,age:0,index,g};
      cells.set(id,cell);
    }
    cell.box.expandByPoint(origin).expandByPoint(b).expandByPoint(c);
    cell.area+=size;
    cell.ids.push(k);cell.density.push(cell.area);
    cell.axis.add(cross);
  }
  const out=Array.from(cells.values());
  for(const cell of out){
    cell.axis.multiplyScalar(.5/cell.area);
    cell.centre=cell.box.getCenter(new T.Vector3());cell.box.expandByScalar(.0021);
  }
  return out;
}

export function populate(cell,count,finish){
  const {g:{attributes:{position:p,normal,uv,bounce,napBias}},area,index,density,ids,seed}=cell;
  const random=rnd(seed),buf=new Float32Array(count*stride);
  const {hue,amp=.67,length=.00047,thickness=.000018,tilt=.612,paint}=finish;
  function interp(at,a,b,c,u,v,w,j){
    return at.getComponent(a,j)*u+at.getComponent(b,j)*v+at.getComponent(c,j)*w;
  }
  for(let j=0;j<count;j++){
    const offset=stride*j,t=random()*area;
    let lo=0,hi=ids.length-1;
    while(lo<hi){
      const m=(lo+hi)>>>1;
      if(density[m]<t)lo=m+1;else hi=m;
    }
    const k=ids[lo],a=index[k],b=index[k+1],c=index[k+2];
    const q=Math.sqrt(random()),u=1-q,v=q*random(),w=q-v;
    // BufferAttribute accessors handle RGB inside the RGBA interleaved
    // transport. Interpolate linear irradiance, not the stored square root.
    const tint=paint?paint(interp(uv,a,b,c,u,v,w,0),interp(uv,a,b,c,u,v,w,1)):hue;
    const gain=amp*(.58+random()**2*1.13);
    for(let i=0;i<3;i++){
      const A=bounce.getComponent(a,i),B=bounce.getComponent(b,i),C=bounce.getComponent(c,i);
      const light=4*(A*A*u+B*B*v+C*C*w);
      buf[offset+i]=interp(p,a,b,c,u,v,w,i);
      buf[offset+i+3]=interp(normal,a,b,c,u,v,w,i);
      buf[offset+i+6]=light*tint[i]*gain;
      if(napBias)buf[offset+i+16]=interp(napBias,a,b,c,u,v,w,i);
    }
    const f=random();
    buf[offset+9]=length*(.57+.71*random()+f**17*1.43);
    buf[offset+10]=thickness*(.724+.547*random());
    buf[offset+11]=tilt;
    buf[offset+12]=random()*6.283185;
    buf[offset+13]=random();
    buf[offset+14]=random()-.5;
    buf[offset+15]=random();
  }
  return buf;
}

// A bent strand, not a camera-facing card. The width vector alone faces
// the observer and represents the infinitesimal cross section. Conserve
// coverage of a sub-pixel silhouette by adjusting opacity at its tip.
function field(scene,limit,state){
  const g=new T.InstancedBufferGeometry();
  const buf=new T.InstancedInterleavedBuffer(new Float32Array(limit*stride),stride);
  buf.setUsage(T.DynamicDrawUsage);
  g.setAttribute('position',new T.Float32BufferAttribute([
    0,-1,0, 0,1,0, .39,-1,0, .39,1,0, .753,-1,0, .753,1,0, 1,0,0],3));
  g.setIndex([0,2,1,1,2,3,3,2,4,3,4,5,5,4,6]);
  for(const [i,name] of ['root','normal','irradiated','style','turning'].entries()){
    g.setAttribute(name,new T.InterleavedBufferAttribute(buf,i===4?4:3,3*i));
  }
  g.setAttribute('strandBias',new T.InterleavedBufferAttribute(buf,3,16));
  const focal={value:1};
  const shader=new T.ShaderMaterial({transparent:true,side:T.DoubleSide,depthWrite:false,
    uniforms:{focal,combing:state.combing},vertexShader:`
      uniform float focal,combing;
      attribute vec3 strandBias;
      attribute vec3 root,irradiated,style;
      attribute vec4 turning;
      varying vec4 pigment;
      void main(){
        vec3 N=normalize(normal);
        vec3 gaze=normalize(cameraPosition-root);
        vec3 T=normalize(cross(N,abs(N.y)>.931?vec3(1.,0.,0.):vec3(0.,1.,0.)));
        vec3 B=cross(N,T);
        float t=position.x;
        vec3 U=cos(turning.x)*T+sin(turning.x)*B;
        float lean=style.z;
        float drag=.152+.416*turning.y;
        vec3 tip=lean*(U*.894+T*.287+B*(.946+.122*sin(62.*root.x+31.*root.z)));
        vec3 j=N*(.963-drag*.261)+tip*.643;
        vec3 k=U*.263+(T*turning.z-B*.42)*.363-N*drag*.667;
        bool cloth=combing>.5&&dot(strandBias,strandBias)>.01;
        if(cloth){
          float height=length(strandBias);
          j=strandBias*(.945-.174*drag)+lean*U*.531*height;
          k=height*(U*.173+(T*turning.z-B*.098)*.211-N*drag*.311);
        }
        vec3 direction=j+2.*t*k;
        vec3 blade=root+style.x*(t*(j+t*k)-N*.066);
        vec3 W=cross(direction,gaze);
        W*=inversesqrt(max(1.e-8,dot(W,W)));
        float metre=max(.000003,-(viewMatrix*vec4(root,1.)).z/focal);
        float halfWidth=style.y*(1.-.741*t);
        float width=max(halfWidth,metre*.302);
        blade+=W*width*position.y;
        float edge=pow(1.-clamp(abs(dot(N,gaze)),0.,1.),1.874);
        float scattering=(.613+.493*t+.674*turning.w)+2.417*edge;
        if(cloth){
          // The exposed cylindrical sides scatter more than the cut ends.
          float cosine=dot(normalize(direction),gaze);
          scattering*=.69+.636*sqrt(max(0.,1.-cosine*cosine));
        }
        pigment=vec4(irradiated*scattering,clamp(halfWidth/width,0.,1.)*.842);
        gl_Position=projectionMatrix*viewMatrix*vec4(blade,1.);
      }
    `,fragmentShader:`
      varying vec4 pigment;
      void main(){ gl_FragColor=pigment; }
    `});
  shader.forceSinglePass=true;
  const mesh=new T.Mesh(g,shader);
  mesh.name='Short fibres';mesh.frustumCulled=false;
  mesh.matrixAutoUpdate=false;mesh.raycast=()=>{};
  mesh.layers.set(1);mesh.renderOrder=4;
  scene.add(mesh);
  return {mesh,buf,focal};
}

export function fuzz(scene,groups,camera,small,state){
  const surfaces=groups.filter(o=>o.material.userData.fuzz)
    .map(o=>({o,params:o.material.userData.fuzz,bins:null}));
  camera.layers.enable(1);
  const limit=small?32768:96256;
  const forward=new T.Vector3(),toward=forward.clone(),saved=forward.clone().set(50,0,0);
  const dir=new T.Quaternion(),survivors=[];
  let draw,stamp=0,resolution=0,wasMoving=false;
  const stats={triangles:0,clumps:0,requests:0};
  function empty(){
    if(draw)draw.mesh.visible=false;
    stats.triangles=stats.clumps=stats.requests=0;
    resolution=0;
    return 0;
  }
  function update(height,frustum){
    if(!state.detail.value||!state.fibres.value)return empty();
    const focal=height*.5*camera.projectionMatrix.elements[5],moving=state.travel.value;
    if(!moving&&!wasMoving&&focal===resolution&&saved.distanceToSquared(camera.position)<1.76e-6&&
      dir.angleTo(camera.quaternion)<.00001)return stats.triangles;
    saved.copy(camera.position);dir.copy(camera.quaternion);resolution=focal;wasMoving=moving;
    camera.getWorldDirection(forward);
    let requested=0;
    survivors.length=0;
    for(const surface of surfaces){
      const {o,params}=surface;
      const target=params.length||.00047;
      if(!o.visible||o.geometry.boundingBox.distanceToPoint(camera.position)>focal*target*1.38)continue;
      if(!surface.bins)surface.bins=binsOf(o.geometry);
      for(const cell of surface.bins){
        if(!frustum.intersectsBox(cell.box))continue;
        toward.subVectors(cell.centre,camera.position);
        const d=Math.max(.015,toward.dot(forward));
        const pixels=focal*target/d;
        if(pixels<.852)continue;
        const facing=-cell.axis.dot(toward)/d;
        if(facing<-.237)continue;
        cell.want=cell.area*Math.min(2.35e7,248000*(pixels-.83)**1.965)*
          Math.max(.137,Math.min(1.,facing+.387))*(params.density||1);
        if(cell.want<7)continue;
        cell.params=params;requested+=cell.want;survivors.push(cell);
      }
    }
    if(!requested)return empty();
    const ratio=Math.min(1,limit*(moving?.492:1)/requested);
    let count=0,dirty=false;
    stamp++;
    for(const cell of survivors){
      const n=8*Math.floor(cell.want*ratio/8);
      if(cell.count!==n||cell.offset!==count||cell.age!==stamp-1)dirty=true;
      cell.count=n;cell.offset=count;cell.age=stamp;count+=n;
    }
    if(!count)return empty();
    if(!draw)draw=field(scene,limit,state);
    const {mesh,buf,focal:scale}=draw;
    scale.value=focal;mesh.visible=true;
    if(dirty||mesh.geometry.instanceCount!==count){
      for(const surface of surfaces)if(surface.bins){
        for(const cell of surface.bins){
          if(cell.age===stamp&&cell.count){
            if(!cell.cache||cell.cache.length<cell.count*stride)
              cell.cache=populate(cell,Math.ceil(cell.count*1.164),cell.params);
            if(cell.cache.length>cell.count*6*stride)cell.cache=cell.cache.slice(0,cell.count*2*stride);
            buf.array.set(cell.cache.subarray(0,cell.count*stride),cell.offset*stride);
          }else if(stamp-cell.age>3)cell.cache=null;
        }
      }
      mesh.geometry.instanceCount=count;
      buf.clearUpdateRanges();buf.addUpdateRange(0,count*stride);buf.needsUpdate=true;
    }
    stats.triangles=count*5;stats.clumps=survivors.length;stats.requests=Math.round(requested);
    return stats.triangles;
  }
  return {update,stats};
}
