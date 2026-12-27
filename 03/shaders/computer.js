import {craft,brdf,finish} from './shared.js';

const texture=`
  vec3 p=vRoom*1000.;
  vec2 xy=localXZ(p.xz+vec2(436.,1317.),.073);
  vec3 viewWorld=normalize(cameraPosition-vRoom);
  vec2 V=localXZ(viewWorld.xz,.073);
  float deckY=p.y-770.;
  vec3 scaleSlope;
  vec2 tint=mineral(satinField,p/27.4,geoWorld,scaleSlope)-.5;
  vec2 micro=texture2D(satinField,xy/71.+vec2(.79,.47)).ra-.5;
`;
// Soft skin polish follows contact, with a few curved traces on the
// trackpad. No external print data. Fade out lines below pixel scale.
const touch=`
  vec2 tip=xy-vec2(9.,65.);
  tip=mat2(.808,-.589,.589,.808)*tip;
  vec2 arcs=(tip-vec2(-15.48,8.2))*vec2(1.,.827);
  float r=length(arcs);
  float rings=cos(15.2*r+.139*arcs.x+.046*arcs.x*arcs.y+micro.g*.74);
  float faint=(1.-smoothstep(.08,.29,fwidth(r)))*exp(-dot(arcs,arcs)/67.);
  float polish=exp(-dot(tip,tip*vec2(.0012,.00086)))*(.69+micro.g*.38);
  normal=normalize(normal+mat3(viewMatrix)*scaleSlope*.047*detail);
  diffuseColor.rgb*=1.+tint.x*.19-.044*polish;
  roughnessFactor=.45+.054*micro.y+.071*tint.r-.09*polish-.052*rings*faint;
`;
const shell=`
  float top=smoothstep(11.85,12.,deckY);
  float edge=1.-smoothstep(0.,.255,abs(deckY-11.881));
  // Each speaker bore is resolved analytically. Upper and lower openings
  // are offset by the angle of view, leaving an exposed, machined wall.
  vec2 at=vec2(abs(xy.x)-149.52,xy.y+32.55);
  float radius=.225,stepY=.963;
  float row=floor(at.y/stepY+.5);
  vec2 q=vec2(at.x+.557*mod(row,2.),at.y);
  vec2 pitch=vec2(1.114,stepY);
  vec2 cell=mod(q+.5*pitch,pitch)-.5*pitch;
  float len=length(cell);
  float width=clamp(max(length(dFdx(at)),length(dFdy(at))),.005,.43);
  float plate=top*(1.-smoothstep(5.18,5.49,abs(at.x)))*(1.-smoothstep(50.4,50.8,abs(at.y)));
  float fade=1.-smoothstep(.32,.94,max(fwidth(at.x),fwidth(at.y)));
  float hole=plate*(1.-smoothstep(radius-width*.54,radius+width*.54,len));
  vec2 deeper=cell-V*vec2(sign(xy.x),1.)*(.136/max(.18,viewWorld.y));
  float core=1.-smoothstep(radius-width*.54,radius+width*.54,length(deeper));
  float bore=mix(.151*plate,hole*(.851+.149*core),fade);
  float cut=plate*fade*exp(-pow(abs(len-radius)/(.032+width*.58),2.));
  vec3 rim=vec3(cell.x*sign(xy.x),0.,cell.y)/max(len,.01);
  normal=normalize(normal-mat3(viewMatrix)*rim*cut*.65);
  roughnessFactor=mix(roughnessFactor,.244,edge*.78);
  metalnessFactor=mix(metalnessFactor,.2,bore);
  // Connector bores run through the actual side loops. The inner anodic
  // finish darkens as the eye moves away from the specular rolled edge.
  float port=smoothstep(148.,153.,abs(xy.x))*(1.-smoothstep(159.24,159.9,abs(xy.x)))
    *smoothstep(5.1,5.55,deckY)*(1.-smoothstep(9.78,10.33,deckY));
  diffuseColor.rgb*=max(.018,1.-.98*bore)*mix(1.,.023,port);
  metalnessFactor*=1.-.84*port;roughnessFactor+=.36*port;
`;
const metal=`
  float brush=texture2D(satinField,xy/vec2(239.,12.)).a-.5;
  normal=normalize(normal+mat3(viewMatrix)*scaleSlope*.053*detail);
  roughnessFactor+=detail*(.045*micro.g+.065*tint.x+.023*brush);
  diffuseColor.rgb*=1.+detail*(.193*tint.r+.047*brush+.03*micro.g);
`;
const keyboard=`
  vec2 keyDelta=mod(xy+vec2(138.,70.2),vec2(18.4,18.2))-vec2(9.2,9.1);
  float centre=exp(-dot(keyDelta,keyDelta)*.025);
  float capTop=smoothstep(12.,12.87,deckY);
  float wear=.46+.33*sin(92.*floor((xy.x+138.)/18.4)+81.*floor((xy.y+70.2)/18.2));
  float spacebar=smoothstep(4.,6.,xy.y)*(1.-smoothstep(36.,44.,abs(xy.x)));
  float polish=mix(centre*wear,exp(-.0022*pow(abs(xy.x+12.),2.)),spacebar)*capTop;
  float glyph=texture2D(map,vMapUv).r;
  float power=length(xy-vec2(124.2,-78.1));
  float line=1.-smoothstep(.061,.194,abs(power-4.85));
  vec2 skin=xy-vec2(-19.3,11.1);
  float track=length(skin*vec2(.89,1.16));
  float ripple=cos(15.41*track+sin(skin.x*.86)+.54*micro.g);
  float oil=exp(-dot(skin,skin)/54.)*smoothstep(.28,.69,.5+micro.g)*spacebar;
  oil*=1.-smoothstep(.14,.26,fwidth(track));
  float ink=glyph;
  vec3 plastic=vec3(.021,.0215,.024)*(1.+(.63*tint.x+.191*micro.g)*detail-.12*polish);
  plastic*=1.-.69*line;
  vec3 letters=vec3(.722,.708,.674)*(1.+.172*tint.x);
  diffuseColor.rgb=mix(plastic,letters,ink);
  totalEmissiveRadiance=vec3(.061,.061,.064)*ink;
  roughnessFactor=.532-.166*polish+.15*tint.x+.082*micro.g-.057*ink-.08*oil*ripple-.127*line;
  normal=normalize(normal+mat3(viewMatrix)*scaleSlope*(.235-.103*polish)*detail);
`;
const screen=`
  vec2 mm=(craftUV-.5)*vec2(304.,190.);
  vec2 border=abs(mm)-vec2(148.,91.);
  float corner=length(max(border,0.))+min(max(border.x,border.y),0.)-4.;
  float panel=1.-smoothstep(-.088,.088,corner);
  vec2 sub=mm*8.419;
  float pixel=1.-smoothstep(.31,1.08,max(fwidth(sub.x),fwidth(sub.y)));
  vec3 phaseRGB=vec3(0.,2.0943951,4.1887902);
  vec3 lcd=1.+pixel*(.17*cos(6.28318*sub.x+phaseRGB)+.11*cos(6.28318*sub.y));
  vec2 scuff=texture2D(satinField,mm/137.).ra-.5;
  float ln=clamp(dot(geoWorld,viewWorld),.0,1.);
  float dust=pow(max(0.,tint.r+.47),19.)*smoothstep(.12,.35,ln);
  totalEmissiveRadiance*=panel*(.39+.61*sqrt(ln))*lcd;
  diffuseColor.rgb=vec3(.0013,.0016,.0023)+detail*(.036*dust+.0021*scuff.y);
  roughnessFactor+=scuff.y*.034+tint.x*.027;
  normal=normalize(normal+mat3(viewMatrix)*scaleSlope*.006*detail);
  // Flush camera behind the top black mask, coaxial glass and iris.
  vec2 at=mm-vec2(0.,97.46);
  float r=length(at);
  float lens=1.-smoothstep(1.28,1.36,r);
  float bevel=exp(-pow(abs(r-1.36)*12.,2.));
  float glass=1.-smoothstep(.84,.94,r);
  vec3 tintLens=mix(vec3(.018,.02,.023),vec3(.009,.024,.037),glass);
  tintLens*=.6+.4*cos(26.*r);
  tintLens*=smoothstep(.28,.38,r);
  vec2 flare=at+.36*vec2(1.,-.89)-V*.16;
  tintLens+=vec3(.196,.282,.41)*exp(-dot(flare,flare)*25.);
  totalEmissiveRadiance+=tintLens*lens+vec3(.074)*bevel;
`;

export function machining(s,key){
  if(!['anodized','chassis','touchpad','keytop','well','hinge','screen','rubberFoot'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D satinField, panelImage;uniform float panelValid;\n'+s.fragmentShader;
  if(key==='keytop')s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','');
  const body=key==='keytop'?keyboard:key==='chassis'?metal+shell:key==='touchpad'?touch:key==='screen'?screen:metal;
  brdf(s,texture+body);
  if(key==='screen'){
    finish(s,`
      vec2 uv=vec2(.5-mm.x/318.,.5+mm.y/203.);
      // The virtual camera looks through the cover from behind. Its
      // positive image Y corresponds to the local bottom of the display.
      uv=vec2(1.)-uv;
      float coating=.021+.79*pow(1.-facing,5.);
      vec2 stepPx=vec2(.0013,.0021)*(1.+scuff.y*.25);
      vec3 wall=texture2D(panelImage,uv).rgb;
      for(int i=0;i<4;i++){
        float a=(float(i)+phase)*1.5708;
        wall+=texture2D(panelImage,uv+stepPx*vec2(cos(a),sin(a))).rgb;
      }
      wall*=.2;
      vec3 spec=mix(totalSpecular*.41,wall*coating,panelValid);
      outgoingLight+=spec*finish-totalSpecular;
      outgoingLight+=dust*vec3(.038,.036,.032)*detail;
    `);
  }else{
    const cone=key==='chassis'?'*(1.-.96*bore)*(1.-.94*port)':key==='keytop'?'*(.28+.72*capTop)':key==='well'?'*.39':'';
    finish(s,'float vis=smoothstep(.005,.31,received.g)'+cone+';'+`
      outgoingLight-=(1.-vis*finish)*totalSpecular;
      outgoingLight+=vis*finish*fresnel*gables(vRoom,R,material.roughness)*.39;
    `);
  }
}
