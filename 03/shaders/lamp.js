import {craft,brdf,finish} from './shared.js';

export function lampFinish(s,key){
  if(!['brass','gilt','bronze','cased','braid','bulb','bakelite'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D patinaField,glazeField;\n'+s.fragmentShader;
  if(key==='cased'){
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
    `);
    finish(s,`
      vec3 reflection=(totalSpecular*1.215)*finish;
      // The integrated inner light replaces diffuse transport from the
      // nearby bulb. It is not added on top of the saturated direct term.
      outgoingLight=totalEmissiveRadiance+totalDiffuse*mix(.18,.86,emerald)+reflection*mix(.26,1.,emerald);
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
      roughnessFactor=clamp(.238+.166*(salt.g-.5),.131,.37);
      normal=normalize(normal+mat3(viewMatrix)*(grain*.076)*detail);
    `);
  }else if(key==='braid'){
    brdf(s,`
      vec2 uv=craftUV*vec2(1.31,24.);
      float resolve=1.-smoothstep(.26,.81,max(fwidth(uv.x),fwidth(uv.y)));
      vec2 a=6.2831853*vec2(uv.x+uv.y,uv.x-uv.y);
      float weave=mix(cos(a.x),cos(a.y),smoothstep(-.19,.19,cos(uv.y*3.14159)*cos(uv.x*3.14159)));
      diffuseColor.rgb*=1.+(.42*weave+.29*cos(a.x*3.))*resolve*detail;
      roughnessFactor=.76-.085*weave*resolve;
    `);
  }else{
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
    `);
    finish(s,`
      float access=smoothstep(.004,.23,received.g);
      vec3 glint=fresnel*gables(vRoom,R,material.roughness);
      outgoingLight+=(finish*mix(.13,1.,access)-1.)*totalSpecular;
      outgoingLight+=finish*glint*.18*access;
    `);
  }
}
