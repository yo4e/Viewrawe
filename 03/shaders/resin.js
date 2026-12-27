import {exitQuery} from './exit.js';

const refracted=`
  uniform float resinReady,resin;
  uniform sampler2D resinBehind,resinDepth;
  uniform mat4 readerPV,readerVP;
  vec2 directionUV(vec3 p){
    vec4 v=readerPV*vec4(p,1.);
    return v.xy*(.5/max(.000001,v.w))+.5;
  }
  vec3 reconstruct(vec2 q){
    float d=textureLod(resinDepth,q,0.).r;
    vec4 p=readerVP*vec4(vec3(q,d)*2.-1.,1.);
    return p.xyz/max(.000001,p.w);
  }
  vec3 underGlass(vec3 p,vec3 d,float scatter,out float available){
    float t=clamp((.7992-p.y)/min(-.011,d.y),.0001,.085);
    vec2 a=directionUV(p+d*t);
    available=1.;
    for(int j=0;j<3;j++){
      float here=dot(reconstruct(clamp(a,.0001,.9999))-p,d);
      available*=smoothstep(-.0008,-.00003,here);
      if(here<=0.)break;
      t=min(here,.085);a=directionUV(p+d*t);
    }
    available*=1.-smoothstep(.465,.498,max(abs(a.x-.5),abs(a.y-.5)));
    vec3 X=normalize(vec3(readerPV[0].x,readerPV[1].x,readerPV[2].x));
    float deltaM=scatter+min(.0007,t*.016);
    vec2 dx=directionUV(p+d*t+X*deltaM)-a;
    float lod=log2(max(1.,length(dx*vec2(textureSize(resinBehind,0)))));
    vec3 checkPoint=reconstruct(clamp(a,.001,.999))-(p+d*t);
    available*=1.-smoothstep(.00023,.0022,length(checkPoint));
    vec3 result=textureLod(resinBehind,clamp(a,.0001,.9999),min(lod,6.9)).rgb;
    return result;
  }
  float boundaryF(float c,float k,float eta){
    float a=(eta*c-k)/max(1.e-6,eta*c+k);
    float b=(c-eta*k)/max(1.e-6,c+eta*k);
    return .5*(a*a+b*b);
  }
`;
const marble=`
  uniform highp sampler3D pigment;
  float concentration(vec3 start,vec3 ray,float spanMM,float level){
    float integral=0.;
    const int n=12;
    vec3 size=vec3(.044,.056,.058);
    for(int j=0;j<n;j++){
      float t=(float(j)+.49)*spanMM/float(n);
      vec3 at=(start+ray*t)*size;
      float bulk=textureLod(pigment,at,level).r;
      float vein=textureLod(pigment,at.zxy*2.791+.36,level+.47).r;
      float density=smoothstep(.289,.749,.812*bulk+.229*vein);
      integral+=density;
    }
    return integral/float(n);
  }
`;

export function translucentParts(s,key){
  const brown=key==='acetate';
  s.fragmentShader=exitQuery+refracted+(brown?marble:'')+s.fragmentShader;
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    {
    const float ior=`+(brown?'1.487':'1.409')+`;
    vec3 radiance=outgoingLight-totalDiffuse-totalEmissiveRadiance;
    vec3 start=(vRoom-boundaryOrigin)*1000.;
    vec3 viewRay=normalize(vRoom-cameraPosition);
    float spanMM=length(fwidth(start));
    float available=resin*resinReady*(1.-smoothstep(.31,.79,spanMM));
    if(available>0.){
      vec3 ray=refract(viewRay,geoWorld,1./ior);
      int visits;
      int root=int(boundaryRoot.`+(brown?'y':'x')+`);
      vec4 hit=exitSurface(root,start,ray,visits);
      if(hit.w>0.){
        float pathMM=hit.w;
        vec3 leave=start+ray*hit.w;
        vec3 outside=refract(ray,-hit.xyz,ior);
        float exitCos=dot(ray,hit.xyz);
        // Follow one total internal reflection. The remaining paths
        // roll off toward the diffuse approximation in the solid.
        if(dot(outside,outside)<.5){
          vec3 bounce=reflect(ray,hit.xyz);
          vec4 next=exitSurface(root,leave,bounce,visits);
          if(next.w>0.){
            pathMM+=next.w;
            leave+=bounce*next.w;
            outside=refract(bounce,-next.xyz,ior);
            exitCos=dot(bounce,next.xyz);
            hit.xyz=next.xyz;
          }
        }
        vec3 behind=vec3(.0);
        float trans=0.;
        if(dot(outside,outside)>.5){
          float exitF=boundaryF(exitCos,dot(outside,hit.xyz),ior);
          float enterF=boundaryF(-dot(viewRay,geoWorld),-dot(ray,geoWorld),1./ior);
          float ok;
          float scatterRadius=`+(brown?'(.000064+.000024*pathMM)':'(.000152+.000061*pathMM)')+`;
          behind=underGlass(boundaryOrigin+.001*leave,outside,scatterRadius,ok);
          trans=(1.-exitF)*(1.-enterF)*ok;
        }
        `+(brown?`
        float mip=max(.0,log2(max(.047,spanMM)*3.9));
        float volumeInk=concentration(start,ray,min(9.,hit.w),mip);
        vec3 layer=start+ray*min(.156,.23*hit.w);
        vec3 lamina=layer*vec3(.044,.056,.058);
        float shellInk=textureLod(pigment,lamina,mip).r;
        float swirl=textureLod(pigment,lamina.yzx*4.912+.501,mip+1.36).r;
        float dust=textureLod(pigment,lamina.zxy*12.142,mip+2.74).r;
        float stainField=.566*shellInk+.416*volumeInk+.364*(swirl-.5)+.289*(dust-.5)+
          .27*(rub.r-.5)+.161*(rub.g-.5);
        float ink=smoothstep(.272,.749,stainField);
        float mass=.16+.382*volumeInk+.57*ink;
        vec3 absorb=mix(vec3(.221,.653,1.37),vec3(2.721,3.796,4.9),mass*mass);
        vec3 passage=exp(-pathMM*absorb);
        vec3 stain=mix(vec3(.291,.092,.021),vec3(.016,.0053,.0028),ink);
        vec3 cloudy=stain*(received+.058)*(.142+.39*(1.-passage))*(.834+.291*swirl);
        behind=behind/(1.+.679*behind);
        vec3 optical=cloudy+passage*trans*behind;
        `:`
        vec3 passage=exp(-pathMM*vec3(.147,.185,.249));
        vec3 cloudy=vec3(.651,.546,.411)*(received+.116)*(.047+.566*(1.-passage));
        vec3 optical=cloudy+passage*trans*behind;
        `)+`
        outgoingLight=mix(outgoingLight,radiance+optical,available);
      }
    }
    }
    #include <opaque_fragment>
  `);
}
