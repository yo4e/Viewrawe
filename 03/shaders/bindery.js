import {ornament} from '../objects/tools.js';
import {craft,brdf,finish} from './shared.js';

const scroll=`
  uniform sampler2D laidPaper;
  uniform float variegated;
  float leafRule(float value,float width,float pixel){
    float coverage=1.-smoothstep(max(width-pixel,-width),width+pixel,abs(value));
    return coverage*min(1.,width/max(pixel,.00001));
  }
  const int marks[64]=int[64](${ornament.join(',')});
  float dieAt(float slot,vec2 p){
    vec2 n=vec2(8.,10.);
    vec2 centre=vec2(mod(slot,8.),floor(slot/8.));
    vec2 dx=dFdx(p)/n,dy=dFdy(p)/n;
    vec2 hit=(centre+clamp(p,.012,.988))/n;
    vec2 a=abs(p-.5);
    float region=1.-smoothstep(.48,.499,max(a.x,a.y));
    return textureGrad(map,hit,dx,dy).r*region;
  }
  // Differential of height with respect to the actual curved surface.
  // The coining depth is in mm. Attenuate when the mark covers < 1 px.
  vec3 impression(vec3 pos,vec3 N,float height){
    vec3 tx=dFdx(pos)*1000.,ty=dFdy(pos)*1000.;
    vec3 A=cross(ty,N),B=cross(N,tx);
    float det=dot(tx,A);
    vec3 slope=(A*dFdx(height)+B*dFdy(height))*(sign(det)/max(1.e-10,abs(det)));
    float scale=1.-smoothstep(.2,.9,max(length(tx),length(ty)));
    return slope*scale*inversesqrt(1.+3.1*dot(slope,slope));
  }

`;

export function bindSurface(s,key){
  if(!['binding','textblock','band'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D patinaField,satinField;\n'+s.fragmentShader;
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
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','')
    .replace('#include <map_pars_fragment>','#include <map_pars_fragment>\n'+scroll);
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
    float plaque=mod(id,5.);
    float sw=plaque==3.?1.337:plaque==4.?1.532:1.446;
    float sh=plaque==2.?5.72:plaque==3.?5.93:6.26;
    vec2 vLabel=vec2(x*sw,(.727-y)*sh);
    vLabel+=.0056*vec2(-vLabel.y,vLabel.x)*sin(id*32.1);
    vec2 label=vLabel+.5;
    float border=max(abs(vLabel.x),abs(vLabel.y));
    float relief=back?1.-smoothstep(.489,.512,border):0.;
    float title=dieAt(id,label)*relief;
    float pale=smoothstep(.12,.251,dot(diffuseColor.rgb,vec3(.36,.53,.11)));
    float labelWear=relief*max(step(.25,mod(id,3.)),pale);
    dye=mix(dye,dye*vec3(.093,.092,.083)+vec3(.026,.007,.004),labelWear*.945);
    float h=min(abs(y-.061),abs(y-.941));
    if(design<2.5)h=min(h,min(abs(y-.22),min(abs(y-.601),abs(y-.849))));
    float rule=leafRule(h-.0167,.00226,width);
    float fine=leafRule(h-.0227,.00083,width);
    float shadow=leafRule(h-.01171,.00216,width);
    float band=max(rule,.814*fine)*envelope;
    float part=float(marks[clamp(int(id),0,63)]);
    vec2 toolPoint=vec2(x*1.67,(.411-y)*6.45)+.5;
    float ornaments=dieAt(part+64.,toolPoint);
    float strike=back?max(title,max(band,ornaments)):0.;
    float faded=(part==11.||part==15.||mod(id,13.)==6.)?.124:1.;
    float foil=back?max(title,max(band,ornaments*faded)):0.;
    // A half binding has a leather spine and two leather triangles.
    // Work in the unreversed face coordinates of the cover board.
    float faceX=x*.99375+.5;
    vec2 side=vec2(faceX,y);
    float edge=min(y,1.-y);
    float run=max(max(.194-faceX,.04-edge)*1.12,
      max(faceX-.942,faceX-.758-edge*1.529));
    run+=.0012*(age.r-.5)+.00071*(speck.g-.5);
    float grainWidth=clamp(.45*fwidth(run),.00032,.004);
    float deckle=(1.-smoothstep(-grainWidth,grainWidth,run));
    float halfBound=mod(id,4.)==0.||id==51.||id==58.?1.:0.;
    float boardMask=back?0.:variegated;
    float marbled=boardMask*deckle*halfBound;
    float inkSet=mod(floor(id*.25),2.);
    vec2 offset=vec2(sin(id*1.93),cos(id*2.84));
    vec2 tank=(side-.5)*(.765+.14*cos(id*.73))+.5+offset*.031;
    if(mod(id,3.)==1.)tank=1.-tank;
    tank+=.00128*(age-.5)+.00048*(speck-.5);
    vec3 mottled=texture2D(laidPaper,vec2(.5*(inkSet+tank.x),tank.y)).rgb;
    float fleck=smoothstep(.64,.898,age.y*.791+speck.r*.461);
    vec3 printed=mix(mottled,vec3(.476,.326,.159),.09+.407*fleck);
    dye=mix(dye,printed*(.89+.46*(speck.r-.5)+.482*(age.r-.5)),marbled);
    float welt=leafRule(run-.012,.00178,grainWidth);
    float groove=leafRule(run-.019,.00099,grainWidth);
    float pair=max(welt,groove)*halfBound;
    float shape=max(abs(faceX-.5)*1.049,abs(y-.5)*1.004);
    float ruled=max(leafRule(shape-.392,.00108,width),leafRule(shape-.408,.0023,width));
    float central=dieAt(part+64.,vec2((faceX-.5)*2.67,(.521-y)*3.84)+.5);
    float boardGold=max(pair,(1.-halfBound)*max(ruled,central));
    float stamp=boardGold*boardMask;
    strike=max(strike,stamp);
    float rich=(mod(id,3.)==1.?1.:.105);
    float gilt=max(foil,stamp*mix(rich,.718,halfBound));
    // Scored hinge at the front of the board. It remains on full bindings.
    float crease=(faceX-.031-.0018*(age.r-.5))/.012;
    float score=boardMask*exp2(-crease*crease*1.84);
    float lip=boardMask*halfBound*exp2(-run*run*49081.);
    dye*=1.-.24*score-.211*lip;
    float pressDepth=.044*labelWear-.077*strike-.156*marbled-.492*score-.116*lip;
    dye*=1.-boardMask*halfBound*.463*leafRule(run,.00137,grainWidth);
    vec3 coined=impression(vRoom,geoWorld,pressDepth);
    dye*=1.-.317*strike;
    float abrasion=smoothstep(.597,.872,.413*speck.r+.743*age.y+.116*weave);
    gilt*=1.-abrasion*detail;
    dye*=1.-.174*shadow*(back?1.:0.);
    vec3 sheenColor=mod(id,7.)==2.?vec3(.656,.629,.509):mod(id,7.)==5.?vec3(.798,.482,.191):vec3(.777,.466,.132);
    vec3 metal=sheenColor*(1.+.25*(age.y-.5)+.143*weave);
    diffuseColor.rgb=mix(dye,metal,gilt);
    roughnessFactor=clamp(mix(mix(.537+.213*cloth-.084*rubbed,.737,marbled),.377,gilt)+.216*(age.g-.5),.214,.932);
    metalnessFactor=gilt*.724;
    normal=normalize(normal+mat3(viewMatrix)*(wear*.167+pores*(.239-.087*gilt+.114*score)-coined)*detail);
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
