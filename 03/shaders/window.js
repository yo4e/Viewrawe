import {craft,brdf,finish} from './shared.js';
import {valley} from './valley.js';
import {slab} from './slab.js';
import {mirrorRange} from '../mirrors.js';
import {glazing} from '../objects/sash.js';
const windows=glazing();
export const nearGrass=4.12;

export function glass(s,key){
  const w=windows.find(l=>l.key===key);
  const {origin,normal,axis}=w;
  const along=axis.clone().cross(normal).normalize();
  s.uniforms.glassOrigin={value:origin};
  s.uniforms.glassNormal={value:normal};
  s.uniforms.glassTangent={value:axis};
  s.uniforms.glassUp={value:along};
  s.uniforms.glassScale={value:[w.w,w.h]};
  s.vertexShader=`
    varying vec3 locationP;
    varying vec2 pane;
    void main(){
      locationP=position;
      pane=uv;
      gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);
    }
  `;
  s.fragmentShader=`
    varying vec3 locationP;
    varying vec2 pane;
    uniform sampler2D air,alpine,patinaField,satinField,floatField;
    uniform vec3 glassOrigin,glassNormal,glassTangent,glassUp;
    uniform vec2 glassScale;
    uniform float detail,mirror,reflectionPass,ground,meadowDetail;
    uniform sampler2D ${key}Image;
    uniform highp sampler2D ${key}Depth;
    uniform vec3 ${key}Eye;
    uniform float paneOptics;
    ${slab}
    ${valley}
    vec2 axes(vec3 v){return vec2(dot(v,glassTangent),dot(v,glassUp));}
    vec3 reflectedRoom(vec2 lens,vec3 delta,vec3 origin,vec3 ray){
      float h=max(.0001,-dot(delta,glassNormal));
      vec2 atPane=axes(origin)/glassScale;
      vec2 atInfinity=(axes(ray)*(h/max(.0001,dot(ray,glassNormal)))-axes(delta))/glassScale;
      // The depth seen in the on-axis pixel may belong to a nearer
      // object. Re-read it at the first estimate of the intersection.
      float d=textureLod(${key}Depth,lens,0.).x;
      vec2 uv=lens+displace(atPane,atInfinity,d,h,${mirrorRange.toFixed(1)});
      float z=textureLod(${key}Depth,uv,0.).x;
      vec2 next=lens+displace(atPane,atInfinity,z,h,${mirrorRange.toFixed(1)});
      // Accept a second iteration only when it agrees with the depth
      // used to find it. A jump back across a silhouette is ambiguous.
      float test=textureLod(${key}Depth,next,0.).x;
      if(abs(test-z)<=abs(z-d))uv=next;
      return textureLod(${key}Image,uv,0.).rgb;
    }
    uniform float ${key}Valid;
    uniform mat3 outerView;
    // Distant peaks do not move with the visitor. Below the horizon,
    // intersect an elevated eye ray with a meadow at a finite distance.
    vec3 approximation(vec3 v){
      // A smoothstep between panorama and ground directions can
      // reverse the vertical derivative at the horizon. Compress slope
      // instead. For x >= 0 the derivative of x*b/(x+b) is positive.
      float norm=max(.0001,length(v.xz));
      float altitude=max(3.1,cameraPosition.y+3.76);
      float tangent=max(0.,-v.y/norm);
      float first=.082;
      float x=max(tangent-first,0.);
      float parallax=1.74/altitude;
      float depression=min(tangent,first)+x*mix(.171/(.171+x),1.,parallax);
      vec3 dir=v;
      vec2 motion=(cameraPosition.xz-glassOrigin.xz)*smoothstep(.081,.33,tangent);
      // Keep the axis level at each window. The distant town stays on
      // the horizon while the last few metres of grass shift sideways.
      motion.y=0.;
      dir.xz+=motion*max(0.,-v.y)/altitude;
      dir.y=max(v.y,0.)-norm*depression;
      return dir;
    }
    // Grass slopes under the horizon, away from the panorama origin.
    // The small cone approximates the hill, not the mountain silhouettes.
    // Both gables use a single capture position. Solve in reciprocal
    // range to keep all intermediates finite at grazing incidence.
    float fall(vec2 p){
      float r=max(.00001,length(p));
      return .061*r+.034*p.y+(.025-.030*p.y/r)*p.x;
    }
    vec3 fieldRay(vec3 v,vec3 eye,out float k){
      float h=max(2.5,eye.y+3.76);
      k=0.;
      for(int i=0;i<5;i++){
        float a=-v.y-fall(v.xz+eye.xz*k);
        // Smooth the join within about a fifth of one degree.
        float u=clamp(.5+a/.006,0.,1.);
        k=(max(a-.003,0.)+.003*u*u)/h;
      }
      return v+k*vec3(eye.x,eye.y+3.76-1.74,eye.z);
    }
    vec2 latitude(vec3 ray){
      vec3 d=normalize(outerView*ray);
      return vec2(atan(d.z,d.x)*.159154943+.5,asin(clamp(d.y,-1.,1.))*.318309886+.5);
    }
    // Wrap longitude derivatives before mip selection. At the join of
    // the panorama a step through 1.0 is still a short angular step.
    vec3 outside(vec2 uv,out float footprint){
      vec2 x=dFdx(uv),y=dFdy(uv);
      x.x-=round(x.x);y.x-=round(y.x);
      vec2 cells=vec2(textureSize(alpine,0));
      footprint=log2(max(1.,max(length(x*cells),length(y*cells))));
      return ridgeDetail(textureGrad(alpine,uv,x,y).rgb,uv,x,y,cells.x);
    }
    vec3 daylight(vec3 v,vec3 eye){
      float k;
      vec3 dir=fieldRay(v,eye,k);
      if(ground<.5)dir=approximation(v);
      vec2 lonlat=latitude(dir);
      float area;
      vec3 day=outside(lonlat,area);
      if(ground>.5&&meadowDetail>.5){
        // The original capture was closer to the grass. Suppress its
        // magnified vertical grain, then add the short-wavelength part
        // of the same meadow at a fixed, higher projection elevation.
        // Both signals are tied to the *hit*, not the viewing angle.
        vec2 high=latitude(dir-vec3(0.,${nearGrass}*k,0.));
        float cells=float(textureSize(alpine,0).x);
        float sm=log2(max(1.,cells/816.));
        vec3 base=textureLod(alpine,lonlat,max(sm,area)).rgb;
        float wide;
        vec3 field=outside(high,wide);
        vec3 local=textureLod(alpine,high,max(sm+.18,wide)).rgb;
        float lawn=smoothstep(.027,.083,(base.g-base.b)/(base.g+.05));
        float response=clamp((field.g+.083)/(local.g+.083),.32,2.3)-1.;
        float part=smoothstep(.003,.016,k)*(1.-smoothstep(.239,.49,k));
        day=mix(day,base*(1.+response*.642),part*lawn);
      }
      // A second, low-frequency development of the same landscape
      // supplies actual relative radiance for glossy surfaces. Recover
      // only the local contrast from the tone-mapped 4K image.
      if(reflectionPass>.5){
        vec3 energy=(exp2(11.*texture2D(air,vec2(lonlat.x,1.-lonlat.y)).rgb)-1.)/32.;
        float mip=log2(float(textureSize(alpine,0).x)/128.);
        vec3 local=textureLod(alpine,lonlat,mip).rgb;
        vec3 modulation=clamp((day+.034)/(local+.034),.32,2.3);
        return energy*mix(vec3(1.),modulation,.78);
      }
      float haze=.046+.067*exp(-abs(v.y)*14.);
      day=mix(day,vec3(.49,.628,.811),haze);
      return day*vec3(2.07,2.074,2.16);
    }
    void main(){
      vec3 p=locationP-glassOrigin;
      vec2 coord=vec2(dot(p,glassTangent),dot(p,glassUp));
      vec3 incident=normalize(locationP-cameraPosition);
      vec4 bloom=texture2D(patinaField,coord*1.784);
      vec4 motes=texture2D(satinField,coord*12.71);
      vec4 smear=texture2D(patinaField,coord*10.27);

      vec2 margin=min(pane,1.-pane);
      float closest=min(margin.x,margin.y);
      float haze=1.-smoothstep(.0,.119,closest);
      vec2 drift=vec2(.00042*sin(coord.x*42.43+coord.y*4.27),.00053*cos(coord.y*67.34));
      drift+=.000936*(bloom.ga-.5);
      drift+=.009*(pane-.5)*exp(-closest*74.);
      drift*=detail;
      vec2 lens=.5+coord/glassScale;
      float valid=(1.-reflectionPass)*mirror*${key}Valid;
      vec3 radiance;
      if(paneOptics<.5){
        vec3 dir=incident+.674*(drift.x*glassTangent+drift.y*glassUp);
        vec3 day=daylight(dir,cameraPosition);
        vec2 offset=2.*length(locationP-cameraPosition)*drift/glassScale;
        float f0=.042;
        float f=f0+(1.-f0)*pow(1.-clamp(-dot(incident,glassNormal),0.,1.),5.);
        vec3 front=texture2D(${key}Image,lens+offset).rgb;
        vec2 shift=axes(incident)*.0046;
        vec3 back=texture2D(${key}Image,lens+offset+.71*shift/glassScale).rgb;
        float amount=(f+f*(1.-f)*(1.-f))*valid;
        radiance=mix(day,mix(front,back,.435),amount);
      }else{
        float eta=indexSheet.g;
        float graze=smoothstep(.026,.123,-dot(incident,glassNormal));
        vec3 ripple=graze*(drift.x*glassTangent+drift.y*glassUp);
        vec3 n=normalize(glassNormal+ripple);
        // Nearly parallel rolled faces. Their *difference* bends the
        // transmitted ray. Sharing the same ripple leaves it parallel.
        vec3 bed=normalize(glassNormal+(.628+.143*bloom.r)*ripple*graze
                          +(1.-graze)*ripple);
        vec3 inner=refract(incident,n,1./eta);
        vec3 toBack=inner*(gauge/max(.001,-dot(inner,glassNormal)));
        vec3 outRay=refract(inner,bed,eta);
        if(dot(outRay,outRay)<.5)outRay=incident;
        vec3 exitEye=locationP+toBack-length(locationP-cameraPosition)*outRay;
        vec3 day=daylight(outRay,exitEye);
        vec3 face,ghost,rest,through;
        partitionLight(clamp(-dot(incident,n),0.,1.),face,ghost,rest,through);
        // The secondary planar pass stops at one room reflection. Use
        // the same absorption there, with no recursive image feedback.
        radiance=day*(through+(1.-valid)*(face+ghost+rest));
        if(valid>0.){
          vec3 delta=locationP-${key}Eye;
          vec3 first=reflect(incident,n);
          vec3 returning=reflect(inner,bed);
          vec3 stepBack=toBack+returning*(gauge/max(.001,dot(returning,glassNormal)));
          vec3 second=refract(returning,-n,eta);
          if(dot(second,second)<.5)second=first;
          vec3 third=normalize(second+(second-first));
          vec3 room=face*reflectedRoom(lens,delta,vec3(0.),first);
          room+=ghost*reflectedRoom(lens,delta,stepBack,second);
          room+=rest*reflectedRoom(lens,delta,2.*stepBack,third);
          radiance+=valid*room;
        }
      }
      float stain=clamp(.011+.049*haze+.027*(smear.a-.5)+.037*(bloom.a-.5),0.,.134);
      float soil=smoothstep(.681,.836,motes.r)*(.215+.61*haze)*detail;
      float veil=clamp((stain+.166*haze*haze*smear.r)*detail+soil,0.,.647);
      gl_FragColor=vec4(mix(radiance,vec3(.391,.352,.298),veil),1.);
      #include <colorspace_fragment>
    }
  `;
}

export function windowFinish(s,key){
  if(!['enamel','putty','feltStop'].includes(key))return;
  craft(s);
  s.fragmentShader='uniform sampler2D floatField,satinField,patinaField,rayField;\n'+s.fragmentShader;
  if(key!=='enamel'){
    brdf(s,`
      vec3 shift;
      vec2 flake=mineral(patinaField,vRoom*16.747,geoWorld,shift);
      float v=1.+.286*(flake.y-.5)+.378*(flake.x-.496);
      diffuseColor.rgb*=v;
      normal=normalize(normal+detail*mat3(viewMatrix)*shift*.663);
    `);
    return;
  }
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','')
    .replace('#include <normal_fragment_maps>','').replace('#include <color_fragment>','');
  brdf(s,`
    vec3 shift;
    float serial=vColor.r;
    float axis=craftUV.x;
    vec2 local=vRoom.xy;
    vec2 p=mix(local,local.yx,axis);
    vec3 scan=texture2D(map,p/.741+serial).rgb;
    vec3 openTexture=texture2D(normalMap,p/.741+serial).rgb;
    float onSide=1.-abs(geoWorld.z);
    p.y+=onSide*vRoom.z;
    vec2 brushTooth=mineral(patinaField,vRoom*22.61,geoWorld,shift);
    vec4 peel=texture2D(patinaField,p*vec2(4.732,7.36)+serial);
    vec4 time=texture2D(floatField,p*vec2(1.287,2.155));
    vec4 pore=texture2D(rayField,p*vec2(8.04,16.72));
    vec4 brush=texture2D(rayField,p*vec2(2.346,15.721)+serial);
    float end=1.-smoothstep(.00041,.00613,vColor.g);
    float corner=1.-smoothstep(.00039,.00352,vColor.b);
    float age=clamp(.218+.332*end+.61*corner*end+.37*onSide,0.,1.);
    float mass=.633*peel.a+.392*time.r+.352*brushTooth.x+.467*brush.r;
    float loss=smoothstep(.773,.916,(1.1-mass)+.358*age);
    vec3 under=scan*vec3(.551,.322,.183);
    vec3 paint=diffuseColor.rgb*(.861+.157*scan+.149*(peel.a-.5)+.149*brush.r
      +.146*(pore.r-.5)+.118*(brushTooth.y-.498)+.14*(time.a-.505));
    diffuseColor.rgb=mix(diffuseColor.rgb,mix(paint,under,loss),detail);
    vec2 mark=.438*(openTexture.gr-.501)+.442*(brush.gb-.502)+.39*(pore.gb-.501);
    vec3 stroke=vec3(mix(mark,mark.yx,axis),0.);
    normal=normalize(normal+detail*mat3(viewMatrix)*(stroke+shift*.223+vec3(peel.gb-.5,0.)*(loss*.86)));
    roughnessFactor=clamp(.433+.277*loss+.138*(peel.r-.491)+.206*(brushTooth.x-.413),.255,.827);
  `);
  finish(s,`
    float gleam=smoothstep(.004,.164,received.g);
    outgoingLight+=totalSpecular*(gleam-.973);
    outgoingLight+=finish*gleam*.322*fresnel*gables(vRoom,R,material.roughness);
  `);
}
