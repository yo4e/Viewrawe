// The full cord ends at the cap of a solved strand. Recover its
// transported frame from the ring and let smaller cotton plies unravel
// there. Direction, wear and lighting stay fixed in the room.
import * as T from '../vendor/three.module.js';
import {arc,strandNodes} from './objects/warp.js';
import {rnd,tau} from './forms.js';
const stride=arc*strandNodes+2;
const spokes=76;

export function splitRoots(mesh){
  const {position:p,bounce:c}=mesh.geometry.attributes;
  if(p.count%stride)throw Error('Incomplete warp cord');
  const rows=[];
  const {color}=mesh.material;
  const random=rnd(7949);
  for(let j=0;j<p.count;j+=stride){
    const end=j+stride-1,ring=end-arc-1;
    const root=new T.Vector3().fromBufferAttribute(p,end);
    const tangent=root.clone(),previous=new T.Vector3();
    const top=root.clone().fromBufferAttribute(p,ring).sub(root);
    const energy=new T.Vector3();
    let floor=1;
    for(let k=ring;k<ring+arc;k++){
      floor=Math.min(floor,p.getY(k));
      previous.x+=p.getX(k-arc)/arc;
      previous.y+=p.getY(k-arc)/arc;
      previous.z+=p.getZ(k-arc)/arc;
      for(let i=0;i<3;i++){
        const value=c.getComponent(k,i);
        energy.setComponent(i,energy.getComponent(i)+value*value*4/arc);
      }
    }
    energy.multiply(new T.Vector3().fromArray(color.toArray())).multiplyScalar(2.89);
    tangent.sub(previous).normalize();
    const width=top.length();
    top.normalize();
    const fallen=Math.min(floor,.000245);
    const radius=.00192+random()*.00169;
    const point=new T.Sphere(root.clone(),.0049);
    const start=random()*tau,seed=random(),bend=random()-.5;
    const values=[...root.toArray(),fallen,...tangent.toArray(),width,...top.toArray(),radius,
      ...energy.toArray(),start,seed,bend,random(),random()];
    if(!values.every(Number.isFinite))throw Error('Unlit tassel');
    rows.push({point,values});
  }
  return rows;
}

const vertex=`
  uniform float focal;
  attribute vec4 heel,stem,spoke,lit,twist;
  attribute vec4 draw;
  varying vec4 sheen;
  vec2 spin(float a){return vec2(cos(a),sin(a));}
  vec3 along(float u, float a, float r, float roll, float reach, float arc, float w){
    vec3 T=stem.xyz;
    vec3 N=spoke.xyz;
    vec3 B=cross(T,N);
    vec2 dir=spin(a+roll*(u-.14));
    vec3 turn=N*dir.x+B*dir.y;
    float open=.82+u*(.228+.84*twist.x);
    vec3 base=heel.xyz+T*(u*reach-.000347)+turn*r*open;
    vec3 P=base+vec3(twist.y,0.,0.)*u*u*.000433;
    float gravity=(heel.y-heel.w)*.42;
    P.y+=u*(1.-u)*arc-gravity*u*u;
    P.y=max(heel.w+w,P.y);
    return P;
  }
  void main(){
    float t=position.x;
    bool core=draw.w>.5;
    vec3 root=heel.xyz;
    vec3 V=normalize(cameraPosition-root);
    float distanceV=max(.001,-(viewMatrix*vec4(root,1.)).z);
    float pix=.00123*focal/distanceV;
    float fade=smoothstep(1.7,4.3,pix);
    float j=position.z;
    float q=fract((190.31+twist.z)*j*twist.w);
    float r=draw.x*stem.w;
    float reach=spoke.w*draw.y*(.72+q*.458);
    float width=draw.z*stem.w*(1.-pow(t,1.22)*.86);
    float angle=j+lit.w+.21*q;
    float roll=1.18*(twist.x-.41)+.37*sin(j*8.17)+.21-q*.31;
    float height=.00071*(twist.z-.391)+.00039*(q-.37);
    vec3 P=along(t,angle,r,roll,reach,height,width);
    vec3 d=along(t+.021,angle,r,roll,reach,height,width)-along(t-.021,angle,r,roll,reach,height,width);
    vec3 span=cross(d,V);
    span*=inversesqrt(max(1.e-19,dot(span,span)));
    float extent=max(.32*distanceV/focal,width);
    float cover=width/extent;
    P+=position.y*span*extent;
    float rootLight=.812+.361*t;
    float edge=1.-position.y*position.y*.256;
    float sheenK=1.05+.587*(q-.5)+.434*sin(j*11.67+t*3.27)+.334*(twist.x-.5);
    float skimming=pow(1.-clamp(abs(dot(V,spoke.xyz)),0.,1.),2.);
    vec3 value=lit.xyz*rootLight*edge*(sheenK+.46*skimming);
    float detail=core?1.:smoothstep(2.8,7.16,pix);
    sheen=vec4(value,fade*detail*cover*(core?.951:.774));
    gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);
  }
`;
const fragment=`
  varying vec4 sheen;
  void main(){
    gl_FragColor=sheen;
  }
`;


function cluster(container,total){
  const buf=new T.InstancedInterleavedBuffer(new Float32Array(total*20),20);
  buf.setUsage(T.DynamicDrawUsage);
  const g=new T.InstancedBufferGeometry();
  for(const [i,name] of ['heel','stem','spoke','lit','twist'].entries()){
    g.setAttribute(name,new T.InterleavedBufferAttribute(buf,4,i*4));
  }
  const P=[],F=[],I=[];
  const random=rnd(21765);
  for(let i=0;i<spokes;i++){
    const core=i<7;
    const theta=core?i*tau/6:random()*tau;
    const r=core?i===6?.041:.563:Math.sqrt(random())*.923;
    const reach=core?.47+.314*random():.346+random()*.759;
    const width=core?.336+random()*.057:.036+random()*.023;
    const n=core?6:4,m=core?3:2;
    for(let k=0;k<=n;k++){
      for(let j=0;j<m;j++){
        const v=P.length/3;
        P.push(k/n,2*j/(m-1)-1,theta);
        F.push(r,reach,width,Number(core));
        if(j&&k)I.push(v-m-1,v-1,v,v-m-1,v,v-m);
      }
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(P,3));
  g.setAttribute('draw',new T.Float32BufferAttribute(F,4));
  g.setIndex(I);
  const focal={value:1};
  const m=new T.ShaderMaterial({uniforms:{focal},vertexShader:vertex,fragmentShader:fragment,
    transparent:true,depthWrite:false,side:T.DoubleSide});
  m.forceSinglePass=true;
  const o=new T.Mesh(g,m);
  o.name='Frayed cotton';o.frustumCulled=false;
  o.layers.set(1);o.renderOrder=4;
  o.matrixAutoUpdate=false;o.raycast=()=>{};o.visible=false;container.add(o);
  return {o,g,buf,focal};
}

export function frayed(scene,groups,camera,state){
  const base=groups.find(o=>o.material.userData.finish==='flax');
  const axis=new T.Vector3(),d=axis.clone();
  const stats={ends:0,triangles:0};
  let draw,roots;
  function update(height,frustum){
    const scale=height*.5*camera.projectionMatrix.elements[5]*state.detail.value*state.fibres.value;
    const far=.00123*scale/1.7;
    stats.ends=stats.triangles=0;
    if(draw)draw.o.visible=false;
    if(!scale||!base.visible||camera.position.y>far+.012)return;
    if(!roots){
      roots=splitRoots(base);
      draw=cluster(scene,roots.length);
    }
    camera.getWorldDirection(axis);
    for(const {point,values} of roots){
      const z=d.subVectors(point.center,camera.position).dot(axis);
      if(z>far+.005||!frustum.intersectsSphere(point))continue;
      draw.buf.array.set(values,20*stats.ends++);
    }
    if(!stats.ends)return;
    draw.o.visible=true;
    draw.buf.clearUpdateRanges();draw.buf.addUpdateRange(0,stats.ends*20);
    draw.buf.needsUpdate=true;
    draw.focal.value=scale;
    draw.g.instanceCount=stats.ends;
    stats.triangles=stats.ends*draw.g.index.count/3;
  }
  return {update,stats};
}
