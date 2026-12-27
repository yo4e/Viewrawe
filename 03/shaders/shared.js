// Injected after the standard material's maps, before GGX evaluation.
export function craft(s){
  s.vertexShader='varying vec2 craftUV;\n'+s.vertexShader.replace('#include <begin_vertex>',`
    #include <begin_vertex>
    craftUV=uv;
  `);
  s.fragmentShader=`
  varying vec2 craftUV;
  // Triplanar projection with slopes resolved in a common world frame.
  vec2 mineral(sampler2D tex,vec3 p,vec3 ng,out vec3 slope){
    vec3 a=ng*ng;
    a*=a;
    a/=max(.00001,a.x+a.y+a.z);
    vec4 x=texture2D(tex,p.zy+vec2(.013,.28));
    vec4 y=texture2D(tex,p.xz+vec2(.472,.08));
    vec4 z=texture2D(tex,p.xy);
    vec3 m=a.x*vec3(0.,x.b-.502,x.g-.502)+a.y*vec3(y.g-.502,0.,y.b-.502)+a.z*vec3(z.g-.502,z.b-.502,0.);
    slope=m-ng*dot(m,ng);
    return x.ra*a.x+y.ra*a.y+z.ra*a.z;
  }
  // Approximate the bright sky that is clipped by the 8 bit environment.
  float onePane(vec2 p,vec2 halfSize,float blur){
    vec2 s=abs(p);
    vec2 inside=1.-smoothstep(halfSize-blur,halfSize+blur,s);
    vec2 crossbar=1.-smoothstep(vec2(.024-blur),vec2(.029+blur),s);
    return inside.x*inside.y*(1.-crossbar.x)*(1.-crossbar.y);
  }
  vec3 gables(vec3 p,vec3 d,float rough){
    float b=.003+rough*rough*.81;
    bool front=d.z<0.;
    float z=front?-2.:2.24;
    vec2 h=p.xy+d.xy*(abs(z-p.z)/max(.00001,abs(d.z)));
    float width=b*max(.2,length(vec3(h-p.xy,z-p.z)));
    vec2 centre=front?vec2(-.15,1.645):vec2(.846,1.225);
    float pane=onePane(h-centre,front?vec2(.595,.426):vec2(.287,.351),width);
    vec2 q=(h-vec2(-.578,1.857))*vec2(3.77,3.57);
    float lobe=exp(-dot(q,q)/(1.+9.*width*width));
    vec3 L=front?vec3(.49,.64,.76)+vec3(8.5,8.1,7.4)*lobe:vec3(1.41,1.58,1.97);
    return L*pane/(1.+width*width*6.);
  }
  `+s.fragmentShader;
}

export function brdf(s,glsl){
  s.fragmentShader=s.fragmentShader.replace('#include <lights_physical_fragment>',
    'vec3 geoWorld=inverseTransformDirection(nonPerturbedNormal,viewMatrix);\n'+glsl+'\n#include <lights_physical_fragment>');
}
export function finish(s,glsl){
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`
    vec3 R=inverseTransformDirection(reflect(-geometryViewDir,normal),viewMatrix);
    float facing=clamp(dot(geometryViewDir,normal),0.,1.);
    vec3 fresnel=mix(material.specularColor,vec3(1.),pow(1.-facing,5.));
  `+glsl+'\n#include <opaque_fragment>');
}
