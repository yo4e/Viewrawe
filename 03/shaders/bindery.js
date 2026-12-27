import {craft,brdf,finish} from './shared.js';

const scroll=`
  float leafRule(float value,float width,float pixel){
    float coverage=1.-smoothstep(max(width-pixel,-width),width+pixel,abs(value));
    return coverage*min(1.,width/max(pixel,.00001));
  }
  float quatrefoil(vec2 p,float aa){
    float a=atan(p.y,p.x);
    float r=length(p);
    float b=.57+.31*cos(4.*a);
    return (1.-smoothstep(b-aa,b+aa,r))*smoothstep(.12,.18+aa,r);
  }
`;

export function bindSurface(s,key){
  if(!['binding','textblock','band'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D patinaField,satinField;\n'+scroll+s.fragmentShader;
  if(key==='band'){
    brdf(s,`
      float fold=craftUV.x;
      float show=1.-smoothstep(.322,.986,fwidth(fold));
      float twist=.5+.5*cos(fold*6.283185);
      float k=mod(floor(craftUV.y+.5),3.);
      vec3 silk=k<.5?vec3(.104,.161,.111):k<1.5?vec3(.064,.096,.157):vec3(.263,.041,.021);
      vec3 straw=vec3(.856,.602,.286);
      vec3 stripe=mix(straw,silk,smoothstep(-.17,.19,sin(fold*3.14159)));
      vec3 thread;
      vec2 yarn=mineral(satinField,vRoom*34.95,geoWorld,thread);
      float lint=1.+.316*(yarn.r-.5)+.244*(yarn.g-.5);
      diffuseColor.rgb=mix((straw+silk)*.409,stripe*(1.122-.594*twist*twist)*lint,show);
      roughnessFactor=.613+.134*(yarn.r-.5);
      normal=normalize(normal+mat3(viewMatrix)*thread*.148*detail);
    `);
    finish(s,`
      outgoingLight+=(smoothstep(.01,.13,received.g)*.69-1.)*totalSpecular;
      outgoingLight+=totalDiffuse*.28*pow(1.-facing,2.);
    `);
    return;
  }
  if(key==='textblock'){
    brdf(s,`
      vec3 grain,stipple;
      vec2 aged=mineral(patinaField,vRoom*8.93,geoWorld,grain);
      vec2 soft=mineral(satinField,vRoom*21.231,geoWorld,stipple);
      float page=craftUV.x*8.864+aged.y*.14;
      float sep=1.-smoothstep(.035,.199,abs(fract(craftUV.y+.5)-.5));
      float resolved=1.-smoothstep(.24,.997,fwidth(page));
      float fox=smoothstep(.653,.944,.766*aged.y+.424*soft.r);
      float slices=cos(page*6.283185)*resolved;
      float blade=cos(page*.727+soft.r*.79)*.046;
      vec3 darkened=vec3(.28,.142,.043);
      diffuseColor.rgb=mix(diffuseColor.rgb,darkened,fox*.893);
      diffuseColor.rgb*=1.+detail*(blade-.173*sep+.154*slices+.361*(soft.r-.5)+.19*(aged.g-.5));
      normal=normalize(normal+detail*mat3(viewMatrix)*(stipple*.172+grain*.107));
      roughnessFactor=.826;
    `);
    finish(s,`
      outgoingLight+=(smoothstep(.006,.19,received.g)-1.)*totalSpecular;
    `);
    return;
  }
  // The pigment on the leather and the pressed metal use different BRDFs.
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','');
  brdf(s,`
    bool back=craftUV.x>0.;
    float u=back?craftUV.x:-craftUV.x-1.;
    float id=floor(u),y=craftUV.y;
    float x=(fract(u)-.5)/.954;
    float design=mod(id,4.);
    float envelope=1.-smoothstep(.339,.486,abs(x));
    float width=clamp(fwidth(y)*.5,.00013,.024);
    float warpSize=back?43.:157.;
    vec2 ply=vec2(x*warpSize,y*225.)/vec2(.554,.471);
    float cloth=step(1.,design)*step(design,2.);
    float resolve=(1.-smoothstep(.24,.875,max(fwidth(ply.x),fwidth(ply.y))))*detail;
    float wft=cos(3.141593*ply.x)*cos(3.141593*ply.y);
    float weave=resolve*mix(cos(6.2831853*ply.x),cos(6.2831853*ply.y),smoothstep(-.19,.19,wft));
    vec3 pores,wear;
    vec2 speck=mineral(satinField,vRoom*17.993,geoWorld,pores);
    vec2 age=mineral(patinaField,vRoom*8.666,geoWorld,wear);
    float corner=max(smoothstep(.468,.5,abs(y-.5)),smoothstep(.39,.491,abs(x)));
    float rubbed=clamp((.92*corner+.26*age.y)*smoothstep(.286,.781,age.y+speck.r*.316),0.,1.);
    vec3 raw=vec3(.317,.158,.061);
    vec3 dye=mix(diffuseColor.rgb,raw,rubbed*.50)*(1.+.414*(age.y-.5)+.368*(speck.r-.5)+.219*weave*cloth);
    vec2 label=vec2(x*1.487+.5,(.727-y)*6.256+.5);
    float border=max(abs(label.x-.5),abs(label.y-.5));
    float relief=back?1.-smoothstep(.492,.53,border):0.;
    vec2 atlas=(vec2(mod(id,8.),floor(id/8.))+clamp(label,.011,.989))/8.;
    float title=texture2D(map,atlas).r*relief;
    float pale=smoothstep(.12,.251,dot(diffuseColor.rgb,vec3(.36,.53,.11)));
    float labelWear=relief*max(step(.25,mod(id,3.)),pale);
    dye=mix(dye,dye*vec3(.093,.092,.083)+vec3(.026,.007,.004),labelWear*.945);
    float h=min(abs(y-.061),abs(y-.941));
    if(design<2.5)h=min(h,min(abs(y-.22),min(abs(y-.601),abs(y-.849))));
    float rule=leafRule(h-.0167,.00226,width);
    float fine=leafRule(h-.0227,.00083,width);
    float shadow=leafRule(h-.01171,.00216,width);
    float band=max(rule,.814*fine)*envelope;
    float ornaments=0.;
    vec2 seal=vec2(x*3.76,(y-.413)*13.152);
    float aa=clamp(width*22.,.04,.611);
    if(design<1.5){
      ornaments=max(quatrefoil(seal,aa),leafRule(length(seal)-1.,.036,aa));
      ornaments=max(ornaments,leafRule(length(seal)-1.15,.014,aa));
    }else if(design<2.5){
      ornaments=leafRule(abs(seal.x)+abs(seal.y)-.776,.043,aa);
      ornaments=max(ornaments,quatrefoil(seal*1.438,aa));
    }
    float gilt=back?max(title,max(band,ornaments)):0.;
    float abrasion=smoothstep(.597,.872,.413*speck.r+.743*age.y+.116*weave);
    gilt*=1.-abrasion*detail;
    dye*=1.-.174*shadow*(back?1.:0.);
    vec3 metal=vec3(.777,.466,.132)*(1.+.25*(age.y-.5)+.143*weave);
    diffuseColor.rgb=mix(dye,metal,gilt);
    roughnessFactor=clamp(mix(.537+.213*cloth-.084*rubbed,.377,gilt)+.216*(age.g-.5),.214,.932);
    metalnessFactor=gilt*.724;
    normal=normalize(normal+mat3(viewMatrix)*(wear*.167+pores*(.239-.057*gilt))*detail);
  `);
  finish(s,`
    float access=smoothstep(.002,.115,received.g);
    outgoingLight+=(finish*mix(.117,1.,access)-1.)*totalSpecular;
    outgoingLight+=finish*fresnel*gables(vRoom,R,material.roughness)*.42*access*gilt;
    // Thin, fractured foil exposes warm bole in diffuse illumination.
    outgoingLight+=gilt*vec3(.251,.129,.034)*received*(1.-.36*abrasion);
    outgoingLight+=pow(1.-facing,3.)*.161*totalDiffuse*cloth;
  `);
}
