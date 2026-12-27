import * as T from '../vendor/three.module.js';

// name, tile width in metres, normal multiplier, nominal roughness
const finishes = {
  wood:['grain',.93,.65,.4], floor:['boards',3.6,.68,.48],
  timber:['timber',1.7,.9,.64], plaster:['lime',1.8,.52,.88],
  cloth:['cloth',.085,.85,.83], leather:['leather',.091,.58,.54],
  paper:['paper',.077,.39,.84], velvet:['velvet',.11,.72,.89]
};

export async function surfaces() {
  const textures={}, loader=new T.TextureLoader();
  const small=matchMedia('(pointer:coarse)').matches;
  await Promise.all([...Object.values(finishes).flatMap(([key])=>[key,key+'-nr']),'alps'].map(async key=>{
    const url='assets/'+key+'.webp';
    const tex=await loader.loadAsync(url).catch(()=>loader.loadAsync(url));
    if(small&&tex.image.width>1024&&['alps','timber','boards','grain-nr'].includes(key)){
      const reduced=document.createElement('canvas');
      reduced.width=key==='alps'?2048:1024;
      reduced.height=reduced.width*tex.image.height/tex.image.width;
      reduced.getContext('2d').drawImage(tex.image,0,0,reduced.width,reduced.height);
      tex.image=reduced;
    }
    if(!key.endsWith('-nr')) tex.colorSpace=T.SRGBColorSpace;
    tex.wrapS=tex.wrapT=T.RepeatWrapping;
    tex.anisotropy=4;
    textures[key]=tex;
  }));
  function mat(kind,color,options={}) {
    const finish=finishes[kind], custom=!!(options.map||options.normalMap);
    const m=new T.MeshStandardMaterial({
      color,roughness:finish?.[3]??({metal:.32,ceramic:.26}[kind]??.65),
      metalness:kind==='metal'?.78:0,...options
    });
    if(finish&&!custom){
      const [key,width,strength]=finish;
      m.map=textures[key]; m.normalMap=textures[key+'-nr'];
      m.normalScale.setScalar(strength);
      m.userData.project=width;
      m.color.multiplyScalar(key==='leather'?1.42:1.55);
    }
    m.userData.kind=kind;
    return m;
  }
  const backdrop=textures.alps;
  backdrop.mapping=T.EquirectangularReflectionMapping;
  return {mat,backdrop};
}

// One bake attribute for low-frequency transport. Direct sun, the BRDF,
// and the box-projected probe still resolve per pixel, including during zoom.
const shadowKernel=T.ShaderChunk.shadowmap_pars_fragment.replace(
  /#if defined\( SHADOWMAP_TYPE_PCF \)[\s\S]*?#elif defined\( SHADOWMAP_TYPE_PCF_SOFT \)/,`
    #if defined( SHADOWMAP_TYPE_PCF )
      float spin=6.283185*fract(phase+52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
      vec2 axis=vec2(cos(spin),sin(spin));
      float s=0.;
      vec2 pixel=1./shadowMapSize;
      // The two lights have different projected texel sizes.
      float spread=shadowMapSize.x>1000.?0.00152:shadowRadius*pixel.x;
      int stepsPCF=travel?5:12;
      for(int j=0;j<12;j++){
        if(j>=stepsPCF)break;
        axis=mat2(-.737369,.67549,-.67549,-.737369)*axis;
        vec2 delta=axis*sqrt((float(j)+.5)/float(stepsPCF))*spread;
        s+=texture2DCompare(shadowMap,shadowCoord.xy+delta,shadowCoord.z);
      }
      shadow=s/float(stepsPCF);
    #elif defined( SHADOWMAP_TYPE_PCF_SOFT )`);

export function shade(m,state) {
  const nr=!!m.userData.project;
  const fabric=['knit','velvet','cloth'].includes(m.userData.kind);
  m.customProgramCacheKey=()=>String(+nr)+String(+fabric)+(m.userData.cork?'cork':!nr&&m.map&&['paper','ceramic','knit'].includes(m.userData.kind)?'detail-'+m.userData.kind:'');
  m.onBeforeCompile=s=>{
    Object.assign(s.uniforms,state);
    s.vertexShader='attribute vec3 bounce; varying vec3 vBounce; varying vec3 vRoom;\n'+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vBounce=bounce*bounce*4.;
      vRoom=position;
    `);
    s.fragmentShader='varying vec3 vBounce; varying vec3 vRoom; uniform float detail; uniform float gi; uniform float phase; uniform bool travel;\n'+s.fragmentShader
      .replace('#include <shadowmap_pars_fragment>',shadowKernel)
      .replace('#include <envmap_physical_pars_fragment>',T.ShaderChunk.envmap_physical_pars_fragment.replace(
        'reflectVec = inverseTransformDirection( reflectVec, viewMatrix );',`
        reflectVec = inverseTransformDirection( reflectVec, viewMatrix );
        vec3 farHit=(vec3(1.92,2.62,2.16)-vRoom)/reflectVec;
        vec3 nearHit=(vec3(-1.92,0.,-1.94)-vRoom)/reflectVec;
        vec3 bound=max(farHit,nearHit);
        float t=min(min(bound.x,bound.y),bound.z);
        vec3 reflectedPoint=vRoom+max(.0,t)*reflectVec;
        reflectVec=normalize(reflectedPoint-vec3(-.12,1.31,-.83));
      `))
      .replace('#include <lights_fragment_maps>',T.ShaderChunk.lights_fragment_maps
        .replace('iblIrradiance += getIBLIrradiance( geometryNormal );','')+`
        irradiance += PI * mix(vec3(.38,.34,.29),vBounce,gi);
      `)
      .replace('#include <opaque_fragment>',(fabric?`
        float nap=pow(max(0.,1.-abs(dot(geometryNormal,geometryViewDir))),3.);
        outgoingLight+=nap*(totalDiffuse*.47+vBounce*.044);
      `:'')+'\n#include <opaque_fragment>');
    if(!nr&&['paper','knit','ceramic'].includes(m.userData.kind)&&m.map){
      s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
        diffuseColor*=mix(vec4(${m.userData.kind==='ceramic'?'.45,.32,.23':'.87,.78,.66'},1.),texture2D(map,vMapUv),detail);
      `).replace('#include <normal_fragment_maps>',T.ShaderChunk.normal_fragment_maps.replace('mapN.xy *= normalScale;', 'mapN.xy *= normalScale*detail;'));
    }
    // The rim of the unglazed foot sits just above the cork.
    // Its small projected footprint falls between the baked samples.
    if(m.userData.cork)s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
      float radius=length(vRoom.xz-vec2(.15,-1.39));
      outgoingLight*=mix(.28,1.,smoothstep(.023,.054,radius));
      #include <opaque_fragment>
    `);
    if(nr) s.fragmentShader=s.fragmentShader
      .replace('#include <map_fragment>',`
        vec3 surfaceColor=texture2D(map,vMapUv).rgb;
        diffuseColor.rgb *= mix(vec3(.62),surfaceColor,detail);
      `)
      .replace('#include <normal_fragment_maps>',`
        vec3 nr=texture2D(normalMap,vNormalMapUv).xyz;
        vec2 xy=(nr.xy*2.-1.)*normalScale*detail;
        normal=normalize(tbn*vec3(xy,sqrt(max(.001,1.-dot(xy,xy)))));
        roughnessFactor=clamp(roughnessFactor*mix(1.,nr.b*1.31,detail),.06,1.);
      `);
  };
}
