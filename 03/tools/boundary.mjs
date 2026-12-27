// Compare the packed GLSL traversal with independent Three.js
// triangle intersections in double precision on the assembled solids.
import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {studio} from './studio.mjs';
import {soup} from './overlap.mjs';
import {exitQuery} from '../shaders/exit.js';
import {group,rnd,tau} from '../forms.js';
import {flora} from '../objects/flora.js';
import {mat} from './model.mjs';
const scene=new T.Group();
flora(group(scene,'Book',-831,770,-1136,.158),mat);
scene.updateMatrixWorld(true);
const source=[];
scene.traverse(o=>{if(o.isMesh&&['pad','acetate'].includes(o.name))source.push(o)});
const W=144,H=96,count=W*H,random=rnd(8941);
const A=new Float32Array(4*count),B=new Float32Array(4*count);
const expected=[],N=new T.Vector3(),D=N.clone(),line=new T.Ray(),temp=N.clone();
const origin=new T.Vector3(-.831,.7992,-1.136);
for(let i=0;i<count;i++){
  const obj=source[i%source.length],{tris,tree}=soup(obj);
  const {a,b,c}=tris[Math.floor(tris.length*random())];
  const x=.1+.65*random(),y=.05+(.9-x)*random();
  const p=a.clone().lerp(b,x).multiplyScalar(1-y).addScaledVector(c,y);
  const n=N.crossVectors(temp.subVectors(b,a),D.subVectors(c,a)).normalize();
  const tangent=temp.set(0,0,1).cross(n).normalize().clone();
  const phi=random()*tau;
  const slope=(.03+random()*.969)/(obj.name==='pad'?1.409:1.487);
  D.copy(n).multiplyScalar(-Math.sqrt(1-slope*slope));
  D.addScaledVector(tangent,slope*Math.cos(phi));
  D.addScaledVector(temp.crossVectors(n,tangent),slope*Math.sin(phi));
  p.sub(origin).multiplyScalar(1000).toArray(A,4*i);
  A[i*4+3]=obj.name==='pad'?0:1;D.toArray(B,4*i);
  line.origin.fromArray(A,4*i).multiplyScalar(.001).add(origin);
  line.direction.fromArray(B,4*i);
  let nearest=Infinity;
  function visit(cell){
    if(!line.intersectsBox(cell.box))return;
    if(cell.children){cell.children.forEach(visit);return}
    for(const q of cell.tris){
      const hit=line.intersectTriangle(q.c,q.b,q.a,true,temp);
      if(hit){
        const d=hit.distanceTo(line.origin)*1000;
        if(d>.00068)nearest=Math.min(nearest,d);
      }
    }
  }
  visit(tree);
  assert.ok(Number.isFinite(nearest));
  expected.push(nearest);
}

await studio(async page=>{
  const result=await page.evaluate(async({W,H,A,B,exitQuery})=>{
    const T=await import('../vendor/three.module.js');
    const {r,eye,present}=lab.film,s=lab.world.state;
    const make=data=>{
      const tex=new T.DataTexture(new Float32Array(data),W,H,T.RGBAFormat,T.FloatType);
      tex.needsUpdate=true;return {value:tex};
    };
    const target=new T.WebGLRenderTarget(W,H,{type:T.FloatType,depthBuffer:false});
    const screen=new T.Mesh(present.geometry,new T.ShaderMaterial({
      vertexShader:present.material.vertexShader,depthWrite:false,depthTest:false,
      uniforms:{boundaryTree:s.boundaryTree,boundaryRoot:s.boundaryRoot,A:make(A),B:make(B)},
      fragmentShader:exitQuery+`
        uniform sampler2D A,B;
        void main(){
          vec4 a=texelFetch(A,ivec2(gl_FragCoord.xy),0),b=texelFetch(B,ivec2(gl_FragCoord.xy),0);
          int n;int root=int(a.w>.5?boundaryRoot.y:boundaryRoot.x);
          vec4 h=exitSurface(root,a.xyz,b.xyz,n);
          gl_FragColor=vec4(h.w,length(h.xyz),dot(h.xyz,b.xyz),float(n));
        }
      `
    }));
    const data=new Float32Array(W*H*4);
    r.setRenderTarget(target);r.render(screen,eye);
    r.readRenderTargetPixels(target,0,0,W,H,data);r.setRenderTarget(null);
    return [s.boundaryTree.value.userData.stats,Array.from(data)];
  },{W,H,A:[...A],B:[...B],exitQuery});
  console.log(result[0]);
  const data=result[1],ds=[],visits=[];
  let failed=0,reversed=0,norm=0,total=0;
  for(let i=0;i<count;i++){
    const [t,l,c,n]=data.slice(4*i,4*i+4);
    failed+=Number(t<=0);
    reversed+=Number(c<0);norm=Math.max(norm,Math.abs(l-1));
    const error=Math.abs(t-expected[i]);
    total+=error*error;
    ds.push(error);visits.push(n);
  }
  for(const a of [ds,visits])a.sort((a,b)=>a-b);
  const percentiles=a=>[.5,.95,.999,1].map(q=>a[Math.floor(q*(count-1))]);
  console.log({count,failed,reversed,norm,rms:Math.sqrt(total/count),errorsMM:percentiles(ds),visits:percentiles(visits)});
  assert.equal(failed,0);
  assert.equal(reversed,0);
  assert.ok(norm<1.e-5);
  assert.ok(ds.at(-1)<.002);
},480,300);
