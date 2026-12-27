import {mirrorState} from './mirrors.js';
import {glazeTile,corkTile,cremaTile} from './matter.js';
import * as T from '../vendor/three.module.js';
import {illuminate as incoming,fields as oldFields} from '../02/daylight.js';
import {kilnShader} from './shaders/kiln.js';

export async function fields(){
  const state=await oldFields();
  return {...state,glazeField:{value:glazeTile()},corkField:{value:corkTile()},cremaField:{value:cremaTile()},aperture:{value:.327},...mirrorState(),surface:{value:1}};
}

export function illuminate(m,state){
  incoming(m,state);
  const u=m.userData;
  const component=u.finish;
  const cache=m.customProgramCacheKey(),previous=m.onBeforeCompile;
  m.customProgramCacheKey=()=>cache+'v3'+(component||'');
  m.onBeforeCompile=s=>{
    previous(s);
    s.fragmentShader='uniform float mirror, surface;\n'+s.fragmentShader;
    if(component)kilnShader(s,component);
  };
}
