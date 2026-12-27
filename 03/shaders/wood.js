import {xylem} from './section.js';
import {reflectedDesk} from './varnish.js';
import {brdf,finish,craft} from './shared.js';

const fibres=`
  uniform sampler2D satinField,patinaField,rayField;
  uniform float figure;
  // Spread a single strand reflection into a cone around the local fibre.
  // Slopes continue to vary within one flat, finished board. The effect
  // remains separate from GGX reflection at the varnish/air boundary.
  float fibreCone(vec3 p,vec3 eye,vec3 lightDir,vec3 ng,vec3 fibre,float width){
    vec3 a=-refract(-eye,ng,.68);
    vec3 b=-refract(-lightDir,ng,.68);
    float mismatch=dot(fibre,a+b);
    float axial=dot(a,fibre);
    float mask=smoothstep(0.,.5,dot(ng,lightDir))*(1.-.72*axial*axial);
    return mask*exp(-mismatch*mismatch/(width*width));
  }
  float ruleAt(float x,float halfWidth,float aa){
    return 1.-smoothstep(halfWidth-aa,halfWidth+aa,abs(x));
  }
`;
const crossband=`
    vec2 margin=vec2(730.,400.)-abs((vRoom.xz-vec2(-.29,-1.34))*1000.);
    float fromEdge=min(margin.x,margin.y);
    float footprint=max(.019,.53*fwidth(fromEdge));
    float cap=smoothstep(.7687,.76996,vRoom.y);
    float band=ruleAt(fromEdge-22.5,5.61,footprint)*cap;
    float borders=max(ruleAt(fromEdge-16.31,1.66,footprint),ruleAt(fromEdge-28.67,1.51,footprint))*cap;
    float narrow=max(ruleAt(fromEdge-16.42,.768,footprint),ruleAt(fromEdge-28.81,.654,footprint))*cap;
    float inner=ruleAt(fromEdge-32.09,.364,footprint)*cap;
    float miter=ruleAt(margin.x-margin.y,.11,max(.075,footprint))*band;
    float rotate=step(margin.y,margin.x);
    float rubbed=1.-smoothstep(8.,21.,fromEdge);
    float other=rotate*max(band,borders)+(1.-rotate)*(1.-smoothstep(14.2,15.,fromEdge));
    if(other>.5)grainAxis=2.;
    grainSeed=mix(.3251,.8914,max(band,borders));
    edgeWear=rubbed*.68+.14*band;
`;
const fielded=`
    bool centre=vRoom.x<-.05;
    float height=centre?96.:vRoom.y>.59?111.:vRoom.y>.44?135.:vRoom.y>.276?153.:181.;
    vec2 size=vec2(centre?829.:399.,height);
    vec2 margin=size*(.5-abs(craftUV-.5));
    float fromEdge=min(margin.x,margin.y);
    float footprint=max(.032,.58*fwidth(fromEdge));
    float cap=smoothstep(-.9675,-.96651,vRoom.z);
    float band=ruleAt(fromEdge-14.28,.506,footprint)*cap;
    float borders=ruleAt(fromEdge-18.,1.756,footprint)*cap;
    float narrow=ruleAt(fromEdge-18.,.622,footprint)*cap;
    float inner=ruleAt(fromEdge-20.87,.276,footprint)*cap;
    float miter=0.;
    edgeWear=.81*ruleAt(fromEdge-2.45,1.02,.56)+.441*ruleAt(fromEdge-10.63,1.491,.72);
    grainAxis=0.;
    grainSeed=fract(height*.06739);
`;
const cut=`
    vec3 Tgrain=grainAxis<.5?vec3(1.,0.,0.):grainAxis<1.5?vec3(0.,1.,0.):vec3(0.,0.,1.);
    vec3 sGrain=grainAxis<.5?vec3(0.,.85,1.):grainAxis<1.5?vec3(1.,0.,.83):vec3(1.,.816,0.);
    vec2 metric=vec2(dot(vRoom,Tgrain),dot(vRoom,sGrain));
    metric+=vec2(grainSeed*1.378,grainSeed*.819);
    float wave0=sin(metric.x*18.77+metric.y*5.24)+.553*sin(metric.y*39.62+metric.x*18.9);
    float wave1=sin(metric.y*86.1+wave0*.94+metric.x*17.24)+.31*sin(metric.x*124.28-metric.y*19.1);
    metric.y+=wave0*.00174+.000392*wave1;
    vec2 plankUV=metric/vec2(1.465,.724);
    vec3 cutGrain=texture2D(map,plankUV).rgb;
    vec3 cutNR=texture2D(normalMap,plankUV).rgb;
    vec3 vessel=texture2D(vessels,metric/vec2(.068,.033)).rgb-.502;
    vec4 pores3=texture2D(rayField,metric/vec2(.0287,.0224))-.5;
    float exposed=abs(dot(Tgrain,geoWorld));
    float end=smoothstep(.553,.99,exposed);
    vec2 crossCut=vec2(dot(sGrain,vRoom),dot(cross(Tgrain,sGrain),vRoom));
    float rings=length(crossCut+vec2(grainSeed+.235,.137));
    float anatomy=cos(rings*2761.7+wave0+.39*wave1+cutGrain.g*7.);
    float rayFade=1.-smoothstep(.00058,.0024,fwidth(rings));
    float endFibres=1.+.082*anatomy*rayFade;
    float colourGrain=dot(cutGrain,vec3(.216,.708,.076));
    float contrast=clamp(1.+1.676*(colourGrain-.581),.35,1.59);
    float radial=mix(contrast,endFibres*.834,end);
    vec3 nick=texture2D(patinaField,metric/vec2(.218,.169)).rga;
    float fine=texture2D(satinField,metric/vec2(.087,.095)).g;
    float rub=clamp(edgeWear*(.6+.72*nick.z+.68*(cutGrain.g-.5)),0.,1.);
    float wear=smoothstep(.681,.977,nick.r)*.782;
    vec3 chatter=texture2D(satinField,metric/vec2(.086,.047)).rag;
    vec3 ripple=texture2D(patinaField,metric/vec2(.673,.191)).rar;
    vec3 curl=texture2D(map,plankUV*vec2(2.789,3.041)+vec2(.18,.59)).rgb;
    float pitch=(curl.g-.581)*.418+pores3.x*.81+.151*(ripple.g-.5);
    float ray=1.-smoothstep(.00009,.00053,fwidth(metric.y));
    float streak=ray*(.17*sin(metric.y*11362.+4.*wave1)+.11*cos(metric.y*6733.+wave0));

    float groove=(cutNR.b-.733);
    vec3 baseWood=diffuseColor.rgb*vec3(.876,.939,.979);
    vec3 shadeWood=baseWood*mix(1.,radial,detail)*(1.+detail*(.99*vessel.x+.366*(nick.z-.5)+.381*wear+pitch+.21*streak+.226*(chatter.r-.5)));
    shadeWood.rgb*=mix(vec3(.75,.53,.39),vec3(1.),smoothstep(.06,.832,radial));
    shadeWood=mix(shadeWood,sqrt(baseWood)*vec3(.75,.625,.472),rub*.45*detail);
    vec3 tangentAcross=sGrain-geoWorld*dot(sGrain,geoWorld);
    vec3 tangentAlong=Tgrain-geoWorld*dot(Tgrain,geoWorld);
    vec3 raised=(tangentAlong*(cutNR.r-.5)+tangentAcross*(cutNR.g-.5))*.786;
    raised+=tangentAlong*vessel.y*.321+tangentAcross*vessel.z*.354;
    raised+=.308*pores3.y*tangentAlong+.348*pores3.z*tangentAcross;
    raised+=tangentAcross*(chatter.b-.502)*.057;
    raised+=tangentAlong*(nick.y-.502+fine-.501)*.142;
    normal=normalize(normal+mat3(viewMatrix)*raised*detail);
    roughnessFactor=clamp(roughnessFactor+detail*(groove*.324-.219*vessel.x+.347*pores3.w+.072*wear-.067*rub+.127*(nick.z-.5)),.184,.72);
    diffuseColor.rgb=shadeWood;
`;
const footAndHand=`
    vec2 knobOffset=(vRoom.xy-vec2(.244,1.013))/vec2(.093,.133);
    float distHand=dot(knobOffset,knobOffset);
    float scuffed=exp(-distHand)*smoothstep(2.063,2.071,vRoom.z);
    float lowest=1.-smoothstep(.06,.34,vRoom.y);
    float shoe=lowest*(.24+.73*exp(-11.*pow(abs(vRoom.x-.11),2.)));
    float mould=1.-smoothstep(2.064,2.067,vRoom.z);
    float lip=exp(-3500.*abs(vRoom.z-2.06398));
    edgeWear=.42*mould+.43*scuffed+.38*shoe+.136*lip;
`;
const rubbed=`
    vec3 s1;
    vec2 mark=mineral(patinaField,vRoom*4.21,geoWorld,s1);
    float knocked=smoothstep(.568,.832,mark.r+.51*(ripple.r-.5));
    float stripVarnish=detail*knocked*clamp(edgeWear*1.611,.0,1.);
    float handPolish=detail*clamp(scuffed*(.692+.701*nick.z)+.273*lip,.0,1.);
    vec3 shineThrough=diffuseColor.rgb*vec3(1.34,1.676,2.031)+vec3(.019,.012,.008);
    diffuseColor.rgb=mix(diffuseColor.rgb,shineThrough,stripVarnish);
    diffuseColor.rgb*=1.-.218*handPolish-.17*shoe*(1.14-nick.z);
    roughnessFactor=clamp(roughnessFactor+.167*stripVarnish-.083*handPolish,.174,.776);
    normal=normalize(normal+mat3(viewMatrix)*s1*(.121*edgeWear+.045)*detail);
`;
const wornMetal=`
      vec2 axisMM=(vRoom.xy-vec2(.244,.906))*1000.;
      vec2 radii=vec2(length(axisMM-vec2(.0,5.19)),length(axisMM-vec2(.0,92.)));
      float triedKey=1.-smoothstep(6.,24.,radii.x);
      float handled=(1.-smoothstep(2.019,2.034,vRoom.z))*(1.-smoothstep(27.,36.,radii.y));
      float rim=exp(-.388*abs(radii.x-7.426))*(1.-smoothstep(2.069,2.070,vRoom.z));
      vec3 slope2;
      vec2 scuff=mineral(patinaField,vRoom*14.17,geoWorld,slope2);
      float fleck=smoothstep(.629,.882,scuff.r);
      float scour=detail*clamp(triedKey*fleck*1.37+handled*(.35+.589*fleck)+.63*rim,.0,1.);
      roughnessFactor=clamp(roughnessFactor+.073*scour*fleck-.109*scour,.141,.762);
      normal=normalize(normal+mat3(viewMatrix)*slope2*(.018+.191*scour)*detail);
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.907,.623,.269),scour*.592);
`;
const edge=`
    vec3 darkWood=shadeWood*vec3(.281,.222,.181);
    vec3 holly=vec3(.617,.416,.191)*(.75+.29*contrast+.252*vessel.x+.51*pores3.x);
    diffuseColor.rgb=mix(diffuseColor.rgb,shadeWood*vec3(.768,.683,.519),band);
    diffuseColor.rgb=mix(diffuseColor.rgb,darkWood,max(inner,borders));
    diffuseColor.rgb=mix(diffuseColor.rgb,holly,narrow);
    diffuseColor.rgb*=1.-.43*miter;
`;
const lustre=`
    float stain=.056+.051*wave0+.029*wave1+.439*(cutGrain.g-.54)+.618*(cutNR.g-.5);
    vec3 fibre=normalize(Tgrain+stain*geoWorld+(.019*wave0+.031*wave1)*sGrain);
    vec3 vWood=normalize(cameraPosition-vRoom);
    vec3 sunWood=normalize(vec3(-.54,1.87,-2.01)-vRoom);
    vec3 rearWood=normalize(vec3(.847,1.27,2.21)-vRoom);
    vec3 deskLamp=normalize(vec3(-.83,1.103,-1.417)-vRoom);
    float coneWidth=.118+.059*cutNR.b+.026*nick.z;
    float sunGlint=fibreCone(vRoom,vWood,sunWood,geoWorld,fibre,coneWidth);
    float rearGlint=fibreCone(vRoom,vWood,rearWood,geoWorld,fibre,coneWidth);
    float littleGlint=fibreCone(vRoom,vWood,deskLamp,geoWorld,fibre,coneWidth*.872);
    float access=smoothstep(.005,.248,received.g);
    vec3 innerLight=vec3(1.,.856,.621)*totalDiffuse*(.317*sunGlint+.212*rearGlint+.278*littleGlint*vGlow);
    outgoingLight+=(innerLight-.067*totalDiffuse)*(1.-end)*figure;
    outgoingLight+=finish*fresnel*gables(vRoom,R,material.roughness)*access*.489;
`;

// Stereographic projection avoids a phase discontinuity at the vertical
// axis. vColor.xyz stores coordinates before the billet was steamed.
const steam=cut.replace(/vec3 Tgrain=[\s\S]*?(?=float wave0=)/,`
    float slope2=dot(craftUV,craftUV);
    vec3 Tgrain=vec3(2.*craftUV.x,1.-slope2,2.*craftUV.y)/(1.+slope2);
    vec3 radialA=normalize(cross(Tgrain,abs(Tgrain.z)<.88?vec3(.33,.368,1.):vec3(1.,.368,.33)));
    vec3 sGrain=radialA+.823*cross(Tgrain,radialA);
    vec2 metric=vec2(vColor.x,vColor.y+.814*vColor.z);
  `).replace(/vec2 crossCut=.*?;/,'vec2 crossCut=vColor.yz;');

// Reflected rays on the top of the rail can hit the lower part of a
// spindle even when the spindle is behind the camera. Bound the reflection
// cone against the shanks. Their centres are those of the seven mortises.
const blocked=`
    vec2 rail=localXZ(vRoom.xz-vec2(-.48,-.41),.28)*1.e3;
    vec2 aim=localXZ(R.xz,.28);
    float tMax=63./max(.155,R.y);
    float nearestBore=1.e3;
    float cutout=0.;
    for(int i=0;i<7;i++){
      float x=(float(i)-3.)*(131./3.);
      vec2 deltaBore=vec2(x,226.-.000258*x*x)-rail;
      nearestBore=min(length(deltaBore),nearestBore);
      float u=clamp(dot(aim,deltaBore)/max(.0001,dot(aim,aim)),.01,tMax);
      float blur=.196+u*material.roughness*material.roughness*1.241;
      float shade=1.-smoothstep(7.61-blur,8.36+blur,length(deltaBore-u*aim));
      cutout=max(cutout,shade*exp(-.013*u)*smoothstep(-.16,.13,R.y));
    }
    float high=smoothstep(15.,22.,vColor.y*1.e3-437.);
    float recess=exp(-max(.0,nearestBore-8.27)*.636);
    outgoingLight*=1.-.58*high*recess;
    outgoingLight*=1.-.709*high*cutout;
`;

export function wood(s,key){
  if(!['bored','bent','entry','walnut','fielded','crossband','brushed','chased','ferrule','knob','escutcheon'].includes(key))return;
  craft(s);
  s.fragmentShader=fibres+s.fragmentShader;
  const lock=key==='knob'||key==='escutcheon';
  const shoe=key==='ferrule';
  if(key==='brushed'||key==='chased'||lock||shoe){
    brdf(s,`
      vec3 slope,grain;
      vec2 scratch=mineral(patinaField,vRoom*18.91,geoWorld,slope);
      vec2 changes=mineral(patinaField,vRoom*7.38,geoWorld,grain);
      float spots=smoothstep(.44,.94,changes.g*.58+scratch.g*.71);
      float polish=smoothstep(.626,.873,scratch.r);
      float darkening=clamp(.77*craftUV.x+.327*spots+.487*(changes.g-.3)-.34*polish,.0,.898);
      float verdigris=smoothstep(.657,.956,darkening*changes.g+.231*scratch.g);
      vec3 patina=mix(diffuseColor.rgb*vec3(.341,.253,.19),vec3(.061,.139,.091),verdigris);
      diffuseColor.rgb=mix(diffuseColor.rgb,patina,darkening);
      roughnessFactor=clamp(roughnessFactor-.062+.214*darkening-.08*polish+.163*(scratch.g-.5),.168,.781);
      metalnessFactor=clamp(metalnessFactor-.34*darkening,.05,.98);
      normal=normalize(normal+mat3(viewMatrix)*(slope*.143+grain*.085)*detail);
    `+(lock?wornMetal:'')+(shoe?`
      float hToe=craftUV.y;
      float latheAngle=hToe*27.5+sin(hToe*8.1)*.29;
      float lathe=sin(latheAngle+.177*scratch.r)*(.86-.517*spots+.343*polish)*(1.-smoothstep(.034,.142,fwidth(hToe)));
      float buff=smoothstep(23.1,24.44,hToe)*(1.-smoothstep(25.6,26.465,hToe));
      float spotted=clamp(.6*spots+.69*scratch.g,0.,1.);
      float sleeve=1.-smoothstep(5.61,9.19,hToe);
      roughnessFactor=clamp(roughnessFactor+lathe*.013+.106*sleeve-.065*buff*spotted,.171,.72);
      vec3 turnAxis=vec3(0.,1.,0.)-geoWorld.y*geoWorld;
      normal=normalize(normal+mat3(viewMatrix)*turnAxis*lathe*.011);
      diffuseColor.rgb*=1.+.017*lathe+.086*buff-.23*sleeve;
    `:''));
    finish(s,`
      float access=smoothstep(.0008,.093,received.g);
      outgoingLight+=(finish*(.11+.84*access)-1.)*totalSpecular;
      outgoingLight+=finish*fresnel*gables(vRoom,R,material.roughness)*access*.474;
    `+(shoe?`
      outgoingLight*=1.-.47*sleeve*(1.-.67*access);
    `:''));
    return;
  }
  const top=key==='crossband',bent=key==='bent'||key==='bored';
  if(bent)s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>','');
  s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>','')
    .replace('#include <map_fragment>','')
    .replace(/vec2 timber=vRoom\.xz;[\s\S]*?(?=#include <lights_physical_fragment>)/,'');
  const section=xylem(s,key);
  brdf(s,`
    float grainAxis=craftUV.y;
    float grainSeed=craftUV.x;
    float edgeWear=0.;
  `+(top?crossband:key==='fielded'?fielded:key==='entry'?footAndHand:'')+(bent?steam:cut)+section+(top||key==='fielded'?edge:key==='entry'?rubbed:''));
  if(top)s.fragmentShader=s.fragmentShader.replace('void main() {',reflectedDesk+'\nvoid main() {');
  finish(s,lustre+(top?`
      vec3 farWood=totalSpecular*ambientVisibility+fresnel*gables(vRoom,R,material.roughness)*access*.489;
      outgoingLight+=finish*cap*nearby(vRoom,inverseTransformDirection(normal,viewMatrix),
        vWood,material.specularColor,material.roughness,farWood);
  `:`
      outgoingLight+=(finish*mix(.076,1.,access)-1.)*totalSpecular;
  `)+(key==='bored'?blocked:''));
}
