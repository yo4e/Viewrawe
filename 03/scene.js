import {harvest} from './objects/wheat.js';
import {vessel} from './objects/vessel.js';
import {pothos} from './objects/pothos.js';
import {pilea} from './objects/pilea.js';
import {containers} from './objects/pots.js';
import {pictures} from './objects/herbarium.js';
import {entry} from './objects/entry.js';
import {fittings} from './objects/ironwork.js';
import {casements} from './objects/sash.js';
import {plaster,skirting} from './objects/shell.js';
import {timbers} from './objects/timber.js';
import {carpet} from './objects/medallion.js';
import {boards} from './objects/boards.js';
import {weft} from './objects/weft.js';
import {salon} from './objects/salon.js';
import {writer} from './objects/writer.js';
import {trays} from './objects/labels.js';
import {papers} from './objects/papers.js';
import {library,pigeonholes} from './objects/archive.js';
import {bindery} from './objects/volumes.js';
import {cabinet} from './objects/case.js';
import {flora} from './objects/flora.js';
import {lamp} from './objects/lamp.js';
import {computer} from './objects/computer.js';
// Keep earlier experiments independently reproducible. New models live
// under the original measured transforms until the static batches are built.
import {room as study} from '../02/scene.js';
import {kiln} from './objects/kiln.js';

export function room(mat,pattern,solved,pages){
  const root=study(mat);
  root.remove(...root.children.filter(o=>o.isMesh&&(o.material.userData.kind==='timber'||
    o.geometry.type==='CylinderGeometry'&&o.position.y<1||
    o.material.userData.kind==='plaster'||o.material.userData.kind==='wood'&&o.position.y<.18)));
  const windows=root.children.filter(o=>o.isMesh&&(o.position.z< -1.8||o.position.z>2.12&&o.position.x>.41));
  if(windows.length!==35)throw Error('Casement transform changed '+windows.length);
  root.remove(...windows);fittings(mat,casements(root,mat));
  const door=root.children.filter(o=>o.isMesh&&o.position.z>1.92);
  if(door.length!==12)throw Error('Door transform changed '+door.length);
  root.remove(...door);entry(root,mat);
  plaster(root,mat);skirting(root,mat);
  timbers(root,mat);
  const prints=root.children.filter(o=>o.isGroup&&[.865,-1.009,-.971].includes(o.position.x));
  if(prints.length!==3)throw Error('Unknown frames');
  root.remove(...prints);pictures(root,mat,pages);
  const plants=root.children.filter(o=>o.isGroup&&[.381,-1.64].includes(o.position.x));
  if(plants.length!==2)throw Error('Unknown plants');
  root.remove(...plants);
  const [vine,coinPlant]=containers(root,mat);
  pilea(coinPlant,mat);pothos(vine,mat);
  const oldVase=root.children.find(o=>o.isGroup&&o.position.x===-.671);
  if(!oldVase)throw Error('Missing old flower vase');
  root.remove(oldVase);harvest(vessel(root,mat).g,mat);
  const original=root.children.find(o=>o.material?.userData.kind==='floor');
  root.remove(original);boards(root,mat);
  function replace(label,make){
    const group=root.getObjectByName(label);
    if(!group)throw Error('Unknown fixture '+label);
    group.clear();
    make(group,mat);
  }
  replace('Banker',lamp);
  replace('Writing chair',writer);
  replace('Fireside chair',salon);
  weft(root.getObjectByName('Fireside chair'),mat,pattern);
  const weaving=root.getObjectByName('Woven medallion');
  const parts=root.children.filter(o=>o.isMesh&&o.position.equals(weaving.position));
  if(parts.length!==3)throw Error('Unknown carpet pieces');
  root.remove(...parts);carpet(root,mat,weaving.material.map,solved);
  const base=root.getObjectByName('Bureau').children[0];
  base.clear();cabinet(base,mat);
  const lib=bindery(mat);
  const shelves=root.getObjectByName('Bureau').children[1];
  shelves.clear();
  const kit=pigeonholes(shelves,mat,lib);
  trays(shelves,kit,mat);papers(shelves,mat,lib);
  library(root,mat,lib);
  replace('Kiln • celadon',kiln);
  let landscape;
  root.getObjectByName('Lakeshore').traverse(o=>{
    if(o.isMesh&&o.material.emissiveMap)landscape=o.material.emissiveMap;
  });
  if(!landscape)throw Error('Missing lake artwork');
  replace('Lakeshore',(g,m)=>computer(g,m,landscape));
  replace('Alpine flora',flora);
  root.updateMatrixWorld(true);
  const seal=root.getObjectByName('seal');
  const markCentre=seal.position.clone().set(0,0,0).applyMatrix4(seal.matrixWorld);
  function mark(label,probe,exclude){
    root.getObjectByName(label).traverse(o=>{
      if(o.isMesh)Object.assign(o.material.userData,{probe,exclude});
    });
  }
  mark('Kiln • celadon','ceramic','cup');
  mark('Banker','lamp');
  mark('Opaline','jade','shade');
  mark('Lakeshore','keyboard');
  mark('Alpine flora','flora');
  mark('Reading glasses','flora','spectacles');
  root.traverse(o=>{
    if(!o.isMesh)return;
    const m=o.material;
    if(m.userData.seal)m.userData.centre=markCentre;
    if(m.userData.finish==='reader'){
      m.userData.centre=o.position.clone().set(0,0,0).applyMatrix4(o.matrixWorld);
      m.userData.axis=o.position.clone().set(0,1,0).transformDirection(o.matrixWorld);
    }
    if(m.userData.exclude==='shade'&&m.userData.finish!=='cased')m.userData.probe='lamp';
    if(m.emissiveIntensity>5)m.userData.bulb=true;
    if(m.emissiveIntensity===1.04)m.userData.screen=true;
  });
  return root;
}
