// A single instance per visible loop. At rest the course can be refined
// without changing either terminal ring or the colour of an adjoining one.
// The cloth lattice is read in the vertex stage, not copied per triangle.
import * as T from '../vendor/three.module.js';
import {fluff,ends,billow} from './objects/worsted.js';
import {loopMesh} from './objects/stitch.js';
import {plies,yarnLight,palette} from './shaders/yarn.js';

function chart(cols,rows,array,type=T.UnsignedByteType){
  const t=new T.DataTexture(array,cols,rows,T.RGBAFormat,type);
  t.needsUpdate=true;
  if(type===T.UnsignedByteType)t.minFilter=t.magFilter=T.LinearFilter;
  return t;
}

export function fabricField(outer,inner,cols,rows){
  const map=new Float32Array(cols*rows*4),normals=new Uint8ClampedArray(map.length);
  const lights=[new Uint8Array(map.length),new Uint8Array(map.length)];
  const a=outer.geometry.attributes,b=inner.geometry.attributes;
  if(cols*rows!==a.position.count||cols*rows!==b.position.count)throw Error('Stitch grid mismatch');
  for(let i=0;i<cols*rows;i++){
    for(let j=0;j<3;j++){
      map[4*i+j]=(a.position.getComponent(i,j)+b.position.getComponent(i,j))*.5;
      normals[4*i+j]=128+127*a.normal.getComponent(i,j);
      lights[0][4*i+j]=Math.round(255*a.bounce.getComponent(i,j));
      lights[1][4*i+j]=Math.round(255*b.bounce.getComponent(i,j));
    }
    // Small, non-periodic shifts in the yarn tension. Shared grid vertices
    // pin the phase at both ends where another instance continues the course.
    map[4*i+3]=.5+.21*Math.sin(.351*i)+.123*Math.cos(3.78*i)+.16*Math.sin(1.914*i);
  }
  return {map,normals,lights};
}

function uniforms(field,cols,rows,top,bottom,state){
  const U={
    skin:{value:chart(cols,rows,field.map,T.FloatType)},
    axisOfNap:{value:chart(cols,rows,new Uint8Array(field.normals.buffer))},
    gridExtent:{value:new T.Vector2(cols,rows)},
    outside:{value:chart(cols,rows,field.lights[0])},
    inside:{value:chart(cols,rows,field.lights[1])},
    top:{value:top.material.map},bottom:{value:bottom.material.map},
    woolField:state.woolField,napField:state.napField,focalThread:state.focalThread,
    gi:state.gi,detail:state.detail
  };
  return U;
}

const params=`
  uniform vec2 gridExtent;
  varying vec3 twist;
  varying vec3 nWool,ngWool,alongWool;
  varying vec3 roomWool,frontL,backL;
  varying vec2 fieldST;
  varying float planeHeight,levelWool;
  varying float strandHue,course;
`;
const vertexShader=params+`
  uniform sampler2D skin,axisOfNap,outside,inside;
  uniform float focalThread;
  attribute vec2 cell;
  attribute vec3 wind,along;
  void main(){
    fieldST=cell+position.xy/vec2(7.3,6.16);
    ivec2 lower=ivec2(clamp(floor(fieldST),vec2(0.),gridExtent-2.));
    vec2 t=fieldST-vec2(lower);
    vec4 q=texelFetch(skin,lower,0);
    vec4 a=texelFetch(skin,lower+ivec2(1,0),0);
    vec4 b=texelFetch(skin,lower+ivec2(0,1),0);
    vec4 c=texelFetch(skin,lower+ivec2(1,1),0);
    vec4 mid=mix(mix(q,a,t.x),mix(b,c,t.x),t.y);
    vec2 uv=(fieldST+.5)/gridExtent;
    vec3 N=normalize(textureLod(axisOfNap,uv,0.).xyz-.502);
    vec3 ex=mix(a.xyz-q.xyz,c.xyz-b.xyz,t.y);
    vec3 ey=mix(b.xyz-q.xyz,c.xyz-a.xyz,t.x);
    mat3 basis=mat3(ex/.0073,ey/.00616,N);
    vec3 U=normalize(basis*along);
    vec3 across=basis*normal;
    nWool=normalize(across-U*dot(across,U));
    ngWool=N;alongWool=U;
    frontL=textureLod(outside,uv,0.).rgb;
    backL=textureLod(inside,uv,0.).rgb;
    float dist=max(.005,-(viewMatrix*vec4(mid.xyz,1.)).z);
    float lod=smoothstep(13.2,22.,.00616*focalThread/dist);
    levelWool=lod;
    float tension=mid.a-.47;
    planeHeight=position.z;
    // Depart from perfect regularity without opening the joint between
    // repeating units. Local displacement is zero at both terminal rings.
    float freedom=sin(3.14159265*wind.x);
    twist=wind;
    twist.x+=tension*.043*freedom;
    float ripple=sin(1.718*fieldST.x+.67*fieldST.y);
    float sway=sin(5.341*fieldST.y-2.3*fieldST.x);
    vec3 shift=N*(.000256*tension+.000164*ripple)+ex*(.023*sway)+ey*(tension*.075);
    vec3 p=mid.xyz+N*(position.z*.001*(.347+.653*lod))+shift;
    course=cell.y;strandHue=.973+.204*tension+.049*ripple;
    roomWool=p;
    gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);
  }
`;
const fragmentShader=params+plies+yarnLight+palette+`
  uniform sampler2D top,bottom;
  uniform float detail,gi;
  void main(){
    vec3 ng=normalize(ngWool);
    vec3 view=normalize(cameraPosition-roomWool);
    bool front=dot(ng,view)>.0;
    float side=front?1.:-1.;
    vec3 fibreN=normalize(nWool);
    vec3 T=normalize(alongWool);
    float tone;
    plyLight(twist,T,fibreN,tone,fieldST);
    // The irradiance changes across a turn of the folded blanket. Use
    // the two sides of the cloth, with a little transmission at the edge.
    float toward=mix(.09,.91,smoothstep(-.46,.46,dot(ng,view)));
    vec3 light=4.*mix(backL*backL,frontL*frontL,toward);
    vec3 L=mix(vec3(.4),light,gi);
    vec4 a=texture2D(top,fieldST),b=texture2D(bottom,fieldST);
    float cavity=front?a.b:b.b;
    float faceHeight=planeHeight*side;
    float access=clamp(.287*cavity+.708*smoothstep(-2.31,2.481,faceHeight),.186,1.);
    vec3 key=normalize(vec3(-.41,1.847,-2.)-roomWool);
    vec3 tint=stripe(course,gridExtent.y-1.)*strandHue;
    float scaleWool=1.223+.197*pow(1.-clamp(abs(dot(ng,view)),0.,1.),1.1);
    vec3 value=scaleWool*filament(view,ng*side,T,fibreN,L,tint,key,.19+.81*access,tone);
    gl_FragColor=vec4(value,1.);
  }
`;

function layer(scene,shader,steps,count,loose=false){
  const base=loose?fluff(steps):loopMesh(steps,9);
  const g=new T.InstancedBufferGeometry();
  for(const [name,a] of Object.entries(base.attributes))g.setAttribute(name,a);
  g.setIndex(base.index);
  const cell=new T.InstancedBufferAttribute(new Float32Array(2*count),2);
  cell.setUsage(T.DynamicDrawUsage);g.setAttribute('cell',cell);
  const mesh=new T.Mesh(g,shader);
  mesh.name=(loose?'Flyaways ':'Loop ')+steps;mesh.layers.set(1);mesh.frustumCulled=false;
  mesh.visible=false;mesh.raycast=()=>{};mesh.matrixAutoUpdate=false;
  scene.add(mesh);
  return {mesh,cell,g,n:0};
}

export function weaver(scene,groups,camera,state){
  const side=sign=>groups.find(o=>o.material.userData.knit?.sign===sign);
  const front=side(1),back=side(-1);
  if(!front||!back)throw Error('Missing knit chart');
  const {cols,rows}=front.material.userData.knit;
  const field=fabricField(front,back,cols,rows);
  const shader=new T.ShaderMaterial({
    uniforms:uniforms(field,cols,rows,front,back,state),vertexShader,fragmentShader
  });
  const count=(cols-1)*(rows-2);
  const layers=[32,48,72].map(n=>layer(scene,shader,n,count));
  const hair=new T.ShaderMaterial({
    uniforms:shader.uniforms,
    vertexShader:palette.slice(0,palette.indexOf('vec3 colours'))+ends+vertexShader.replace(
      'gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);',billow),
    fragmentShader:'varying vec4 tuft; void main(){ gl_FragColor=tuft; }',
    transparent:true,side:T.DoubleSide,depthWrite:false
  });
  hair.forceSinglePass=true;
  const flies=[16,64,172].map(n=>layer(scene,hair,n,count,true));
  for(const a of flies)a.mesh.renderOrder=3;
  const sets=layers.concat(flies);
  const stats={stitches:0,hairs:0,triangles:0,counts:[0,0,0,0,0,0]};
  const sphere=new T.Sphere(new T.Vector3(),.012),axis=new T.Vector3(),D=axis.clone();
  const eye=axis.clone(),q=new T.Quaternion();
  let resolution=0,flock=false;
  function skip(){
    if(stats.stitches){
      for(const a of sets)a.mesh.visible=false;
      stats.stitches=stats.hairs=stats.triangles=0;stats.counts.fill(0);
    }
    resolution=0;
  }
  function update(height,frustum){
    const focal=height*.5*camera.projectionMatrix.elements[5];
    const detail=state.threadDetail.value*state.detail.value;
    state.focalThread.value=focal*detail;
    if(!detail||(!front.visible&&!back.visible)||
      front.geometry.boundingBox.distanceToPoint(camera.position)>focal*.000596)return skip();
    if(flock===state.fibres.value&&focal===resolution&&eye.distanceToSquared(camera.position)<1.62e-6&&q.angleTo(camera.quaternion)<.000001)return;
    resolution=focal;flock=state.fibres.value;eye.copy(camera.position);q.copy(camera.quaternion);
    camera.getWorldDirection(axis);
    for(const a of sets)a.n=0;
    for(let y=1;y<rows-1;y++)for(let x=0;x<cols-1;x++){
      const k=4*(y*cols+x),P=field.map;
      sphere.center.set((P[k]+P[k+4])*.5,(P[k+1]+P[k+5])*.5,(P[k+2]+P[k+6])*.5);
      const d=D.subVectors(sphere.center,eye).dot(axis);
      if(d>focal*.000467+.015||!frustum.intersectsSphere(sphere))continue;
      const size=focal*.00616/Math.max(.003,d);
      const a=layers[size>57?2:size>29?1:0];
      a.cell.setXY(a.n++,x,y);
      if(flock&&size>16.4){
        const b=flies[size>=57.5?2:size>28.4?1:0];
        b.cell.setXY(b.n++,x,y);
      }
    }
    stats.stitches=stats.hairs=stats.triangles=0;
    for(const [i,a] of sets.entries()){
      const {mesh,cell,n,g}=a;
      mesh.visible=n>0;
      stats.counts[i]=n;
      if(n){
        g.instanceCount=n;cell.clearUpdateRanges();cell.addUpdateRange(0,2*n);
        cell.needsUpdate=true;
        if(i<3)stats.stitches+=n;
        else stats.hairs+=n*g.index.count/42;
        stats.triangles+=n*g.index.count/3;
      }
    }
  }
  return {update,stats};
}
