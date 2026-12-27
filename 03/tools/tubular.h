// Diffuse light from the frosted region of the tube. A finite side
// and two darker disk caps approximate the curved ends. All in metres.
// The angular measure is d(azimuth about X) times d(direction.x).
namespace tube {
constexpr float R=.0178f,left=-.080f,right=.055f;
constexpr V centre={-.83f,1.103f,-1.417f};
constexpr V radiance={75.6f,48.f,25.8f};
constexpr float capLeft=.72f,capRight=.413f;
struct Integral {
    V d,n;
    float rr,a,b,span,sideY,sideZ,cap,capRatio;
    Integral(V p,V normal):d(centre-p),n(normal){
        rr=d.y*d.y+d.z*d.z;
        a=d.x+left;b=d.x+right;
        if(rr>R*R){
            float inv=1.f/sqrtf(rr);
            sideY=d.y*inv;sideZ=d.z*inv;
            span=2.f*asinf(min(1.f,R*inv));
        }else{
            const float r=sqrtf(rr);
            span=0;sideY=r>1.e-9f?d.y/r:1;sideZ=r>1.e-9f?d.z/r:0;
        }
        cap=a>0?a:b<0?b:0;
        capRatio=cap>0?capLeft:capRight;
    }
    // First radial intersection of a ray from p, before the X
    // component is restored. Clip the X interval to the cosine horizon.
    template<class Add> void side(float u,float v,Add add)const{
        float t=(u-.5f)*span,s=sinf(t),c=cosf(t);
        float l=(rr-R*R)/(sqrtf(rr)*c+sqrtf(max(0.f,R*R-rr*s*s)));
        float y=c*sideY+s*sideZ,z=c*sideZ-s*sideY;
        float near=a,far=b;
        float k=l*(y*n.y+z*n.z);
        float lo=near*n.x+k,hi=far*n.x+k;
        if(max(lo,hi)<=0)return;
        if(lo<0)near=-k/n.x;
        if(hi<0)far=-k/n.x;
        float from=near/sqrtf(near*near+l*l),to=far/sqrtf(far*far+l*l);
        float dx=from+v*(to-from);
        float transverse=sqrtf(max(1.e-12f,1.f-dx*dx));
        V omega={dx,y*transverse,z*transverse};
        add(omega,l/transverse,span*(to-from)/pi);
    }
    template<class Add> void end(float u,float v,Add add)const{
        // The disk near the neck can fill much of the hemisphere.
        // Sample its projected angular span instead of its Euclidean
        // area: this removes 1/r^3 weights near the face.
        float extent=span?span:2*pi;
        float angle=extent*(u-.5f),s=sinf(angle),c=cosf(angle);
        float y=c*sideY+s*sideZ,z=c*sideZ-s*sideY;
        float dist=sqrtf(rr)*c;
        float delta=sqrtf(max(0.f,R*R-rr*s*s));
        float near=max(0.f,dist-delta),far=dist+delta;
        float m=y*n.y+z*n.z,k=n.x*cap;
        float lo=near*m+k,hi=far*m+k;
        if(max(lo,hi)<=0)return;
        if(lo<0)near=-k/m;
        if(hi<0)far=-k/m;
        float from=cap/sqrtf(near*near+cap*cap),to=cap/sqrtf(far*far+cap*cap);
        float dx=from+v*(to-from);
        if(fabsf(dx)<1.e-12f)return;
        float transverse=sqrtf(max(0.f,1.f-dx*dx));
        V omega={dx,y*transverse,z*transverse};
        add(omega,cap/dx,capRatio*extent*fabsf(to-from)/pi);
    }
    template<bool diskArea=false,class Add> void sample(int count,int id,Add add)const{
        int K=0;
        if(cap){
            if(span==0)K=count;
            else{
                float projected=pi*R*R*fabsf(cap);
                float sideArea=2*R*(right-left)*sqrtf(rr);
                K=clamp(int(count*projected/(projected+sideArea)+.5f),1,count-1);
            }
        }
        auto batch=[&](int n,bool disk){
            float u=scramble(13*id+(disk?348:61)),v=scramble(id*7+(disk?81:231));
            auto one=[&](V l,float limit,float w){add(l,limit,w/n);};
            for(int j=0;j<n;j++){
                float i=frac(u+(j+.5f)/n),z=frac(v+(uint32_t(j)*2654435769u>>8)/16777216.f);
                if(!disk)side(i,z,one);
                else if constexpr(diskArea){
                    // Area-measure alternative for the test executable.
                    float r=R*sqrtf(i),theta=2*pi*z;
                    V q={cap,d.y+r*cosf(theta),d.z+r*sinf(theta)};
                    float len=sqrtf(dot(q,q)),inv=1.f/len;
                    one(q*inv,len,capRatio*R*R*fabsf(cap)*(inv*inv*inv));
                }else end(i,z,one);
            }
        };
        if(span&&count>K)batch(count-K,false);
        if(K)batch(K,true);
    }
};
}
template<bool diskArea=false> V fixture(V p,V n,int S,int id,float *visibility=nullptr){
    using namespace tube;
    V d=centre-p;
    float d2=dot(d,d);
    if(d.y<-.066f||d2>3.61f||dot(n,d)<-.084f)return {};
    int count=max(6,S/(d2<.19f?2:5));
    Integral source(p,n);
    float sum=0,total=0;
    source.sample<diskArea>(count,id,[&](V l,float limit,float w){
        float weight=max(0.f,dot(n,l))*w;
        if(weight<=0)return;
        total+=weight;
        if(ray<true>(p,l,limit-.000008f).i<0)sum+=weight;
    });
    // The aperture is modelled by the real tilt, rim and socket. No
    // extra angular falloff; fade only the far, nearly invisible tail.
    float fade=clamp((3.61f-d2)*.625f,0.f,1.f);
    fade*=fade*(3-2*fade);
    if(visibility&&total>1.e-8f)*visibility=fade*sum/total;
    return radiance*(fade*sum);
}
