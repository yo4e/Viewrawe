import {augment} from './augment.js';
import {fitPads} from './objects/load.js';
import {scraps} from './objects/curls.js';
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
import {kiln} from './objects/kiln.js';
import {book} from '../02/book.js';
import {pencil} from '../02/pencil.js';
import {eraser} from './objects/eraser.js';
import {group} from './forms.js';
import * as T from '../vendor/three.module.js';

// Project dimensions are millimetres. The scene is built once, with
// the same group traversal order on the CPU and in the browser.
function station(root,mat,landscape,fold){
  const top=group(root,'Desktop',0,770,0);
  computer(group(top,'Lakeshore',-436,0,-1317,.073),mat,landscape);
  const journal=group(top,'Field journal',-69,0,-1150,-.135);
  const height=book(journal,mat);
  pencil(journal,mat,height);
  eraser(group(top,'Rubber',142,0,-1172,-.36),mat);
  scraps(top,mat);
  kiln(group(top,'Kiln • celadon',150,0,-1390,-.53),mat);
  flora(group(top,'Alpine flora',-831,0,-1136,.158),mat,fold);
}

export const finishedRoots=true;
export const finishedFold=true;
export function room(mat,pattern,solved,pages={},roots=finishedRoots,fold=finishedFold,rehung=true){
  const root=new T.Group();
  const lib=bindery(mat);
  library(root,mat,lib);
  const desk=group(root,'Bureau');
  cabinet(group(desk,'Carcase'),mat);
  const shelves=group(desk,'Pigeonholes',-290,770,-1558);
  const kit=pigeonholes(shelves,mat,lib);
  trays(shelves,kit,mat);papers(shelves,mat,lib);
  lamp(group(desk,'Banker',-830,770,-1420),mat);
  writer(group(root,'Writing chair',-480,0,-410,.28),mat);
  const chair=group(root,'Fireside chair',1160,0,-260,-.62);
  salon(chair,mat);weft(chair,mat,pattern);
  station(root,mat,pages.lakeshore??new T.Texture(),fold);
  fittings(mat,casements(root,mat));
  entry(root,mat);
  plaster(root,mat);skirting(root,mat);
  timbers(root,mat);
  pictures(root,mat,pages,rehung);
  const [vine,coinPlant]=containers(root,mat,roots);
  pilea(coinPlant,mat,undefined,roots);pothos(vine,mat);
  harvest(vessel(root,mat).g,mat);
  boards(root,mat);
  fitPads(root);
  carpet(root,mat,pages.dyestuff??new T.Texture(),solved);
  if(roots)augment(root,mat);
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
  mark('Outlet','below','plug');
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
      m.userData.right=new T.Vector3(1,0,0).transformDirection(o.matrixWorld);
      m.userData.axis=o.position.clone().set(0,1,0).transformDirection(o.matrixWorld);
    }
    if(m.userData.exclude==='shade'&&m.userData.finish!=='cased')m.userData.probe='lamp';
    if(m.emissiveIntensity>5)m.userData.bulb=true;
  });
  return root;
}
