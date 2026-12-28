import {asset} from './edition.js';
import {packing} from './objects/cork.js';
import {stationery} from './shaders/eraser.js';
import {solar} from './shaders/sun.js';
import {harvest} from './shaders/harvest.js';
import {crackMap} from './objects/crazing.js';
import {celadon} from './shaders/celadon.js';
import {networkPixels,pinnate} from './objects/rays.js';
import {tile} from './forms.js';
import {leaves} from './shaders/leaves.js';
import {earth} from './shaders/earth.js';
import {gallery,paper} from './shaders/gallery.js';
import {glass,windowFinish} from './shaders/window.js';
import {plasterSurface} from './shaders/lime.js';
import {beams} from './shaders/beam.js';
import {foundationSurface} from './shaders/pile.js';
import {oak} from './shaders/oak.js';
import {stitchSurfaces,trimSurface} from './shaders/yarn.js';
import {nap} from './shaders/nap.js';
import {paperSurface} from './shaders/papers.js';
import {bindSurface} from './shaders/bindery.js';
import {receive} from './receivers.js';
import {tubes} from './objects/endgrain.js';
import {wood} from './shaders/wood.js';
import {optics} from './shaders/optic.js';
import {gateState} from './gate.js';
import {lampFinish} from './shaders/lamp.js';
import {machining} from './shaders/computer.js';
import {pores} from '../02/walnut.js';
import {fixture} from './shaders/fixture.js';
import {mirrorState} from './mirrors.js';
import {saddleSurface} from './shaders/saddle.js';
import {areoles,floatTile,xylemTile,shoeMarks,woolTile,napTile,strainTile,grainTile,rayTile,glazeTile,corkTile,cremaTile,satinTile,patinaTile} from './matter.js';
import * as T from '../vendor/three.module.js';
import {illuminate as incoming} from '../02/daylight.js';
import {kilnShader} from './shaders/kiln.js';

export async function fields(){
  const state={bedDetail:{value:1},slots:{value:1},letter:{value:1},inclusionDepth:{value:1},granules:{value:packing()},aggregate:{value:1},optics:{value:1},closeLight:{value:1},areaShift:{value:new T.Vector2(.5,1/3)},kernels:{value:1},crackField:{value:crackMap()},crazing:{value:1},heartField:{value:tile(networkPixels(pinnate),768)},ribsField:{value:tile(networkPixels(),768)},areoleField:{value:areoles()},translucent:{value:1},focalRug:{value:0},rugDetail:{value:1},threadDetail:{value:1},focalThread:{value:0},vessels:{value:pores()},receiver:{value:1},relief:{value:1},finish:{value:1},sourceScale:{value:1},figure:{value:1}};
  const loader=new T.TextureLoader();
  await Promise.all(['book','desk','point','wide','cover','deck','cabinet','boards','rug','envelope','slots','bed'].map(async key=>{
    const t=await loader.loadAsync(asset('light/'+key+'.webp'));
    t.flipY=false;t.anisotropy=8;
    if(key==='envelope'||key==='slots'){t.generateMipmaps=false;t.minFilter=t.magFilter=T.LinearFilter;t.anisotropy=1}
    state[key+'Light']={value:t};
  }));
  return {...state,solidGrain:{value:1},crossSection:{value:tubes()},floatField:{value:floatTile()},xylem:{value:xylemTile()},floorWear:{value:shoeMarks()},woolField:{value:woolTile()},napField:{value:napTile()},pile:{value:1},strainField:{value:strainTile()},grainField:{value:grainTile()},rayField:{value:rayTile()},patinaField:{value:patinaTile()},satinField:{value:satinTile()},glazeField:{value:glazeTile()},corkField:{value:corkTile()},cremaField:{value:cremaTile()},aperture:{value:.327},...mirrorState(),...gateState(),surface:{value:1}};
}

export function illuminate(m,state){
  incoming(m,state);
  const u=m.userData;
  const component=u.finish;
  // A lens resolves its own optical path. Its colour covers the scene
  // while depth still belongs to the unrefracted ray behind it. Store
  // the fraction that still follows that ray in the main target alpha.
  // The RGB factors are identical to normal, non-premultiplied blending.
  if(component==='reader')Object.assign(m,{
    blending:T.CustomBlending,blendSrc:T.SrcAlphaFactor,blendDst:T.OneMinusSrcAlphaFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneMinusSrcAlphaFactor
  });
  const cache=m.customProgramCacheKey(),previous=m.onBeforeCompile;
  m.customProgramCacheKey=()=>cache+'v3'+(component||'')+!!u.cover+(u.receive||'')+':'+(u.seesTube!==false)+(component==='brass'&&u.probe==='lamp'?':spun':'');
  m.onBeforeCompile=s=>{
    previous(s);
    if(u.printPane){gallery(s,u.printPane);return}
    if(u.pane){glass(s,u.pane);return}
    s.fragmentShader='uniform float mirror, surface;\n'+s.fragmentShader;
    fixture(s,u);receive(s,u.receive);
    if(component){kilnShader(s,component);machining(s,component);lampFinish(s,component,u.probe);optics(s,u);wood(s,component);bindSurface(s,component);paperSurface(s,component,u);saddleSurface(s,component);nap(s,component);stitchSurfaces(s,u);trimSurface(s,component);oak(s,component);foundationSurface(s,component);beams(s,component);plasterSurface(s,component);windowFinish(s,component);paper(s,component);earth(s,component);leaves(s,component);celadon(s,component);harvest(s,component);stationery(s,component)}
    solar(s,u);
  };
}
