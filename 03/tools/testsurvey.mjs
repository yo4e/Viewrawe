// Run without a browser. Compare the same double-sided triangles
// with the independent full scan in Three.js. Then compact the render
// indices until nothing is left and check that picks do not change.
import * as T from '../../vendor/three.module.js';
import {compile} from '../../src/cluster.js';
import {cutList} from '../../src/visibility.js';
import {model} from './model.mjs';
import {survey} from '../survey.js';
import assert from 'node:assert/strict';

const groups=compile(model());
const cut=cutList(groups);
const start=performance.now();
const guide=survey(groups);
console.log('ms to build',performance.now()-start,guide.stats);
for(const mesh of groups)mesh.material.side=T.DoubleSide;
const rays=[];
let seed=731;
const rand=()=>((seed=Math.imul(seed,1664525)+1013904223)>>>0)*2**-32;
const V=T.Vector3;
for(let k=0;k<40;k++){
  const eye=new V(-1.1+rand()*2.2,.7+rand()*.75,.04+rand()*1.82);
  const target=k<21?new V(-1+rand()*1.36,.775+rand()*.2,-1.64+rand()*.65):
    new V(-2+rand()*4,rand()*2.25,-1+3*rand());
  rays.push([eye,target.sub(eye).normalize()]);
}
for(const d of [[1,0,0],[0,0,1],[0,1,0],[-1,0,0],[0,0,-1],[0,-1,0]])
  rays.push([new V(.01,1.13,-.64),new V(...d)]);
const reftime=performance.now();
const base=rays.map(([o,d])=>new T.Raycaster(o,d,.0055,32)
  .intersectObjects(groups,false)[0]?.distance??null);
console.log('ms for full scans',performance.now()-reftime);
let peak=0;
function run(){
  let tests=0;
  const t=performance.now();
  for(const [i,[o,d]] of rays.entries()){
    const first=guide.hit(o,d,.0055,32,true);
    tests+=guide.stats.tests;
    if(base[i]===null){assert.equal(first,null);continue}
    const error=Math.abs(base[i]-first.distance);
    peak=Math.max(peak,error);
    assert.ok(error<1e-6);
    assert.ok(guide.close(first.point,.000001));
    assert.equal(guide.hit(o,d,.0055,first.distance-.0001,true),null);
  }
  console.log({peak,rays:rays.length,avgTriangles:Math.round(tests/rays.length),ms:performance.now()-t});
}
run();
const empty=new T.Frustum();
empty.planes[0].set(new V(1,0,0),-10);
cut(empty);
assert.ok(groups.every(g=>!g.visible));
const tiny=new T.PerspectiveCamera(13,1,.0055,.37);
tiny.position.set(.143,.86,-1.12);tiny.lookAt(.14,.772,-1.17);tiny.updateMatrixWorld();
cut(new T.Frustum().setFromProjectionMatrix(new T.Matrix4().multiplyMatrices(tiny.projectionMatrix,tiny.matrixWorldInverse)));
run();
cut(null,false);
run();
