// Only the exposed cut ends in the footprint of the lens. Both the
// supporting cloth and the fine layers are evaluated in its displaced
// coordinate system, including the dimple under each loaded chair leg.
import * as T from '../vendor/three.module.js';
import {layout} from './objects/medallion.js';
import {doubleKnot,tips} from './objects/knots.js';
import {bed} from './shaders/pile.js';
const {columns,rows}=layout;
const nx=columns/2+1,nz=rows/2+1;
const common=`
  varying vec3 roomK,inkK,shapeK;
  varying vec2 alongK;
  varying float alphaK,variationK;
  uniform sampler2D dyeK;
  uniform vec2 gridK;
  vec3 scramble(vec3 p){
    p=fract(p*vec3(.1317,.1671,.1109));
    p+=dot(p,p.yxz+39.37);
    return fract((p.xxy+p.yxx)*p.zyx);
  }
`;
const root=common+`
  attribute vec2 cell;
  attribute vec3 clump;
  uniform sampler2D reliefK;
  uniform float focalRug;
  void main(){
    vec2 address=(cell+.5)*.5;
    ivec2 index=ivec2(floor(address));
    vec4 A=texelFetch(reliefK,index,0);
    vec4 B=texelFetch(reliefK,index+ivec2(1,0),0);
    vec4 C=texelFetch(reliefK,index+ivec2(0,1),0);
    vec4 D=texelFetch(reliefK,index+ivec2(1,1),0);
    vec2 t=fract(address);
    vec4 p=mix(mix(A,B,t.x),mix(C,D,t.x),t.y);
    vec3 along=mix(B.xyz-A.xyz,D.xyz-C.xyz,t.y);
    vec3 across=mix(C.xyz-A.xyz,D.xyz-B.xyz,t.x);
    float dist=max(.005,-(viewMatrix*vec4(p.xyz,1.)).z);
    float span=.00365*focalRug/dist;
    float level=smoothstep(8.2,14.7,span);
    float height=position.y;
    float hand=clump.x;
    vec3 thread=scramble(vec3(cell,hand*51.112));
    vec3 seed=scramble(vec3(cell,6.81));
    // Twist moves the cut ends slightly apart. Directional wear bends
    // them together with their neighbours and reveals a different flank.
    float path=sin(11.321*p.x+18.38*p.z)+.376*sin(86.27*p.x-61.22*p.z);
    float combed=sin(118.61*p.x+path*5.61)*sin(88.341*p.z+.203*path);
    float impact=clamp(.771*(2.93-p.a),0.,1.);
    vec2 tilt=vec2(.081*path+.082*(-.5+seed.y)+.071*hand+.084*combed,
                   .286+.116*path+.164*(seed.x-.5)+.137*combed+.184*impact);
    float turn=thread.z*1.19-.63+.331*height+.342*combed;
    mat2 yaw=mat2(cos(turn),sin(turn),-sin(turn),cos(turn));
    vec2 local=position.xz;
    vec2 jitter=(seed.xy-.5)*vec2(.149,.263);
    vec2 drift=(thread.xy-.5)*vec2(.098,.207);
    alongK=(cell+.5)/gridK;
    vec2 radius=vec2(.357,.673)*(.882+.197*thread.y);
    vec2 seat=vec2(hand*.177,0.)+jitter+drift;
    float size=(.901+.131*thread.x+.022*combed)*(1.-.157*impact);
    float tip=.068*position.x+.063*position.z+.067*sin(dot(local,thread.xy*13.74));
    float grow=(.263+.737*level)*p.a;
    vec2 xy=yaw*local*radius+seat+tilt*height*height;
    float y=height*size+tip*height*height;
    inkK=texelFetch(dyeK,ivec2(cell),0).rgb;
    // The tips in the worn lane have lost more dye than their roots.
    float worn=1.-smoothstep(0.,.431,abs(p.x-.189*p.z-.277));
    inkK=mix(inkK,vec3(.524,.385,.264),.026*worn+.0036);
    vec3 viewK=normalize(cameraPosition-p.xyz);
    variationK=1.+.342*(thread.z-.529)+.329*(seed.y-.496);
    shapeK=position;
    vec3 pointK=p.xyz+along*xy.x*.5+across*xy.y*.5;
    pointK.y+=(grow*y-p.a*.94)*.001;
`;


const knotVertex='varying vec3 axisK;\n'+root+`
    vec2 dir=yaw*normal.xz*vec2(1.,.661);
    axisK=normalize(vec3(dir.x,normal.y*.933+.214,dir.y));
    alphaK=clump.y;
    roomK=pointK;
    gl_Position=projectionMatrix*viewMatrix*vec4(pointK,1.);
  }
`;

const knotFragment=common+bed+`
  varying vec3 axisK;
  uniform sampler2D woolField,napField,patinaField;
  uniform float receiver,gi,focalRug;
  uniform sampler2D coarseK;
  void main(){
    vec3 light=mix(texture2D(coarseK,alongK).rgb,floorIrradiance(roomK),receiver);
    light=mix(vec3(.4),light,gi);
    vec3 V=normalize(cameraPosition-roomK);
    vec3 key=normalize(vec3(-.17,1.63,-2.21)-roomK);
    vec3 N=normalize(axisK);
    vec2 shape=shapeK.xz;
    vec3 n=shapeK;
    vec4 bristle=texture2D(woolField,roomK.xz*vec2(129.,98.)+vec2(.38,.53)*roomK.y*67.);
    vec4 lint=texture2D(napField,roomK.xz*159.72+shapeK.y*.11);
    vec4 abrasion=texture2D(patinaField,roomK.xz*vec2(3.913,5.137));
    float twist=sin(dot(shape,vec2(9.11,-11.34))+n.y*18.+3.27*lint.r);
    float tuft=clamp(1.+.877*(bristle.r-.493)+.559*(lint.r-.496)+.56*(abrasion.a-.519)+.294*(lint.a-.503)+.078*twist,.218,1.69);
    N=normalize(N+vec3(bristle.g-.502,.071*twist,lint.b-.502)*1.06);
    float arc=1.-clamp(dot(V,N),0.,1.);
    float grazing=pow(1.-abs(V.y),2.516);
    float atCut=smoothstep(.34,1.01,n.y);
    float top=mix(.433,1.123,atCut);
    float fringe=pow(1.-abs(V.y),1.893);
    float rim=.113*arc*arc+.993*grazing;
    float hue=.031+.033*rim;
    vec3 dyestuff=mix(inkK,sqrt(inkK),hue)*variationK;
    float forward=clamp(dot(N,key),-1.,1.);
    float sheen=.836+.201*forward+.138*arc*arc;
    vec3 soft=vec3(.083,.079,.074)*fringe;
    soft*=1.+1.36*smoothstep(11.,41.,.00365*focalRug/max(.005,-(viewMatrix*vec4(roomK,1.)).z));
    vec3 value=light*(dyestuff*tuft*(sheen+rim)*(1.-.041*smoothstep(.08,.31,inkK.g))+soft)*top;
    gl_FragColor=vec4(value,1.);
  }
`;
const tipVertex='attribute vec3 loosen;\n'+root+`
    vec3 f=scramble(vec3(cell,clump.z+851.4*loosen.z));
    float levelH=clump.y;
    float fixedP=clump.z;
    float appear=fixedP<36.?12.+.162*fixedP:(fixedP<136.?20.+.107*(fixedP-36.):37.+.138*(fixedP-136.));
    float resolution=smoothstep(appear,appear+3.81,span);
    float brush=loosen.y*2.11;
    vec2 driftH=vec2(f.x-.5,f.z-.5)*1.31;
    vec2 wiggle=levelH*driftH+levelH*levelH*vec2(brush*.261,.264);
    vec3 growth=vec3(wiggle.x,.056*brush+.149*(f.y-.327),wiggle.y);
    pointK+=.001*growth;
    vec3 motionK=vec3(driftH.x+brush*.31,1.04,.72+driftH.y);
    vec3 widthAxis=cross(motionK,viewK);
    widthAxis*=inversesqrt(max(1.e-8,dot(widthAxis,widthAxis)));
    float radiusH=.0000294*(1.36-.57*levelH)*(.873+.356*loosen.z);
    float width=max(radiusH,.321*dist/focalRug);
    pointK+=widthAxis*width*loosen.x;
    float lower=.49+.511*levelH;
    float light=.262+1.141*f.y+.764*loosen.z;
    float glaze=pow(1.-abs(viewK.y),1.974);
    inkK=lower*light*variationK*(mix(inkK,sqrt(inkK),.037+.789*glaze)+.011*glaze);
    alphaK=resolution*.93*radiusH/width;
    roomK=pointK;
    gl_Position=projectionMatrix*viewMatrix*vec4(pointK,1.);
  }
`;
const tipFragment=common+bed+`
  uniform float receiver,gi,focalRug;
  uniform sampler2D coarseK;
  void main(){
    vec3 L=mix(texture2D(coarseK,alongK).rgb,floorIrradiance(roomK),receiver);
    gl_FragColor=vec4(inkK*mix(vec3(.4),L,gi),alphaK);
  }
`;


function heightData(g){
  const {position:p,bounce:b,color:meta}=g.attributes;
  if(p.count!==nx*nz)throw Error('Pile grid mismatch');
  const top=new Float32Array(nx*nz*4),energy=new Uint8ClampedArray(top.length);
  for(let i=0;i<p.count;i++){
    for(let k=0;k<3;k++){
      const e=b.getComponent(i,k);
      top[4*i+k]=p.getComponent(i,k);energy[4*i+k]=255*4*e*e;
    }
    top[4*i+3]=meta.getX(i);
  }
  const basis=new T.DataTexture(top,nx,nz,T.RGBAFormat,T.FloatType);
  basis.needsUpdate=true;
  const coarse=new T.DataTexture(new Uint8Array(energy.buffer),nx,nz);
  coarse.minFilter=coarse.magFilter=T.LinearFilter;
  coarse.needsUpdate=true;
  return {basis,coarse};
}

// 8 x 8 knots per conservative culling volume. All surface displacement
// and tilt fit inside the guard band. Allocate GPU lists only on demand.
function tiles(g){
  const list=[];
  const p=g.attributes.position,q=new T.Vector3();
  for(let j=0;j<rows;j+=8)for(let i=0;i<columns;i+=8){
    const box=new T.Box3();
    for(let y=0;y<=4;y++)for(let x=0;x<=4;x++)
      box.expandByPoint(q.fromBufferAttribute(p,(i/2+x)+(j/2+y)*nx));
    box.expandByScalar(.0043);
    list.push({i,j,box,at:box.getCenter(new T.Vector3())});
  }
  return list;
}

function drawSet(scene,base,material,label){
  let capacity=768;
  const geometry=new T.InstancedBufferGeometry();
  for(const [k,v] of Object.entries(base.attributes))geometry.setAttribute(k,v);
  geometry.setIndex(base.index);
  const mesh=new T.Mesh(geometry,material);
  mesh.name=label;mesh.layers.set(1);mesh.visible=false;
  mesh.frustumCulled=false;mesh.raycast=()=>{};mesh.matrixAutoUpdate=false;
  if(material.transparent)mesh.renderOrder=3;
  scene.add(mesh);
  let buffer=null;
  function grow(){
    const a=new T.InstancedBufferAttribute(new Uint16Array(2*capacity),2);
    a.setUsage(T.DynamicDrawUsage);
    if(buffer){
      a.array.set(buffer.array);
      // Release the old VAO and cell list before growing its storage.
      geometry.dispose();
    }
    geometry.setAttribute('cell',a);buffer=a;
  }
  grow();
  return {mesh,n:0,
    add(i,j){
      if(this.n>=capacity){capacity*=2;grow()}
      buffer.setXY(this.n++,i,j);
    },
    ready(){
      mesh.visible=!!this.n;geometry.instanceCount=this.n;
      if(this.n){
        buffer.clearUpdateRanges();buffer.addUpdateRange(0,this.n*2);buffer.needsUpdate=true;
      }
      return this.n*geometry.index.count/3;
    }
  };
}


export function rug(scene,groups,camera,state){
  const bed=groups.find(m=>m.material.userData.pileBed);
  if(!bed)throw Error('Missing carpet');
  const {geometry:g}=bed;
  const {basis,coarse}=heightData(g);
  const uniforms={
    reliefK:{value:basis},coarseK:{value:coarse},dyeK:{value:bed.material.map},
    gridK:{value:new T.Vector2(columns,rows)},focalRug:state.focalRug,
    napField:state.napField,woolField:state.woolField,patinaField:state.patinaField,
    rugLight:state.rugLight,receiver:state.receiver,gi:state.gi
  };
  const body=new T.ShaderMaterial({uniforms,vertexShader:knotVertex,fragmentShader:knotFragment});
  const hair=new T.ShaderMaterial({uniforms,vertexShader:tipVertex,fragmentShader:tipFragment,
    transparent:true,depthWrite:false,side:T.DoubleSide});
  hair.forceSinglePass=true;
  const main=[6,10,16].map(n=>drawSet(scene,doubleKnot(n),body,'Knot '+n));
  const counts=[36,136,319];
  const ends=counts.map(n=>drawSet(scene,tips(n),hair,'Loose ends '+n));
  const sets=main.concat(ends);
  const stats={knots:0,hairs:0,triangles:0};
  const D=new T.Vector3(),axis=D.clone(),eye=D.clone(),rot=new T.Quaternion();
  const sphere=new T.Sphere(D.clone(),.0049);
  let patches,scale=0,brush=false;
  function update(height,frustum){
    const focal=height*camera.projectionMatrix.elements[5]*.5*state.detail.value*state.rugDetail.value;
    state.focalRug.value=focal;
    const reach=focal*.00365/8.2;
    if(!focal||!bed.visible||Math.abs(camera.position.y-.005)>reach+.012){
      if(scale)for(const a of sets)a.mesh.visible=false;
      scale=0;stats.knots=stats.hairs=stats.triangles=0;
      return;
    }
    if(brush===state.fibres.value&&scale===focal&&eye.distanceToSquared(camera.position)<.000001&&
      rot.angleTo(camera.quaternion)<.00001)return;
    brush=state.fibres.value;scale=focal;
    eye.copy(camera.position);rot.copy(camera.quaternion);camera.getWorldDirection(axis);
    if(!patches)patches=tiles(g);
    const buf=basis.image.data;
    for(const a of sets)a.n=0;
    for(const chunk of patches){
      const dist=D.subVectors(chunk.at,eye).dot(axis);
      if(dist>reach+.039||!frustum.intersectsBox(chunk.box))continue;
      for(let j=chunk.j;j<chunk.j+8;j++)for(let i=chunk.i;i<chunk.i+8;i++){
        const k=4*((i>>>1)+nx*(j>>>1));
        const u=i%2?.75:.25,v=j%2?.75:.25;
        const x=buf[k]+(buf[k+4]-buf[k])*u+(buf[k+4*nx]-buf[k])*v;
        const y=buf[k+1]+(buf[k+5]-buf[k+1])*u+(buf[k+4*nx+1]-buf[k+1])*v;
        const z=buf[k+2]+(buf[k+6]-buf[k+2])*u+(buf[k+4*nx+2]-buf[k+2])*v;
        sphere.center.set(x,y,z);
        const depth=D.subVectors(sphere.center,eye).dot(axis);
        if(depth>reach+.005||!frustum.intersectsSphere(sphere))continue;
        const width=focal*.00365/Math.max(.003,depth);
        main[width>47?2:width>21?1:0].add(i,j);
        if(brush&&width>12.4)ends[width>36?2:width>20?1:0].add(i,j);
      }
    }
    stats.knots=stats.hairs=stats.triangles=0;
    for(const a of sets)stats.triangles+=a.ready();
    for(let i=0;i<3;i++){
      stats.knots+=main[i].n;
      stats.hairs+=ends[i].n*counts[i];
    }
  }
  return {update,stats};
}
