import {grooves,spinning} from './spinning.js';
import {craft,brdf,finish} from './shared.js';

export function lampFinish(s,key,probe){
  if(!['brass','gilt','bronze','cased','braid','bulb','bakelite'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D patinaField,glazeField;\n'+s.fragmentShader;
  if(key==='cased'){
    const varying='varying vec4 vLining;varying vec3 vSpread;\n';
    s.vertexShader='attribute vec4 diffuser;attribute vec3 diffuserSlope;\n'+varying+
      s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vLining=diffuser;vSpread=diffuserSlope;');
    s.fragmentShader='uniform float opal;\n'+varying+s.fragmentShader;
    brdf(s,`
      vec3 p=(vRoom-vec3(-.83,1.103,-1.417))*1000.;
      float h=craftUV.y,x=p.x;
      float emerald=craftUV.x;
      vec3 ripple;
      vec2 seed=mineral(glazeField,p/54.,geoWorld,ripple);
      // Small variations in the cased wall, with darker, thicker ends
      // and a lip which gathers more glass. Opal diffusely transmits the
      // long filament. The outer layer then attenuates the red and blue.
      float rolled=1.-smoothstep(-47.,-34.,h);
      float edge=smoothstep(89.,131.,abs(x));
      float stria=sin(.157*x+.033*h+.45*sin(.19*h))+.49*sin(.32*x-.014*h+.39*seed.g);
      float layer=1.07+.39*edge+.42*rolled+.016*stria+.061*(seed.g-.5);
      layer+=.145*smoothstep(17.,56.,h)+.189*(1.-smoothstep(-39.,-7.,h));
      float pathLength=layer/max(.729,sqrt(.54+.46*abs(dot(normal,normalize(vViewPosition)))));
      vec3 filterGlass=exp(-pathLength*vec3(8.64,2.62,3.63));
      float intensity=1.36+.75*exp(-pow((abs(x+8.)/83.),4.)-.00089*h*h)-.52*edge+.27*rolled;
      vec3 diffuser=intensity*vec3(1.12,.815,.508);
      vec3 greenLight=diffuser*filterGlass*vec3(.29,.756,1.28);
      vec3 seedColour=vec3(.004,.082,.046)*(.949+.055*stria);
      float bubble=smoothstep(.18,.42,.5-seed.r);
      totalEmissiveRadiance=mix(diffuser,greenLight,emerald);
      diffuseColor.rgb=mix(vec3(.062,.042,.029),seedColour,emerald);
      normal=normalize(normal+mat3(viewMatrix)*(ripple*.028+vec3(.0029*stria,.0016*sin(h*.37+x*.069),0.))*detail);
      roughnessFactor=mix(.334,.122+.019*seed.g,emerald)+.084*bubble;
      // Cased glass. The opal lining spreads the incident light. Through
      // the outer glaze we see a slightly shifted point on that lining.
      // Follow the transmitted direction and use the first derivative of
      // the spread field to approximate the change in incident energy.
      vec3 eyeGlass=inverseTransformDirection(normalize(vViewPosition),viewMatrix);
      float mu=clamp(dot(geoWorld,eyeGlass),0.,1.);
      float eta=1.52;
      float ct=sqrt(max(.001,1.-(1.-mu*mu)/(eta*eta)));
      float rs=(mu-eta*ct)/(mu+eta*ct);
      float rp=(ct-eta*mu)/(ct+eta*mu);
      float escapeGlass=1.-.5*(rs*rs+rp*rp);
      vec3 tangentV=eyeGlass-geoWorld*mu;
      float gauge=vLining.w;
      vec3 lateral=-(.71*gauge/(eta*ct))*tangentV;
      float fluxShift=exp(clamp(dot(vSpread,lateral),-.34,.34));
      vec3 whiteOpal=vLining.rgb*vec3(.146,.171,.194);
      // The optical depths refer to the whole wall in mm. The physical
      // split between the clear coat and opal is an assumed fraction.
      float cord=.60*stria+.37*sin(.08*x-.24*h+1.91*seed.g);
      float wall=gauge+.812*rolled+.30*edge+detail*(.109*cord+.207*(seed.g-.5));
      vec3 beer=exp(-vec3(1.145,.507,.676)*wall/ct);
      vec3 throughGlass=vec3(.613,.782,1.18)*beer*fluxShift*whiteOpal;
      vec3 opalGlow=mix(whiteOpal,throughGlass,emerald)*escapeGlass;
      totalEmissiveRadiance=mix(totalEmissiveRadiance,opalGlow,opal);
      // Gentle draw streaks in the coloured layer, with smooth turnoff
      // as their projected frequency exceeds the pixel footprint.
      float weavePhase=.873*x-.078*h+.18*sin(.207*h)+.11*cord;
      float sampleGlass=1.-smoothstep(1.2,3.7,fwidth(weavePhase));
      vec3 shear=vec3(.0016*cord+sampleGlass*.00186*cos(weavePhase),.00142*sin(.148*h+.7*cord),0.);
      normal=normalize(normal+opal*detail*emerald*mat3(viewMatrix)*shear);
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.072,.048,.031),
        vec3(.0045,.072,.036)*(.941+.058*cord+.128*(seed.r-.5)),emerald),opal);
      roughnessFactor=mix(roughnessFactor,mix(.33,.099+.037*seed.g+.059*bubble,emerald),opal);

    `);
    finish(s,`
      vec3 reflection=(totalSpecular*1.215)*finish;
      // The integrated inner light replaces diffuse transport from the
      // nearby bulb. It is not added on top of the saturated direct term.
      outgoingLight=totalEmissiveRadiance+totalDiffuse*mix(.18,.86,emerald)+reflection*mix(.26,1.,emerald)*mix(1.,.913,opal);
    `);
  }else if(key==='bulb'){
    brdf(s,`
      vec3 p=(vRoom-vec3(-.83,1.103,-1.417))*1000.;
      vec3 grain;
      vec2 salt=mineral(glazeField,p/9.6,geoWorld,grain);
      float neck=smoothstep(51.,66.45,p.x);
      float frosting=(1.-smoothstep(45.,62.4,p.x))*(.44+.061*(salt.r-.5));
      normal=normalize(normal+mat3(viewMatrix)*grain*.086*frosting);
      roughnessFactor=.126+frosting+.057*(salt.g-.5);
    `);
    finish(s,`
      // A frosted tube with a clear neck and a compressed shoulder.
      // Optical path through the opal layer falls away at the seal.
      float joint=smoothstep(61.4,65.22,p.x);
      float phosphor=(1.-neck)*(.694+.306*facing);
      float glowEnd=1.-smoothstep(62.,92.,abs(p.x+7.));
      float core=(.27+.73*glowEnd)*(.35+.65*phosphor)*phosphor;
      vec3 warm=totalEmissiveRadiance*mix(vec3(.85,.616,.399),vec3(1.),phosphor);
      outgoingLight=warm*(core+.053*(1.-joint))+.16*totalDiffuse+totalSpecular*finish;
    `);
  }else if(key==='bakelite'){
    brdf(s,`
      vec3 p=(vRoom-vec3(-.83,1.103,-1.417))*1000.;
      vec3 grain;
      vec2 salt=mineral(glazeField,p/23.,geoWorld,grain);
      diffuseColor.rgb*=.72+.51*salt.r;
      roughnessFactor=clamp(roughnessFactor-.025+.166*(salt.g-.5),.131,.54);
      normal=normalize(normal+mat3(viewMatrix)*(grain*.076)*detail);
    `);
  }else if(key==='braid'){
    brdf(s,`
      // Sixteen clockwise and sixteen counter-wound strands. Each
      // centre-line rises over a crossing, then dips under the next one.
      vec2 q=vec2(craftUV.y*16.)+vec2(1.,-1.)*craftUV.x*.837;
      vec2 d=fract(q+.5)-.5;
      vec2 side=cos((q-d)*3.14159265);
      vec2 travelAlong=cos(q.yx*3.14159265);
      vec2 peak=sqrt(max(vec2(.001),1.-4.*d*d));
      vec2 z=peak*(.74+vec2(.335,-.335)*travelAlong*side);
      float front=smoothstep(-.09,.09,z.x-z.y);
      float height=max(z.x,z.y);
      float stepSize=max(fwidth(q.x),fwidth(q.y));
      float resolve=1.-smoothstep(.415,1.26,stepSize);
      float silk=1.-smoothstep(.058,.226,stepSize);
      float strands=mix(cos(37.6991*q.y-.53*craftUV.x),cos(37.6991*q.x+.51*craftUV.x),front);
      // Recover the physical gradient from the deformed cable itself.
      float reliefM=.000103*height+.000009*strands*silk;
      vec3 ds=dFdx(vRoom),dt=dFdy(vRoom);
      vec3 coS=cross(dt,geoWorld),coT=cross(geoWorld,ds);
      float a=dot(ds,coS);
      vec3 hills=(coS*dFdx(reliefM)+coT*dFdy(reliefM))*sign(a)/max(abs(a),1.e-13);
      float bias=(front-.5)*.124;
      vec3 yarn=mix(vec3(.83,.81,.737),vec3(1.131,1.164,1.236),front);
      vec3 pigment=yarn*(.41+.774*height+.081*silk*strands+bias);
      diffuseColor.rgb*=mix(vec3(1.),pigment,detail*resolve);
      normal=normalize(normal-mat3(viewMatrix)*hills*detail*resolve);
      roughnessFactor=.758-.096*(height-.38)*resolve;
    `);
    finish(s,`
      float nap=pow(clamp(1.-facing,0.,1.),3.77);
      outgoingLight+=finish*nap*received*.051;
      outgoingLight-=(1.-smoothstep(.006,.179,received.g))*totalSpecular*.91;
    `);
  }else{
    const spunBase=key==='brass'&&probe==='lamp';
    if(spunBase)s.fragmentShader=grooves+s.fragmentShader;
    const age=key==='bronze'?'.31':key==='brass'?'.14':'.055';
    brdf(s,`
      vec3 p=1000.*(vRoom-vec3(-.83,.77,-1.42));
      vec3 slope,grain;
      vec2 spots=mineral(patinaField,p/47.3,geoWorld,slope);
      vec2 oxide=mineral(patinaField,p/167.1,geoWorld,grain);
      float r=length(p.xz);
      float tool=smoothstep(.2,.6,craftUV.y);
      float stock=clamp(`+age+`+craftUV.x*.412,.0,.92);
      float green=smoothstep(.68,1.04,oxide.g*.56+spots.g*.53+stock*.29);
      float film=smoothstep(.38,.84,spots.g*.67+oxide.g*.34);
      float radial=length(vec2(r,p.y*.74));
      float spin=cos(46.1*radial+.28*sin(.55*p.x)+spots.g*1.2);
      float visible=(1.-smoothstep(.034,.157,fwidth(radial)))*tool;
      float cut=visible*spin;
      `+(spunBase?'cut*=1.-turning*(1.-smoothstep(38.5,40.,p.y))*smoothstep(20.,24.,r)*(1.-smoothstep(78.2,79.3,r));':'')+`
      float polish=(spots.r-.5)*.76-.56*(spots.g-.5);
      float wear=clamp(stock*(.58+film)+.62*green,.0,.86)*surface;
      vec3 tarnish=mix(diffuseColor.rgb*vec3(.382,.285,.233),vec3(.054,.094,.063),green);
      diffuseColor.rgb=mix(diffuseColor.rgb,tarnish,wear);
      diffuseColor.rgb*=1.+detail*(.082*cut+.25*polish);
      metalnessFactor=clamp(metalnessFactor-.39*wear,.31,.988);
      roughnessFactor=clamp(roughnessFactor-.057+wear*.304-.139*polish+.025*cut,.117,.714);
      vec3 dir=vec3(p.x,0.,p.z)/max(r,.01);
      vec3 ridge=dir-geoWorld*dot(dir,geoWorld);
      normal=normalize(normal+mat3(viewMatrix)*(slope*(.134+.094*wear)+grain*.048+ridge*.017*cut)*detail);
    `+(spunBase?spinning:''));
    finish(s,`
      float access=smoothstep(.004,.23,received.g);
      vec3 glint=fresnel*gables(vRoom,R,material.roughness);
      outgoingLight+=(finish*mix(.13,1.,access)-1.)*totalSpecular;
      outgoingLight+=finish*glint*.18*access;
    `);
  }
}
