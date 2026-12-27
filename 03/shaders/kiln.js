import {craft,brdf,finish} from './shared.js';

export function kilnShader(s,component){
  if(!['stoneware','cork','brew','bubble'].includes(component))return;
  craft(s);
  if(component==='stoneware'){
    s.fragmentShader='uniform sampler2D glazeField;\n'+s.fragmentShader;
    brdf(s,`
      vec3 p=(vRoom-vec3(.15,.77,-1.39))*1000.;
      vec3 d,d2;
      vec2 speck=mineral(glazeField,p/47.3,geoWorld,d);
      vec2 tide=mineral(glazeField,p/181.7+vec3(.1,.1,.31),geoWorld,d2);
      float glaze=smoothstep(.028,.936,craftUV.x);
      float wheel=1.-smoothstep(44.,50.,length(p.xz));
      float trail=wheel*(.38*sin(2.4*p.y+.6*tide.g+.09*p.x)+.45*sin(p.y*.87+.13*p.z));
      float pool=craftUV.y+.248*(tide.g-.5)+.146*(speck.g-.5)+.038*trail;
      float breakage=smoothstep(.045,.94,-pool);
      float iron=smoothstep(.023,.356,.50-speck.r)*detail;
      float fire=smoothstep(.139,.48,.5-speck.r)*detail;
      float gray=.13*trail+.51*(tide.g-.5)+.34*(speck.g-.5);
      vec3 bisque=vec3(.405,.241,.139)*(.96+gray*.35+.63*(speck.g-.5)+.44*(speck.r-.5));
      vec3 celadon=mix(vec3(.656,.714,.601),vec3(.245,.493,.438),.24+.52*pool);
      celadon*=1.+.28*gray+.016*trail;
      celadon=mix(celadon,vec3(.387,.174,.052),breakage*.79);
      celadon=mix(celadon,vec3(.182,.075,.031),.79*iron);
      vec3 colour=mix(bisque,celadon,glaze);
      diffuseColor.rgb=mix(vec3(.61,.63,.51),mix(colour,vec3(.045,.015,.007),fire),surface);
      roughnessFactor=mix(.811,.213+.074*(tide.g-.5)+.047*(speck.g-.5)+.064*iron,glaze);
      normal=normalize(normal+mat3(viewMatrix)*(d*mix(.74,.073,glaze)+d2*.073)*detail);
    `);
    finish(s,`
      float vis=smoothstep(.005,.26,received.g);
      outgoingLight-=totalSpecular*(1.-finish*mix(.26,1.,vis));
      outgoingLight+=finish*glaze*fresnel*vis*.24*gables(vRoom,R,material.roughness);
      // Light diffusing through the thin, milky lip.
      float through=smoothstep(.854,.861,vRoom.y);
      outgoingLight+=through*vec3(.038,.028,.018)*glaze;
    `);
  }
  if(component==='cork'){
    s.fragmentShader='uniform sampler2D corkField;\n'+s.fragmentShader;
    brdf(s,`
      vec3 d;
      vec3 p=1000.*(vRoom-vec3(.15,.77,-1.39));
      vec2 grit=mineral(corkField,p/47.,geoWorld,d);
      float tint=.03*sin(.19*p.x+.33*p.z);
      vec3 c=mix(vec3(.064,.018,.005),vec3(.648,.357,.133),clamp(grit.r-.087+tint,.0,1.));
      float stain=1.-smoothstep(.16,1.79,abs(length(p.xz-vec2(1.9,-3.11))-29.5+(grit.g-.5)*.93));
      c*=1.+.46*(grit.g-.5)-.22*stain;
      diffuseColor.rgb=mix(vec3(.39,.214,.092),c,surface);
      normal=normalize(normal+mat3(viewMatrix)*d*.89*detail);
      roughnessFactor=.82+.22*(grit.g-.5);
    `);
    finish(s,`
      outgoingLight-=totalSpecular*(1.-finish*smoothstep(0.,.34,received.g));
    `);
  }
  if(component==='brew'){
    s.fragmentShader='uniform sampler2D coffeeImage,cremaField; uniform float coffeeValid,aperture;\n'+s.fragmentShader;
    brdf(s,`
      vec2 p=1000.*(vRoom.xz-vec2(.15,-1.39));
      vec4 crema=texture2D(cremaField,p/51.+.5);
      vec2 u=normalize(p+.0001);
      float swirl=sin(p.x*.55+.19*p.y+sin(p.y*.32+sin(.118*p.x))*1.37)+sin(p.y*.52+.19*p.x);
      float mask=pow(max(0.,dot(u,normalize(vec2(.97,.24)))),18.)
                +pow(max(0.,dot(u,normalize(vec2(-.5,-.8)))),9.);
      float reach=.86+mask*(3.8+3.*(crema.a-.5))+.44*sin(u.x*26.+u.y*8.);
      float foam=1.-smoothstep(-.66,1.1,craftUV.x-reach+(crema.a-.5)*3.56+(crema.r-.5)*2.2);
      foam*=smoothstep(.25,.84,craftUV.x)*smoothstep(.01,.44,crema.r);
      float ring=1.-smoothstep(.12,2.42,craftUV.x);
      vec3 beans=mix(vec3(.034,.009,.0025),vec3(.153,.038,.005),ring)*(.87+.052*swirl+.26*(crema.a-.5));
      vec3 froth=vec3(.54,.246,.065)*(.38+1.09*crema.r);
      diffuseColor.rgb=mix(beans,froth,foam*surface);
      normal=normalize(normal+mat3(viewMatrix)*vec3(crema.g-.502,0.,crema.b-.502)*.31*foam*detail);
    `);
    finish(s,`
      // The near-planar pool sees the reflected interior wall, window and
      // shelf. Switch to the curved interface lobe at the meniscus.
      vec2 sampleAt=p/83.+.5;
      vec2 convection=.00083*vec2(swirl,sin(.23*p.x+.44*p.y+swirl*.31));
      // Convolve the distant reflected image with a pupil independent
      // of the thin surface in focus. Stratify using the film sample.
      float pupil=aperture*min(.0029,length(cameraPosition-vRoom)*.016)/.083;
      vec2 axis=vec2(cos(phase*6.283),sin(phase*6.283));
      vec3 inside=vec3(0.);
      vec2 centre=sampleAt+convection;
      for(int j=0;j<6;j++){
        axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
        inside+=texture2D(coffeeImage,centre+axis*sqrt((float(j)+.5)/6.)*(.002+1.07*pupil)).rgb;
      }
      inside/=6.;
      float f0=.0204;
      float f=f0+(1.-f0)*pow(1.-facing,5.);
      float planarWeight=coffeeValid*smoothstep(.31,2.35,craftUV.x);
      vec3 sky=gables(vRoom,R,.075)*.38;
      vec3 spec=mix(totalSpecular*.53+sky*f,inside*f,planarWeight);
      // A scattering volume cannot reproduce triangle-scale shadows
      // from the sparse spokes under its flat interior. Diffuse response
      // there uses a broad lighting estimate, fading to GI at the wall.
      float middle=smoothstep(1.7,8.,craftUV.x);
      vec3 coffeeBulk=diffuseColor.rgb*vec3(.53,.44,.36);
      outgoingLight+=(coffeeBulk-totalDiffuse)*middle*gi;
      outgoingLight+=finish*spec*(1.-foam*.69*surface)-totalSpecular;
      outgoingLight+=vec3(.046,.014,.001)*foam*surface*crema.r;
    `);
  }
  if(component==='bubble'){
    finish(s,`
      outgoingLight+=fresnel*gables(vRoom,R,.095)*.71;
      outgoingLight+=vec3(.118,.052,.009)*pow(1.-craftUV.x,3.);
    `);
  }
}
