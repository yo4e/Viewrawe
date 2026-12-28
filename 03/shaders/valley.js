// Low-frequency image and lighting keep their original continuous
// coordinates. Only add resolution for directly visible exterior detail.
export const valley=`
  uniform highp sampler2DArray valleyData;
  uniform highp sampler2D valleyTable;
  uniform float valleyDetail;
  vec3 readPatch(ivec2 key,vec2 at,vec2 gx,vec2 gy,vec3 original){
    ivec2 wrapped=ivec2((key.x+16)%16,key.y);
    ivec2 entry=ivec2(texelFetch(valleyTable,wrapped,0).rg*255.+.5);
    if(entry.x==0)return original;
    vec2 pos=at-vec2(key);
    vec4 gap=vec4(pos.x,1.-pos.x,pos.y,1.-pos.y);
    ivec4 bits=ivec4(entry.y)&ivec4(1,2,4,8);
    gap+=vec4(notEqual(bits,ivec4(0)));
    float edge=min(min(gap.x,gap.y),min(gap.z,gap.w));
    vec3 offset=vec3((8.+pos*512.)/528.,float(entry.x-1));
    vec3 finer=textureGrad(valleyData,offset,gx,gy).rgb;
    return mix(original,finer,smoothstep(0.,.064,edge));
  }
  vec3 ridgeDetail(vec3 original,vec2 uv,vec2 x,vec2 y,float cells){
    if(valleyDetail<=0.||reflectionPass>.5||ground<.5)return original;
    vec2 at=vec2(fract(uv.x),1.-uv.y)*vec2(16.,8.);
    if(at.y<2.||at.y>=5.)return original;
    vec2 span=vec2(8192.,-4096.);
    vec2 gx=x*span,gy=y*span;
    float footprint=max(length(gx),length(gy));
    float weight=1.-smoothstep(.74,1.39,footprint*(cells/8192.));
    if(weight<=0.)return original;
    gx/=528.;gy/=528.;
    ivec2 key=ivec2(at);
    vec2 pos=fract(at);
    ivec2 signDir=ivec2(sign(pos-.5));
    ivec2 adj=key+signDir;
    // Blend over 3 texels on either side of a seam, including corners
    // and the +/- pi wrap. Two WebP encoders may disagree in the gutter.
    vec2 t=.5*(1.-smoothstep(vec2(0.),vec2(3.),512.*min(pos,1.-pos)));
    vec3 c=readPatch(key,at,gx,gy,original);
    if(t.x>0.)c=mix(c,readPatch(ivec2(adj.x,key.y),at,gx,gy,original),t.x);
    if(t.y>0.){
      vec3 b=readPatch(ivec2(key.x,adj.y),at,gx,gy,original);
      if(t.x>0.)b=mix(b,readPatch(adj,at,gx,gy,original),t.x);
      c=mix(c,b,t.y);
    }
    return mix(original,c,weight);
  }
`;
