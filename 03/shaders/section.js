// Read the section of a billet in world coordinates or in straightened
// coordinates before steam bending. Growth, absorbent vessels and fibre
// orientation share the same slowly displaced cross section.
export function xylem(s,key){
  const bend=key==='bent'||key==='bored';
  if(key!=='entry'&&key!=='walnut'&&!bend)return '';
  if(!bend){
    s.vertexShader='attribute vec3 pithCentre; varying vec3 originP;\n'+s.vertexShader
      .replace('craftUV=uv;','craftUV=uv;originP=pithCentre;');
    s.fragmentShader='varying vec3 originP;\n'+s.fragmentShader;
  }
  s.fragmentShader='uniform sampler2D crossSection;uniform float solidGrain;\n'+s.fragmentShader;
  return (bend?`
    vec3 acrossA=normalize(sGrain);
    vec3 acrossB=cross(Tgrain,acrossA);
    float billet=.315;
    vec2 coreQ=vColor.yz+vec2(.105,.053);
    float lengthF=vColor.x;
  `:`
    vec3 acrossX=grainAxis<.5?vec3(.0,.0,1.):vec3(1.,.0,.0);
    vec3 acrossY=cross(Tgrain,acrossX);
    float billet=grainSeed;
    float sa=.27+2.216*billet;
    vec3 acrossA=acrossX*cos(sa)+acrossY*sin(sa);
    vec3 acrossB=cross(Tgrain,acrossA);
    vec3 offP=vRoom-originP;
    vec2 coreQ=vec2(dot(offP,acrossA)+.12+.119*billet,dot(offP,acrossB));
    float lengthF=metric.x;
  `)+`
    float saltF=billet*19.168;
    float twig=lengthF*14.117+saltF+coreQ.x*12.261;
    float taperF=lengthF*3.418+saltF+coreQ.y*3.451;
    vec2 rippleF=lengthF*vec2(64.723,107.142)+coreQ*vec2(17.312,36.499)+saltF;
    vec2 wriggle=lengthF*vec2(213.732,344.276)+coreQ.yx*vec2(57.,-136.)+saltF;
    // Distortions in metres, together with their axial derivatives.
    vec2 waveF=vec2(.00517*sin(taperF)-.00133*cos(twig),.0021*sin(twig*.762));
    waveF+=vec2(.000324,.000211)*sin(rippleF)+vec2(.000086,.000048)*sin(wriggle);
    vec2 tangentF=vec2(.017671*cos(taperF)+.018775*sin(twig),.02259*cos(twig*.762));
    tangentF+=vec2(.02097,.022607)*cos(rippleF)+vec2(.018381,.016525)*cos(wriggle);
    vec2 sectionP=coreQ+waveF;
    float radiusF=max(.00003,length(sectionP));
    vec2 axisF=sectionP/radiusF;
    float ageF=radiusF*(271.8+89.6*billet);
    float season=ageF+.357*sin(.9273*ageF+saltF)+.152*sin(1.78*ageF+.537*saltF)
      +.521*sin(.317*ageF-saltF)+.109*sin(162.31*sectionP.y+saltF+.471*sin(twig));
    // Roll off before sub-pixel oscillations have a chance to alias.
    float bandF=1.-smoothstep(.115,.665,fwidth(season));
    float summer=cos(6.283185*season);
    float fall=pow(max(0.,.5+.5*summer),4.73);
    float spring=pow(max(0.,.5+.5*cos(6.283185*season-1.36)),2.32);
    float earlywood=1.+bandF*(.628*spring-.346*fall-.127);
    float ringF=bandF*(.029-.219*fall+.062*spring+.041*sin(2.127*ageF));
    vec4 passage=texture2D(crossSection,sectionP/.01664);
    float vesselF=(passage.r-.098065)*earlywood;
    vec3 radialF=axisF.x*acrossA+axisF.y*acrossB;
    vec3 buried=normalize(Tgrain-acrossA*tangentF.x-acrossB*tangentF.y);
    vec3 liftF=acrossA*(passage.g-.502)+acrossB*(passage.b-.502);
    liftF-=Tgrain*dot(liftF,buried);
    liftF-=dot(liftF,geoWorld)*geoWorld;
    vec3 radiusSlope=radialF-dot(radialF,geoWorld)*geoWorld;
    // Short files of cells running radially. The angular cell count is
    // integral, and the neighbouring sectors meet across the branch cut.
    vec2 arcF=vec2(-axisF.y,axisF.x)*860.70993/radiusF;
    float aPix=abs(dot(dFdx(sectionP),arcF))+abs(dot(dFdy(sectionP),arcF));
    float rayVisibility=1.-smoothstep(.139,.629,max(aPix,fwidth(lengthF)*1311.));
    float thetaF=atan(sectionP.y,abs(sectionP.x)<.0000001?.0000001:sectionP.x)*.159154943*5408.;
    float idF=floor(thetaF);
    vec2 rayCoord=vec2(thetaF,1311.*lengthF+.381*sin(idF*1.314)+.527*sin(radiusF*29.6));
    vec2 cellF=floor(rayCoord);
    vec4 rayCode=textureLod(patinaField,vec2(mod(cellF.x,5408.)*.413,cellF.y*.257),0.);
    vec2 diffF=(fract(rayCoord)-.5-clamp((rayCode.ra-.5)*1.142,vec2(-.197),vec2(.197)))/
      vec2(.113+.055*rayCode.r,.197+.088*rayCode.g);
    float flecks=rayVisibility*(1.-smoothstep(.134,1.,dot(diffF,diffF)))*
      (.531+.413*rayCode.r)*smoothstep(.041,.096,radiusF);
    float raysOnCut=1.-abs(dot(radialF,geoWorld));
    float filled=clamp(.64+.253*end+.323*(ripple.r-.5),.418,.948);
    float ringStain=ringF-(.199+.342*filled)*vesselF+.269*(passage.a-.5)
      +flecks*(.286*raysOnCut-.093*end);
    float lustreF=clamp(1.+ringStain,.344,1.687);
    float fraction=solidGrain*detail;
    vec3 stockF=mix(shadeWood,baseWood*(1.-.113*end),.294+.39*end);
    vec3 figureF=mix(vec3(.948,.82,.782),vec3(1.056,1.096,1.2),smoothstep(.49,1.31,lustreF));
    diffuseColor.rgb=mix(diffuseColor.rgb,stockF*lustreF*figureF,fraction);
    normal=normalize(normal+mat3(viewMatrix)*(liftF*.264*earlywood+.021*radiusSlope*bandF*sin(season*6.283185)-raised*.321)*fraction);
    roughnessFactor=clamp(roughnessFactor+fraction*(.127*vesselF-.069*ringF-.043*flecks+.076*(passage.a-.5)),.18,.829);
    Tgrain=mix(Tgrain,normalize(mix(buried,radialF,.61*flecks)),fraction);
  `;
}
