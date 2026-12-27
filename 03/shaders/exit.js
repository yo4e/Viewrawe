// A positive hit leaves the material. Each ray starts on a front face
// or after an internal reflection. The distance is always in millimetres.
export const exitQuery=`
  uniform highp sampler2D boundaryTree;
  uniform vec3 boundaryOrigin;
  uniform vec2 boundaryRoot;
  vec4 boundaryRecord(int i){
    return texelFetch(boundaryTree,ivec2(i&511,i>>9),0);
  }
  vec3 normalAt(float f){
    vec2 p=vec2(mod(f,4096.),floor(f/4096.))/2047.5-1.;
    vec3 n=vec3(p,1.-abs(p.x)-abs(p.y));
    if(n.z<0.)n.xy=(1.-abs(p.yx))*sign(p.xy);
    return normalize(n);
  }
  vec4 exitSurface(int root,vec3 p,vec3 d,out int visits){
    vec3 id=1./(d+vec3(1.e-18));
    visits=0;
    int i=root;
    int pending[24];int sp=0;
    float closest=180.;
    vec3 N=vec3(.0);
    for(int k=0;k<1024;k++){
      visits++;
      vec4 lower=boundaryRecord(i),upper=boundaryRecord(i+1);
      vec3 a=(lower.xyz-.00003-p)*id,b=(upper.xyz+.00003-p)*id;
      vec3 u=min(a,b),v=max(a,b);
      float begin=max(max(u.x,u.y),max(.0,u.z));
      bool search=begin<=min(min(v.x,v.y),min(closest,v.z));
      if(search&&upper.w<.0){
        int info=int(-upper.w),axis=info&3,right=info>>2;
        bool nearLeft=d[axis]>=.0;
        if(sp==24)return vec4(0.,0.,0.,-3.);
        pending[sp++]=nearLeft?right:i+2;
        i=nearLeft?i+2:right;
        continue;
      }
      i+=2;
      if(search)for(int j=0;j<5;j++){
        if(j>=int(upper.w))break;
        vec4 A=boundaryRecord(i),B=boundaryRecord(i+1),C=boundaryRecord(i+2);i+=3;
        vec3 e=B.xyz-A.xyz,f=C.xyz-A.xyz;
        vec3 q=cross(d,f),s=p-A.xyz;
        float det=dot(e,q);
        if(det>=-1.e-12)continue;
        float x=dot(s,q)/det;
        if(x<-.000004||x>1.000004)continue;
        vec3 c=cross(s,e);
        float y=dot(d,c)/det;
        if(y<-.000004||x+y>1.000004)continue;
        float t=dot(f,c)/det;
        if(t<=.00068||t>=closest)continue;
        closest=t;
        N=normalize(normalAt(A.w)*(1.-x-y)+normalAt(B.w)*x+normalAt(C.w)*y);
        if(dot(N,d)<.001)N=normalize(cross(e,f));
      }
      if(sp==0)return vec4(N,closest==180.?-1.:closest);
      i=pending[--sp];
    }
    return vec4(N,-2.);
  }
`;
