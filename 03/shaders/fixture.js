import {coordinates,frameXZ,charts} from '../keylight.js';
import {radiator} from './radiator.js';
// Broad, finite highlights from the banker's lamp. Its diffuse irradiance
// is baked, including occlusion and indirect paths. Evaluate only the view-
// dependent lobe here. Alpha in the transport file is fractional visibility.
export function fixture(s,u){
  if((u.probe==='lamp'||u.probe==='jade')&&!u.bulb){
    // Keep 8 bits per component, but give near-source irradiance an
    // extended range. Decode before interpolating, like the other bakes.
    s.vertexShader=s.vertexShader.replace('vBounce=bounce*bounce*4.;',
      'vBounce=(exp2(7.*bounce*bounce)-1.)*.5;');
  }
  const keyboard=Object.hasOwn(charts,u.finish);
  const needSource=u.seesTube!==false||keyboard||u.cover;
  s.vertexShader='attribute float glow; varying float vGlow;\n'+s.vertexShader
    .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow=glow;');
  s.fragmentShader=`
    varying float vGlow;
    uniform sampler2D wideLight,coverLight,deckLight;
    uniform float sourceScale,letter;
    ${needSource?radiator:'vec3 lampGGX(vec3 p,vec3 n,vec3 v,float r,vec3 f,float a){return vec3(0.);}'}
  `+s.fragmentShader;
  if(u.desk){
    s.fragmentShader=s.fragmentShader.replace('received=mix(received,field(deskLight,q),receiver*fade(q)*flatTop);',`
      vec2 deskSpace=(vRoom.xz-vec2(-.29,-1.34))/vec2(1.46,.8);
      vec3 topLight=mix(field(wideLight,deskSpace),field(deskLight,q),fade(q));
      received=mix(received,topLight,receiver*flatTop);
    `);
  }
  if(keyboard){
    s.fragmentShader=s.fragmentShader.replace('vec3 received=vBounce;',`
      vec3 received=vBounce;
      vec2 computerLocal=${frameXZ(u.finish)};
      vec4 deckSample=texture2D(deckLight,${coordinates(u.finish)});
      float deckAmount=receiver*${u.seal?'letter*':''}smoothstep(.93,.997,geoWorld.y)*smoothstep(${u.seal?'.9761,.9768':u.finish==='well'?'.78141,.78171':u.finish==='chassis'?'.78177,.782':'.78146,.78206'},vRoom.y);
      received=mix(received,deckSample.rgb*deckSample.rgb*4.,deckAmount);
    `);
  }
  if(u.cover){
    s.fragmentShader=s.fragmentShader.replace('vec3 received=vBounce;',`
      vec3 received=vBounce;
      vec2 bookSpace=localXZ(vRoom.xz-vec2(-.831,-1.136),.158)/vec2(.166,.218);
      float bound=max(abs(bookSpace.x),abs(bookSpace.y));
      float onTop=smoothstep(.7989,.79918,vRoom.y)*(1.-smoothstep(.482,.498,bound));
      vec4 bindingSample=texture2D(coverLight,bookSpace+.5);
      received=mix(received,bindingSample.rgb*bindingSample.rgb*4.,receiver*onTop);
      float bindingGlow=mix(vGlow,clamp((255.*bindingSample.a-128.)/127.,0.,1.),receiver*onTop);
    `);
  }
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 Nlamp=inverseTransformDirection(normal,viewMatrix);
    vec3 Vlamp=inverseTransformDirection(geometryViewDir,viewMatrix);
    outgoingLight+=finish*lampGGX(vRoom,Nlamp,Vlamp,material.roughness,material.specularColor,
      ${u.cover?'bindingGlow':keyboard?'mix(vGlow,clamp((255.*deckSample.a-128.)/127.,0.,1.),deckAmount)':'vGlow'}
      ${u.finish==='chassis'?'*(1.-bore)*(1.-port)':''});
    #include <opaque_fragment>
  `);
}
