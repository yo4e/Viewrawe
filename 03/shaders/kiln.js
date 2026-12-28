import {porcelain} from './shoulder.js';
import {bark} from './chip.js';
import {craft,brdf,finish} from './shared.js';

// Reuse the same inclusions, coating, colour and waviness on the reflected
// wall. The second evaluation occurs after a branch in a ray traversal, so
// the reflected footprint uses explicit LODs instead of screen derivatives.
function coat(bent){
  const code=`
    vec3 enamel(vec3 p,vec3 geoWorld,vec3 incident,float glaze,float rim,
                out float roughnessFactor,out vec3 bump){
      vec3 d,d2,undulation;
      vec2 tide=mineral(glazeField,p/181.7+vec3(.1,.1,.31),geoWorld,d2);
      float wheel=1.-smoothstep(44.,50.,length(p.xz));
      float trail=wheel*(.38*sin(2.4*p.y+.6*tide.g+.09*p.x)+.45*sin(p.y*.87+.13*p.z));
      // Keep the glossy surface fixed. Only the inclusions in the body
      // are seen through the thin coating, displaced by refraction.
      vec3 warp=p+vec3(
        1.55*sin(.12*p.y+.058*p.z)+.68*cos(.223*p.z+.047*p.x),
        1.85*cos(.088*p.z+.083*p.x)+.81*sin(.19*p.x-.038*p.y),
        1.46*sin(.133*p.x-.064*p.y)+.64*sin(.226*p.y+.069*p.z));
      vec2 flakes=mineral(glazeField,warp/47.3,geoWorld,d);
      float pool=rim+.27*(tide.g-.5)+.162*(flakes.g-.5)+.038*trail;
      float sheet=clamp(.175+.125*pool,.04,.31)*glaze;
      vec3 transmitted=refract(incident,geoWorld,1./1.51);
      vec3 tangentRay=transmitted-geoWorld*dot(transmitted,geoWorld);
      vec3 inclusion=mix(p,warp+sheet*tangentRay/max(.68,-dot(transmitted,geoWorld)),inclusionDepth);
      vec2 speck=mineral(glazeField,inclusion/47.3,geoWorld,undulation);
      float breakage=smoothstep(.045,.94,-pool);
      float melt=clamp(1.31-.73*tide.g-.265*pool,.45,1.25);
      float iron=smoothstep(.043,.373,(.50-speck.r)*melt)*detail;
      float fire=smoothstep(.154,.48,(.5-speck.r)*melt)*detail;
      float gray=.13*trail+.546*(tide.g-.5)+.34*(speck.g-.5);
      vec3 biscuit=vec3(.444,.264,.149)*(.96+gray*.35+.63*(speck.g-.5)+.44*(speck.r-.5));
      vec3 milky=mix(vec3(.74,.738,.618),vec3(.168,.461,.396),.26+.627*pool);
      milky*=1.+.298*gray+.027*trail;
      milky=mix(milky,vec3(.394,.202,.091),breakage*.753);
      milky=mix(milky,vec3(.217,.09,.036),.78*iron);
      vec3 colour=mix(biscuit,milky,glaze);
      vec3 result=mix(vec3(.61,.63,.51),mix(colour,vec3(.043,.014,.006),fire),surface);
      float filmWear=smoothstep(.089,.415,.5-flakes.r);
      roughnessFactor=mix(.811,.192+.092*(tide.g-.5)+.082*(flakes.g-.5)+.082*filmWear,glaze);
      bump=(d*mix(.757,.128,glaze)+d2*.129)*detail;
      return result;
    }
  `;
  if(!bent)return code;
  return `
    vec2 filtered(sampler2D tex,vec3 p,vec3 ng,out vec3 slope,float level){
      vec3 a=ng*ng;
      a*=a;
      a/=max(.00001,a.x+a.y+a.z);
      vec4 x=textureLod(tex,p.zy+vec2(.013,.28),level);
      vec4 y=textureLod(tex,p.xz+vec2(.472,.08),level);
      vec4 z=textureLod(tex,p.xy+vec2(.19,.28),level);
      vec3 m=a.x*vec3(0.,x.b-.502,x.g-.502)+a.y*vec3(y.g-.502,0.,y.b-.502)+a.z*vec3(z.g-.502,z.b-.502,0.);
      slope=m-ng*dot(m,ng);
      return x.ra*a.x+y.ra*a.y+z.ra*a.z;
    }
  `+code.replaceAll('mineral(','filtered(')
    .replace('geoWorld,d2);','geoWorld,d2,.41);')
    .replace('geoWorld,d);','geoWorld,d,1.38);')
    .replace('geoWorld,undulation);','geoWorld,undulation,1.38);');
}

export function kilnShader(s,component){
  if(!['stoneware','cork','brew','bubble'].includes(component))return;
  craft(s);
  if(component==='stoneware'||component==='brew'){
    const bent=component==='brew';
    s.fragmentShader='uniform float inclusionDepth;uniform sampler2D glazeField;\n'+
      s.fragmentShader.replace('void main() {',coat(bent)+'\nvoid main() {');
  }
  if(component==='stoneware'){
    brdf(s,`
      vec3 p=(vRoom-vec3(.15,.77,-1.39))*1000.;
      float glaze=smoothstep(.028,.936,craftUV.x);
      vec3 reliefGlaze;
      diffuseColor.rgb=enamel(p,geoWorld,normalize(vRoom-cameraPosition),glaze,craftUV.y,roughnessFactor,reliefGlaze);
      normal=normalize(normal+mat3(viewMatrix)*reliefGlaze);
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
    s.fragmentShader='uniform sampler2D corkField;\n'+s.fragmentShader.replace('void main() {',bark+'\nvoid main() {');
    brdf(s,`
      vec3 d;
      vec3 p=1000.*(vRoom-vec3(.15,.77,-1.39));
      vec2 grit=mineral(corkField,p/47.,geoWorld,d);
      float tint=.03*sin(.19*p.x+.33*p.z);
      vec3 c=mix(vec3(.064,.018,.005),vec3(.648,.357,.133),clamp(grit.r-.087+tint,.0,1.));
      float stain=1.-smoothstep(.16,1.79,abs(length(p.xz-vec2(1.9,-3.11))-29.5+(grit.g-.5)*.93));
      c*=1.+.46*(grit.g-.5)-.22*stain;
      vec3 pore,dye,bump;
      vec2 dust=mineral(corkField,p/13.7,geoWorld,pore);
      float rough;
      vec3 at=p;
      at.xz=localXZ(p.xz,-.53);
      corkSample(at,geoWorld,dust,pore,dye,bump,rough);
      vec3 dustSlope;
      vec2 powder=mineral(corkField,p/5.17,geoWorld,dustSlope);
      float flecks=smoothstep(.147,.422,.42-powder.r)*smoothstep(.16,.44,dust.r);
      dye=mix(dye,c,.183)*max(.21,1.+.589*(powder.r-.45)+.51*(powder.g-.47)-.43*flecks);
      bump+=.57*dustSlope;
      float amount=aggregate*(1.-smoothstep(.19,.74,max(length(dFdx(p)),length(dFdy(p)))));
      c=mix(c,dye*(1.-stain*.27),amount);
      diffuseColor.rgb=mix(vec3(.39,.214,.092),c,surface);
      d=mix(d,bump,amount);
      normal=normalize(normal+mat3(viewMatrix)*d*.89*detail);
      roughnessFactor=mix(.82+.22*(grit.g-.5),rough,amount);
    `);
    finish(s,`
      outgoingLight-=totalSpecular*(1.-finish*smoothstep(0.,.34,received.g));
    `);
  }
  if(component==='brew'||component==='bubble'){
    s.fragmentShader=`
    ${porcelain}
    uniform float lip;
    uniform sampler2D cremaField;
    uniform float optics;
    // Unpolarised Fresnel between air and a water-based solution.
    float waterReflection(float c){
      const float eta=1.337;
      float t=sqrt(max(0.,1.-(1.-c*c)/(eta*eta)));
      vec2 D=vec2(c,t);
      vec2 rho=(D-eta*D.yx)/(D+eta*D.yx);
      return .5*dot(rho,rho);
    }
    // Distance in mm to the interior side of the vessel, approximated by
    // the cylinder at the local line of contact. The base closes the ray.
    float across(vec2 p,float r,vec3 ray){
      float u=dot(p,ray.xz),a=max(.000001,dot(ray.xz,ray.xz));
      float edge=sqrt(max(0.,u*u+a*(r*r-dot(p,p))));
      return max(0.,(edge-u)/a);
    }
    `+s.fragmentShader;
  }
  if(component==='brew'){
    s.fragmentShader='uniform sampler2D coffeeImage; uniform float coffeeValid,aperture;\n'+s.fragmentShader;
    brdf(s,`
      vec2 p=1000.*(vRoom.xz-vec2(.15,-1.39));
      vec4 crema=texture2D(cremaField,p/36.+.5);
      vec4 fleck=texture2D(cremaField,p.yx/14.71+.2);
      float dWall=max(.0,craftUV.x);
      float radius=length(p)+dWall;
      float swirl=sin(p.x*.33-.12*p.y+sin(p.y*.23+sin(.118*p.x))*1.64)+sin(p.y*.29+.19*p.x);
      float scum=craftUV.y+.48+2.19*(crema.a-.51)+1.24*(fleck.a-.52)+1.13*(crema.r-.5);
      float film=1.-smoothstep(-.32,.41,abs(.54-dWall)+.46-scum);
      float foam=film*smoothstep(.39,1.48,dWall)*smoothstep(.04,.38,crema.r)*surface;
      vec3 beans=vec3(.027,.007,.0019)*(.91+.021*swirl+.12*(crema.a-.5));
      vec3 froth=vec3(.55,.252,.086)*(.35+.925*crema.r+.38*(fleck.r-.5)+.23*crema.a);
      diffuseColor.rgb=mix(beans,froth,foam);
      vec2 slope=.79*(crema.gb-.502)+.32*(fleck.bg-.502);
      normal=normalize(normal+mat3(viewMatrix)*vec3(slope.x,0.,slope.y)*.48*foam*detail);
    `);
    finish(s,`
      vec3 toEye=normalize(cameraPosition-vRoom);
      vec3 nWater=inverseTransformDirection(normal,viewMatrix);
      float f=waterReflection(facing);
      vec3 ray=refract(-toEye,nWater,1./1.337);
      float depth=min(across(p,radius,ray),67.53/max(.001,-ray.y));
      float airHeight=1000.*(vRoom.y-.84953);
      // Approximate the second segment (from the wall to the sky)
      // as straight up. Turbidity and spectrum here are artistic fits.
      float path=depth*(1.-min(0.,ray.y));
      vec3 throughLiquid=exp(-vec3(.239,.757,1.48)*path);
      vec3 wallShade=vec3(.214,.271,.213)*mix(vec3(.51),received,gi);
      vec3 volume=mix(totalDiffuse,wallShade,throughLiquid*optics*(1.-foam));
      // For distant objects, project the directions on the off-axis
      // reflection target. Reject matches outside the pool or underneath
      // the reflected wall. Use the angular room probe for missing rays.
      vec2 virtualEye=1000.*(cameraPosition.xz-vec2(.15,-1.39));
      float h=1000.*(cameraPosition.y-.84953);
      vec2 hit=virtualEye+R.xz*h/max(.001,R.y);
      float reach=airHeight+R.y*across(p,radius,R);
      float border=smoothstep(9.23,11.67,reach);
      vec2 flatRay=p-toEye.xz*airHeight/max(.01,toEye.y);
      float projectRay=optics*smoothstep(.0003,.006,length(nWater.xz));
      vec2 q=mix(flatRay,hit,projectRay);
      vec2 centre=q/83.+.5+.00051*vec2(swirl,sin(.23*p.x+.44*p.y+swirl*.31));
      float pupil=aperture*min(.0029,length(cameraPosition-vRoom)*.016)/.083;
      vec2 axis=vec2(cos(phase*6.283),sin(phase*6.283));
      vec3 inside=vec3(0.);
      for(int j=0;j<6;j++){
        axis=mat2(-.73737,.67549,-.67549,-.73737)*axis;
        inside+=texture2D(coffeeImage,centre+axis*sqrt((float(j)+.5)/6.)*(.0015+1.07*pupil)).rgb;
      }
      inside/=6.;
      vec2 rimAt=q+R.xz*(11.42/max(.0001,R.y));
      float good=(1.-smoothstep(36.5,40.,length(q)))*(1.-smoothstep(36.,41.,length(rimAt)));
      float proj=coffeeValid*mix(1.,good,projectRay);
      vec3 outside=totalSpecular*f/max(.04,fresnel.r)+gables(vRoom,R,.072)*f*.11;
      vec3 dry=vec3(.118,.14,.105)*(.21+.66*clamp(reach*.1,.0,1.));
      if(lip*optics>0.&&projectRay>.0){
        vec3 origin=vec3(p.x,airHeight,p.y);
        float t;
        float gap=lipTrace(origin,R,t);
        border=smoothstep(-.121,.121,gap);
        if(R.y<=0.)dry=volume;
        else if(gap<.121){
          vec3 point=origin+t*R;
          float ir=length(point.xz);
          vec4 at=cupLookup(point,ir);
          vec3 light=mix(vec3(.4),4.*at.rgb,gi);
          // Numerical gradient of the same chart. The tangential
          // derivative matters for the potter's uneven upper lip.
          vec3 b=vec3(0.,.244,0.);
          float a=(cupLookup(point+b,ir).a-cupLookup(point-b,ir).a)/.488;
          vec2 axisR=point.xz/max(.0001,ir);
          vec3 along=.606*vec3(-axisR.y,0.,axisR.x);
          float around=(cupLookup(point+along,ir).a-cupLookup(point-along,ir).a)/1.212;
          vec3 inner=normalize(vec3((a-1.)*axisR.x,a,(a-1.)*axisR.y)+along*(around/.606));
          vec3 location=point+vec3(0.,79.53,0.);
          vec3 slopeIn;
          float glossIn;
          float roll=-smoothstep(.025,.95,inner.y);
          vec3 ceramic=enamel(location,inner,R,1.,roll,glossIn,slopeIn);
          vec3 sideN=normalize(inner+slopeIn);
          vec3 other=reflect(R,sideN);
          float nv=clamp(-dot(sideN,R),0.,1.);
          float fres=.04+.96*pow(1.-nv,5.);
          vec3 specIn=.24*gables(vRoom+.001*t*R,other,glossIn);
          #ifdef USE_ENVMAP
            specIn+=getIBLRadiance(mat3(viewMatrix)*(-R),mat3(viewMatrix)*sideN,glossIn);
          #endif
          dry=.96*ceramic*light+vec3(.038,.028,.018)*smoothstep(4.47,11.47,point.y)
            +fres*specIn*smoothstep(.005,.26,light.g);
        }
      }
      vec3 spec=mix(dry*f,outside,border);
      spec=mix(spec,inside*f,proj*mix(1.,border,projectRay));
      outgoingLight+=(volume*(1.-f)-totalDiffuse)-totalSpecular;
      outgoingLight+=finish*spec*(1.-foam*.78);
      outgoingLight+=vec3(.024,.012,.003)*foam*crema.r;
    `);
  }
  if(component==='bubble'){
    brdf(s,`
      vec2 p=1000.*(vRoom.xz-vec2(.15,-1.39));
      vec4 fleck=texture2D(cremaField,p/36.+.5);
      float dome=craftUV.x;
      float lens=smoothstep(.02,.62,dome)*smoothstep(.093,.47,craftUV.y);
      diffuseColor.rgb=mix(vec3(.215,.095,.028),vec3(.044,.013,.004),lens)*(.717+.674*fleck.a);
    `);
    finish(s,`
      float firstSurface=waterReflection(facing);
      float rim=pow(max(.0,1.-craftUV.x),2.5);
      float height=1000.*(vRoom.y-.84953);
      float side=height+across(p,40.6,R)*R.y;
      float apertureWeight=smoothstep(9.,12.,side);
      if(lip*optics>0.){
        float distanceIn;
        float clearance=lipTrace(vec3(p.x,height,p.y),R,distanceIn);
        apertureWeight=smoothstep(-.16,.16,clearance);
      }
      vec3 angular=totalSpecular*firstSurface/max(.04,fresnel.r);
      vec3 reflectance=angular+firstSurface*gables(vRoom,R,.076)*.24;
      vec3 occluded=mix(vec3(.024,.006,.002),vec3(.18,.17,.13),smoothstep(.0,3.,side));
      outgoingLight-=totalSpecular;
      outgoingLight+=finish*mix(firstSurface*occluded,reflectance,apertureWeight)*(1.7-firstSurface*.7);
      outgoingLight+=vec3(.053,.023,.007)*rim;
    `);
  }
}
