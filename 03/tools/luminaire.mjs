import * as T from '../../vendor/three.module.js';
import assert from 'node:assert/strict';
import {lamp} from '../objects/lamp.js';
import {mat} from './model.mjs';
import {check} from './solid.mjs';
import {soup,hits,inside} from './overlap.mjs';
const g=new T.Group();
lamp(g,mat);
const shell=g.getObjectByName('cased');
const tested=[];
let fixed=0;
g.traverse(o=>{
  if(!o.isMesh)return;
  if(o!==shell){
    const cross=hits(o,shell);
    assert.equal(cross,false,o.name+' in '+o.parent.name+' cuts the glass');
    fixed++;
  }
  if(!['Opaline','Lampholder','Bearing'].includes(o.parent.name))return;
  const loop=['Socket bore','Rolled seal','Throat lip','Fibre washer','Inside backing','Shell bead'].includes(o.name);
  check(o.geometry,o===shell?-2:loop?0:2,true);
  for(const p of tested){
    assert.equal(hits(p,o),false,p.name+' cuts '+o.name);
    for(const [a,b] of [[p,o],[o,p]])
      assert.equal(inside(soup(a).vertices[0],b),false,a.name+' enclosed by '+b.name);
  }
  tested.push(o);
});
for(const d of [-1,1]){
  const local=(x,y,z)=>new T.Vector3(d*x,y,z).multiplyScalar(.001).applyMatrix4(shell.matrixWorld);
  for(const x of [120.88,121.94,123.4,126.3]){
    for(let j=0;j<48;j++){
      const a=2*Math.PI*(j+.15)/48;
      assert.ok(!inside(local(x,5.82*Math.sin(a),5.82*Math.cos(a)),shell));
      assert.ok(inside(local(x,6.59*Math.sin(a),6.59*Math.cos(a)),shell));
    }
  }
}
console.log({closed:tested.length,stationaryFacesAndHardware:fixed,radialSamples:2*4*48*2});
