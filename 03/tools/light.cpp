// Viewrawe 03 | Static diffuse transport, emitters and visibility. No third-party dependencies.
// Distances in metres. RGB radiance. Compile with -O3 -std=c++17 -pthread.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
#include <string>
#include <chrono>
using namespace std;
struct V {
    float x=0,y=0,z=0;
    float operator[](int i)const{return i?i==1?y:z:x;}
    V operator+(V v)const{return {x+v.x,y+v.y,z+v.z};}
    V operator-(V v)const{return {x-v.x,y-v.y,z-v.z};}
    V operator*(V v)const{return {x*v.x,y*v.y,z*v.z};}
    V operator*(float t)const{return {x*t,y*t,z*t};}
};
float dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V unit(V a){return a*(1.f/sqrtf(max(1e-24f,dot(a,a))));}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
V lo(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V hi(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Tri {int a,b,c;V p,e,f,center;};
struct Node {V l,h;int first,end,left,right,axis;};
enum Kind {Skip,Room,Leaf,Pen,Desk,Binding,Studio,Screen,Bulb,Deck,Ground,Rug,Sheet,Lamp,Vinyl,Brew,Wax=19,Envelope,Flap};
bool isPaper(int k){return k==Sheet||k==Envelope||k==Flap;}
vector<int> tag;
vector<V> P,N,rho;
#include "seams.h"
vector<Tri> tris;
vector<Node> tree;
int build(int a,int b){
    int k=tree.size();tree.emplace_back();
    V l{1e6,1e6,1e6},h=l*(-1),L=l,H=h;
    for(int i=a;i<b;i++){
        auto &t=tris[i];
        l=lo(l,lo(t.p,lo(P[t.b],P[t.c])));
        h=hi(h,hi(t.p,hi(P[t.b],P[t.c])));
        L=lo(L,t.center);H=hi(H,t.center);
    }
    V span=H-L;
    int ax=span.y>span.x?1:0;
    if(span.z>span[ax])ax=2;
    tree[k]={l,h,a,b,-1,-1,ax};
    if(b-a>6){
        int m=(a+b)/2;
        nth_element(tris.begin()+a,tris.begin()+m,tris.begin()+b,[ax](const Tri &u,const Tri &v){return u.center[ax]<v.center[ax];});
        int left=build(a,m),right=build(m,b);tree[k].left=left;tree[k].right=right;
    }
    return k;
}
struct Hit {int i=-1; float u=0,v=0;};
template<bool any,int mode=0> Hit ray(V p,V d,float limit,int surface=Deck){
    Hit h;
    V inv{1/(d.x+1e-22f),1/(d.y+1e-22f),1/(d.z+1e-22f)};
    int stack[64]={0};int count=1;
    while(count){
        auto &node=tree[stack[--count]];
        V aa=(node.l-p)*inv, bb=(node.h-p)*inv, a=lo(aa,bb),b=hi(aa,bb);
        if(max(0.f,max(a.x,max(a.y,a.z)))>min(limit,min(b.x,min(b.y,b.z))))continue;
        if(node.left>=0){
            bool flip=d[node.axis]<0;
            stack[count++]=flip?node.left:node.right;
            stack[count++]=flip?node.right:node.left;
            continue;
        }
        for(int i=node.first;i<node.end;i++){
            auto &t=tris[i];if((mode==1&&tag[t.a]!=Leaf)||(mode==2&&tag[t.a]!=surface)
               ||(mode==3&&tag[t.a]!=Ground)||(mode==4&&tag[t.a]!=Rug))continue;
            V s=p-t.p,r=cross(d,t.f);
            float det=dot(t.e,r);
            if(fabsf(det)<1e-13f)continue;
            float u=dot(s,r)/det;
            if(u<0||u>1)continue;
            V q=cross(s,t.e);float v=dot(d,q)/det;
            if(v<0||u+v>1)continue;
            float dist=dot(t.f,q)/det;
            if(dist>0.000008f&&dist<limit){h={i,u,v};if(any)return h;limit=dist;}
        }
    }
    return h;
}
template<class F>void parallel(int size,F fn){
    atomic<int> cursor=0;vector<thread> pool;
    for(unsigned j=0;j<min(4u,max(1u,thread::hardware_concurrency()));j++)
        pool.emplace_back([&]{
            for(;;){
                int a=cursor.fetch_add(128);
                if(a>=size)break;
                for(int i=a;i<min(size,a+128);i++)fn(i);
            }
        });
    for(auto &t:pool)t.join();
}
float frac(float x){return x-floorf(x);}
constexpr float pi=3.14159265f;
struct Patch {int x,y,w,h;V at,u,v,n;};
int patchW=0,patchH=0;
vector<Patch> patches;
struct Chart {int kind,x,y,w,h,transpose;float width,depth,z,minY;V at;float yaw;};
int deckW=0,deckH=0;
vector<Chart> charts;
void readScene(const char* path){
    FILE *f=fopen(path,"rb");if(!f)exit(2);
    auto read=[&](void* dest,size_t bytes){if(fread(dest,1,bytes,f)!=bytes)exit(3);};
    int groups;read(&groups,4);
    while(groups--){
        int n,t,kind,base=P.size();V color;
        read(&n,4);read(&t,4);read(&kind,4);read(&color,12);
        tag.resize(base+n,kind);P.resize(base+n);N.resize(base+n);rho.resize(base+n,color);
        read(P.data()+base,n*12);read(N.data()+base,n*12);
        if(kind!=Skip&&kind!=Bulb)seams.collect(base,n);
        for(int i=0;i<t;i++){
            int a[3];read(a,12);if(kind==Skip||kind==Bulb)continue;
            int A=a[0]+base,B=a[1]+base,C=a[2]+base;
            V p=P[A],e=P[B]-p,q=P[C]-p;
            if(dot(cross(e,q),cross(e,q))>1e-23f)
                tris.push_back({A,B,C,p,e,q,p+(e+q)*(1.f/3)});
        }
    }
    int count=0;
    read(&patchW,4);read(&patchH,4);read(&count,4);
    patches.resize(count);
    for(auto &p:patches){
        read(&p.x,4);read(&p.y,4);read(&p.w,4);read(&p.h,4);
        read(&p.at,12);read(&p.u,12);read(&p.v,12);read(&p.n,12);
    }
    read(&deckW,4);read(&deckH,4);read(&count,4);
    charts.resize(count);
    for(auto &c:charts){
        read(&c.kind,4);read(&c.x,4);read(&c.y,4);
        read(&c.w,4);read(&c.h,4);read(&c.transpose,4);
        read(&c.width,4);read(&c.depth,4);read(&c.z,4);read(&c.minY,4);
        read(&c.at,12);read(&c.yaw,4);
    }
    fclose(f);build(0,tris.size());
}

// Daylight through the two window openings. The measured environment
// is split into sky and a finite solar cone. Keep the old cloud for tests.
// Samples in aperture area -> solid angle -> Lambert irradiance divided by pi.
float scramble(int i){
    uint32_t x=i; x^=x>>16;x*=0x7feb352du;x^=x>>15;x*=0x846ca68bu;x^=x>>16;
    return float(x>>8)/16777216.f;
}
#include "sky.h"
enum class Method {Old,Area,Angle,Split,Frame,Guided,Adaptive,Portal,Cosine,Production};
// Rectangular aperture centred in the plane z=constant. Let the relative
// horizontal angle theta satisfy x=D tan(theta), and h=y/length(d).
// The solid angle differential is d theta d h. h limits depend on
// theta, so the small conditional span remains in the final weight.
struct Arc {
    float low,range;
    Arc(float a=0,float b=0,float d=1){
        low=atan2f(a,d);range=atan2f(b,d)-low;
    }
    float at(float u)const{return tanf(low+u*range);}
};
struct Peak {
    float mid,s;
    Arc arc;
    Peak(float m,float width):mid(m),s(width),arc(-m,1.f-m,width){}
    float at(float u)const{return mid+s*arc.at(u);}
    float density(float u)const{
        float t=(u-mid)/s;
        return 1.f/(s*arc.range*(1.f+t*t));
    }
};
// Two open intervals per axis, projected from the window glass to
// the plane of the sky sample. Keep support elsewhere (sash joints,
// steep angles at the reveal). The actual scene still tests each ray.
struct Bands {
    float a,b,c,d;
    static constexpr float w=.071f;
    static Bands full(){return {0,.5f,.5f,1};}
    float integral()const{return w+(1.f-w)*(b-a+d-c);}
    float weight(float t)const{return (t>=a&&t<b)||(t>=c&&t<d)?1.f:w;}
    float sample(float u)const{
        float k=u*integral();
        if(k<w*a)return k/w;
        k-=w*a;
        if(k<b-a)return a+k;
        k-=b-a;
        if(k<w*(c-b))return b+k/w;
        k-=w*(c-b);
        if(k<d-c)return c+k;
        return d+(k-(d-c))/w;
    }
    template<class F>Bands map(F cdf)const{return {cdf(a),cdf(b),cdf(c),cdf(d)};}
};
Bands project(float p,float s,float width,float f,float a,float b,float c,float d){
    if(f<.24f)return Bands::full();
    float base=p+f*s;
    auto project=[&](float q){return clamp((q-base)/(width*f),0.f,1.f);};
    return {project(a),project(b),project(c),project(d)};
}
V incoming(bool back,V d,float u,float v){
    if(sky.enabled)return sky.light(d);
    // Control for the analytical cloud of checkpoint 26.
    float dx=(u-.113f)*5.6f,dy=(v-.66f)*4.21f;
    float cloud=expf(-dx*dx-dy*dy);
    return back?V{4.62f,5.03f,6.17f}:V{2.66f,3.1f,3.92f}*(.72f+.55f*v)+V{29.4f,28.3f,26.9f}*cloud;
}
V windowLight(V p,V n,int S,int id,Method selected=Method::Production,float *coverage=nullptr){
    V sum{};
    for(int k=0;k<2;k++){
        bool back=k==1;
        V span=back?V{.668f,.797f,0}:V{1.32f,.99f,0};
        V start=back?V{.512f,.827f,2.31f}:V{-.81f,1.15f,-2.082f};
        if(back?p.z>=start.z:p.z<=start.z)continue;
        int count=back&&p.z<-.6f?max(4,S/6):S;
        const float u0=scramble(2*id+k),v0=scramble(5*id+7*k+1);
        const V s=start-p;
        const float D=fabsf(s.z),area=span.x*span.y;
        // Angular sampling near a pane limits high weights on the
        // reveal. A frame in area space wins on the desk and floor.
        Method method=selected==Method::Production?
            (D<span.x*.4f?Method::Cosine:fabsf(n.x)>.92f?Method::Portal:Method::Frame):selected;
        const bool angles=method==Method::Angle||method==Method::Split;
        const Arc arc(s.x,s.x+span.x,D);
        // The cloud is concentrated near the top left of the main
        // window. Mix conditional angular samples with a second proposal
        // proportional to a pair of truncated Cauchy densities in UV.
        const Peak horizontal(.113f,.119f),vertical(.66f,.153f);
        bool guide=method>=Method::Frame;
        if(guide){
            const float f=((back?2.198f:-1.978f)-p.z)/s.z;
            const Bands U=back?project(p.x,s.x,span.x,f,.585f,.833f,.859f,1.107f)
                              :project(p.x,s.x,span.x,f,-.736f,-.193f,-.107f,.436f);
            const Bands Vt=back?project(p.y,s.y,span.y,f,.906f,1.213f,1.238f,1.545f)
                               :project(p.y,s.y,span.y,f,1.229f,1.632f,1.658f,2.061f);
            if(method==Method::Portal||method==Method::Cosine){
                // Sample theta through the projected vertical stiles, then
                // sample h=sin(elevation) through the two horizontal rails.
                // The second CDF is conditional on theta. A linear proposal
                // fits the cosine at the endpoints with a nonzero floor.
                auto th=U.map([&](float u){
                    return clamp((atan2f(s.x+u*span.x,D)-arc.low)/arc.range,0.f,1.f);
                });
                for(int j=0;j<count;j++){
                    float a=th.sample((j+u0)/count);
                    float x=D*arc.at(a);
                    float rr=x*x+D*D;
                    float y0=s.y,y1=s.y+span.y;
                    float l0=1.f/sqrtf(rr+y0*y0),l1=1.f/sqrtf(rr+y1*y1);
                    float h0=y0*l0,h1=y1*l1,dh=h1-h0;
                    if(dh<=0)continue;
                    float nxz=n.x*x+n.z*s.z;
                    if(nxz+max(y0*n.y,y1*n.y)<=0)continue;
                    float t=1.f;
                    if(method==Method::Cosine){
                        float q0=max(0.f,(nxz+n.y*y0)*l0);
                        float q1=max(0.f,(nxz+n.y*y1)*l1);
                        t=clamp(2.f*q0/max(1.e-15f,q0+q1),.12f,1.88f);
                    }
                    auto ht=Vt.map([&](float v){
                        float y=y0+v*span.y;
                        float z=clamp((y/sqrtf(rr+y*y)-h0)/dh,0.f,1.f);
                        return z*(t+(1.f-t)*z);
                    });
                    const float cdf=ht.sample(frac(j*.618033989f+v0));
                    float hPDF=sqrtf(max(.00001f,t*t+4.f*(1.f-t)*cdf));
                    float h=h0+dh*(2.f*cdf/(t+hPDF));
                    float g=sqrtf(max(1.e-11f,1.f-h*h)/rr);
                    float c=nxz*g+n.y*h;
                    if(c<=0)continue;
                    V d={x,h/g,s.z};
                    if(ray<true>(p,d,1.f).i>=0)continue;
                    float weight=arc.range*dh*th.integral()*ht.integral()/
                        (pi*count*th.weight(a)*ht.weight(cdf)*hPDF);
                    float u=(d.x-s.x)/span.x,v=(d.y-s.y)/span.y;
                    sum=sum+incoming(back,d,u,v)*(c*weight);
                }
                continue;
            }
            const auto dist=[](const Peak &peak,float t){
                return (atan2f(t-peak.mid,peak.s)-peak.arc.low)/peak.arc.range;
            };
            const auto hotX=U.map([&](float t){return dist(horizontal,t);});
            const auto hotY=Vt.map([&](float t){return dist(vertical,t);});
            float power=.42f;
            if(method==Method::Adaptive&&!back){
                // Estimate how strongly the surface faces the bright
                // cloud relative to the rest of the aperture. No BVH
                // calls are needed to determine the mixture.
                auto projected=[&](float u,float v){
                    V d=s+V{u*span.x,v*span.y,0};
                    float r2=dot(d,d);
                    return max(0.f,dot(n,d))/max(.00001f,r2*r2);
                };
                float base=0;
                for(float u:{.137f,.5f,.863f})for(float v:{.231f,.769f})base+=projected(u,v)/6.f;
                float ratio=projected(.113f,.66f)/max(.000001f,base);
                power=.42f*clamp((ratio-.18f)*1.446f,0.f,1.f);
            }
            const int C=(method!=Method::Frame&&!back)?int(count*power+.5f):0;
            const int M=count-C;
            const float skyWeight=M/(U.integral()*Vt.integral());
            const float cloudWeight=C/(hotX.integral()*hotY.integral());
            for(int j=0;j<count;j++){
                const bool hot=j>=M;
                float u=hot?horizontal.at(hotX.sample((j-M+u0)/C)):U.sample((j+u0)/M);
                float h=frac(j*.618033989f+v0);
                float v=hot?vertical.at(hotY.sample(h)):Vt.sample(h);
                V d=start+span*V{u,v,0}-p;
                float c=dot(n,d);
                if(c<=0||ray<true>(p,d,1.f).i>=0)continue;
                float inv=1.f/max(.000000001f,dot(d,d));
                float intensity=horizontal.density(u)*vertical.density(v);
                float pdf=(skyWeight+cloudWeight*intensity)*U.weight(u)*Vt.weight(v);
                float w=c*D*inv*inv*area/(pi*pdf);
                V L=incoming(back,d,u,v);
                sum=sum+L*w;
            }
            continue;
        }
        const int B=(method==Method::Split&&!back)?int(.34375f*count+.5f):0;
        const int A=count-B;
        for(int j=0;j<count;j++){
            bool bright=j>=A;
            float u=bright?(j-A+u0)/B:(j+u0)/A;
            float v=frac(j*.618033989f+v0);
            V d;
            float weight;
            if(angles){
                float x;
                if(bright){
                    u=horizontal.at(u);v=vertical.at(v);x=s.x+u*span.x;
                }else{
                    x=D*arc.at(u);u=(x-s.x)/span.x;
                }
                float rr=x*x+D*D;
                const float y0=s.y,y1=s.y+span.y;
                float h0=y0/sqrtf(rr+y0*y0),h1=y1/sqrtf(rr+y1*y1);
                float y;
                if(bright)y=s.y+v*span.y;
                else{
                    float h=h0+(h1-h0)*v;
                    y=h*sqrtf(rr/max(1.e-12f,1.f-h*h));
                    v=(y-s.y)/span.y;
                }
                d={x,y,s.z};
                float c=dot(n,d);
                if(c<=0)continue;
                float d2=dot(d,d),inv=1.f/sqrtf(d2);
                float dOmega=arc.range*(h1-h0);
                float jac=area*D*inv*inv*inv;
                float density=B>0?horizontal.density(u)*vertical.density(v):0.f;
                weight=c*inv*dOmega/(pi*(A+B*density*dOmega/max(jac,1.e-11f)));
            }else{
                d=start+span*V{u,v,0}-p;
                float c=dot(n,d);
                if(c<=0)continue;
                float inv=1.f/max(.000000001f,dot(d,d));
                float q=c*D*inv*inv;
                weight=area/(count*pi)*(method==Method::Old?min(24.f,q):q);
            }
            if(ray<true>(p,d,1.f).i>=0)continue;
            V L=incoming(back,d,u,v);
            sum=sum+L*weight;
        }
    }
    if(sky.enabled)return sum+sky.beam(p,n,S,id,coverage);
    // Bright cloud bank well beyond the window. Unlike the local sky
    // gradient it has a fixed direction in the world. Trace a broad lobe
    // through the transom so the penumbra widens with caster distance.
    if(p.z> -1.94f && dot(n,{-.62f,1.054f,-1.f})>-.26f){
        int K=max(8,S/3);
        float phase=scramble(id+43),e=scramble(id+58);
        float beam=0;
        for(int i=0;i<K;i++){
            float a=2*pi*frac(phase+.618034f*i);
            float r=.168f*sqrtf((i+e)/K);
            V v={-.62f+cosf(a)*r,1.054f+sinf(a)*r,-1.f};
            float t=2.07f+p.z;
            V q=p+v*t;
            if(q.x<-.81f||q.x>.51f||q.y<1.15f||q.y>2.14f)continue;
            float cosTheta=dot(n,unit(v));
            if(cosTheta>0 && ray<true>(p,v,t).i<0)beam+=cosTheta;
        }
        sum=sum+V{.357f,.321f,.282f}*(beam/K);
    }
    return sum;
}
#include "tubular.h"
struct Surface {V p,n;};
// Vertex radiance is used at indirect hits. The receiver is offset by
// 12 microns on the stationery, below the thickness of the thinnest leaf.
Surface vertex(int i){
    V n=unit(N[i]);
    return {P[i]+n*(tag[i]==Room?.00019f:.000012f),n};
}
#include "balance.h"
V transport(Surface s,const vector<V>& incident,int K,int id,float mode=0){
    V p=s.p,n=s.n;
    V b=unit(cross(n,fabsf(n.y)<.93f?V{0,1,0}:V{1,0,0})),t=cross(n,b);
    V sum{};
    float phase=scramble(id+31),jitter=scramble(id+71);
    Mouth port(p,n,K,mode);
    int m=port.count,h=K-m;
    float du=m?scramble(id+37):0,dv=m?scramble(id+122):0;
    for(int j=0;j<K;j++){
        V d;
        if(j<h){
            float a=2*pi*frac(.618033989f*j+phase),r=(j+jitter)/h;
            d=(b*cosf(a)+t*sinf(a))*sqrtf(r)+n*sqrtf(1-r);
        }else{
            d=port.aim((j-h+du)/m,frac(.618033989f*(j-h)+dv));
            if(dot(n,d)<=0.f)continue;
        }
        auto hit=ray<false>(p,d,8.f);
        if(hit.i==-1)continue;
        auto &tri=tris[hit.i];
        const auto sample=[&](int i){
            return rho[i]*incident[i];
        };
        V L=sample(tri.a)*(1-hit.u-hit.v)+sample(tri.b)*hit.u+sample(tri.c)*hit.v;
        // A paper underside transmits only a fraction of the incoming light.
        V face=cross(tri.e,tri.f);
        if(dot(face,d)>0.f)L=L*(tag[tri.a]==Leaf?.15f:.04f);
        float weight=1;
        if(m){
            float c=max(1.e-12f,dot(n,d));
            weight=K*c/(h*c+m*port.density(d));
        }
        sum=sum+lo(V{3.5f,3.5f,3.5f},L)*weight;
    }
    return sum*(1.f/K);
}
// Filter over connected vertices only; do not leak through leaves.
void smooth(vector<V>& f,int times){
    seams.average(f);
    vector<V> sums(P.size());vector<float> weights(P.size());
    for(int k=0;k<times;k++){
        fill(sums.begin(),sums.end(),V{});fill(weights.begin(),weights.end(),0);
        auto link=[&](int a,int b){
            V d=P[a]-P[b];
            float a2=tag[a]==Room?.0025f:isPaper(tag[a])?.000186f:tag[a]==Pen?1.6e-6f:(tag[a]==Studio||tag[a]==Lamp)?.000017f:8.e-6f;
            float w=max(0.f,dot(N[a],N[b])-.66f)*(a2/(a2+dot(d,d)));
            sums[a]=sums[a]+f[b]*w;weights[a]+=w;
        };
        for(auto &t:tris){link(t.a,t.b);link(t.b,t.a);link(t.a,t.c);link(t.c,t.a);link(t.b,t.c);link(t.c,t.b);}
        seams.pool(sums,weights);
        for(size_t i=0;i<P.size();i++)f[i]=(f[i]*.72f+sums[i])*(1/(.72f+weights[i]));
    }
}
void save(const char *path,const vector<V>& data,const vector<float> *glow=nullptr,bool isVertex=false){
    FILE *dst=fopen(path,"wb");if(!dst)exit(4);
    int index=0,clipped=0,after=0,wide=0,other=0;
    double old=0,hdr=0,peak=0;
    for(V L:data){
        for(int c=0;c<3;c++){
            double l=max(0.f,L[c]);
            int normal=min(255,int(.5+127.5*sqrt(l))),code=normal;
            if(isVertex&&tag[index]==Lamp){
                code=min(255,int(.5+255.*sqrt(log2(1.+2*l)/7.)));
                double x=code/255.,e=normal/127.5;
                double diff=e*e-l,error=(exp2(x*x*7)-1)*.5-l;
                old+=diff*diff;hdr+=error*error;peak=max(peak,l);
                wide++;clipped+=l>4;after+=l>63.5;
            }else other+=l>4;
            fputc(code,dst);
        }
        if(glow)fputc(clamp(int((*glow)[index++]*255.f+.5f),0,255),dst);
    }
    if(wide)fprintf(stderr,"fixture transfer %d channels peak %.3f clipped %d -> %d RMSE %.6f -> %.6f (other clipped %d)\n",
        wide,peak,clipped,after,sqrt(old/wide),sqrt(hdr/wide),other);
    fclose(dst);
}
#include "polymer.h"
#include "filter.h"
#include "revisit.h"
// Independent fields in receiver space. Sample the leaf itself, not
// whatever happens to be visible above it. Otherwise pencil parallax would
// reveal a hole when looking underneath the tip. x,z in metres; +z is down.
V rotateXZ(float x,float z,float yaw){
    return {cosf(yaw)*x+sinf(yaw)*z,0,-sinf(yaw)*x+cosf(yaw)*z};
}
// All receiver paths originate from the corresponding physical point.
// Keep this lookup shared with the independent sample-count trials.
bool receiver(int level,int W,int H,int i,Surface &s,float &depth,bool &keyRim){
    float u=((i%W+.5f)/W-.5f),v=((i/W+.5f)/H-.5f);
    if(level==6){
        int x=i%W,y=i/W,key=0;
        for(const auto &p:patches){
            ++key;
            if(x<p.x||y<p.y||x>=p.x+p.w||y>=p.y+p.h)continue;
            float a=(x-p.x+.5f)/p.w-.5f,b=(y-p.y+.5f)/p.h-.5f;
            s={p.at+p.u*a+p.v*b+p.n*.000018f,p.n};
            depth=float(key);
            break;
        }
        if(depth<0)return false;
    }else if(level==7||level==8){
        // Keep the receivers independent at the transition to the rug.
        // The floor sees the knotted fringe even if we look beneath it.
        const bool floor=level==7;
        const V origin=floor?V{3.864f*u,.013f,.11f+4.14f*v}:V{.04f+2.524f*u,.021f,.22f+2.184f*v};
        if(floor&&fabsf(origin.x-.04f)<1.193f&&fabsf(origin.z-.22f)<1.022f)return false;
        Hit h=floor?ray<false,3>(origin,{0,-1,0},.022f):ray<false,4>(origin,{0,-1,0},.022f);
        if(h.i<0)return false;
        const auto &t=tris[h.i];
        V n=unit(N[t.a]*(1-h.u-h.v)+N[t.b]*h.u+N[t.c]*h.v);
        if(n.y<.54f)return false;
        s={t.p+t.e*h.u+t.f*h.v+n*.000023f,n};
    }else if(level==0){
        s={{-.069f+.46f*u,.770018f,-1.15f+.37f*v},{0,1,0}};
    }else if(level==3){
        s={{-.29f+1.46f*u,.770018f,-1.34f+.80f*v},{0,1,0}};
    }else if(level==4){
        V q=rotateXZ(.166f*u,.218f*v,.158f);
        s={{-.831f+q.x,.799218f,-1.136f+q.z},{0,1,0}};
    }else if(level==5){
        const int x=i%W,y=i/W;
        const Chart *chart=nullptr;
        for(auto &m:charts)if(x>=m.x&&x<m.x+m.w&&y>=m.y&&y<m.y+m.h){chart=&m;break;}
        if(!chart)return false;
        keyRim=chart->kind==17;
        float a=(x-chart->x+.5f)/chart->w-.5f,b=(y-chart->y+.5f)/chart->h-.5f;
        if(chart->transpose)swap(a,b);
        V q=rotateXZ(a*chart->width,b*chart->depth+chart->z,chart->yaw);
        V origin=chart->at+q;
        auto hit=ray<false,2>(origin,{0,-1,0},.025f,chart->kind);
        if(hit.i<0)return false;
        const auto &t=tris[hit.i];
        V n=unit(N[t.a]*(1-hit.u-hit.v)+N[t.b]*hit.u+N[t.c]*hit.v);
        if(n.y<.946f||cross(t.e,t.f).y<=0)return false;
        s={t.p+t.e*hit.u+t.f*hit.v+n*.000013f,n};
        if(s.p.y<chart->minY)return false;
    }else{
        V q=level==1?V{.30f*u,0,.225f*v}:
            V{.078f,0,.001f}+rotateXZ(.050f*u,.2f*v,atan2f(-64,164));
        V origin=V{-.069f,.85f,-1.15f}+rotateXZ(q.x,q.z,-.135f);
        Hit h=ray<false,true>(origin,{0,-1,0},.1f);
        if(h.i<0)return false;
        Tri &t=tris[h.i];
        V n=unit(N[t.a]*(1-h.u-h.v)+N[t.b]*h.u+N[t.c]*h.v);
        s={t.p+t.e*h.u+t.f*h.v+n*.000012f,n};
    }
    if(level!=6)depth=s.p.y+.021f;
    return true;
}
struct Pair {V rgb;float auxiliary,variance;};
Pair integrate(Surface s,const vector<V>& field,int i,int level,int k,bool keyRim,float mode=0){
    int half=max(4,(k+1)/2);
    // These narrow strips see rare high-energy secondary hits. Keep
    // direct-light sampling unchanged and stratify additional paths.
    const int indirect=keyRim?max(112,half):half;
    auto estimate=[&](int id,float &light){
        float sun=0,bulb=0;
        V total=windowLight(s.p,s.n,half,id+3371,Method::Production,&sun)+
            fixture(s.p,s.n,half,id+573,&bulb)+transport(s,field,indirect,id+236,mode);
        // The book and keyboard lie under the fixture. Elsewhere
        // alpha resolves solar incidence under fine occluders.
        light=(level==4||level==5)?bulb:sun;
        return total;
    };
    float u2=0,v2=0;
    V a=estimate(i,u2),b=estimate(i+87251,v2);
    return {(a+b)*.5f,(u2+v2)*.5f,.25f*signalPower(a-b)};
}
int budget(int level,int W,int i,int S){
    float u=(i%W+.5f)/W-.5f;
    return (level==2&&fabsf(u)<.255f)?S*2:S;
}
void atlas(int level,int W,int H,int S,const vector<V>& field,const char *path,int mode=-1,bool rescan=true){
    if(mode<0)mode=level==5?30:(level==7||level==8)?0:10;
    vector<V> data(W*H);
    vector<float> depth(W*H,-1.f),gloss(W*H,0.f),variance(W*H);
    parallel(W*H,[&](int i){
        Surface s;bool keyRim=false;
        if(!receiver(level,W,H,i,s,depth[i],keyRim))return;
        auto q=integrate(s,field,i,level,budget(level,W,i,S),keyRim,mode);
        data[i]=q.rgb;gloss[i]=q.auxiliary;variance[i]=q.variance;
    });
    if(rescan){
        int newBudget=max(1536,S*3);
        int changed=revisit(W,H,level,S,depth,variance,data,gloss,{1,.009f},[&](int i){
            Surface s;bool keyRim=false;float local=-1;
            if(!receiver(level,W,H,i,s,local,keyRim))abort();
            return integrate(s,field,i+1148077,level,newBudget,keyRim);
        });
        fprintf(stderr,"receiver %d: %d / %d points revisited at %d\n",level,changed,W*H,newBudget);
    }else filterReceiver(W,H,level,S,depth,variance,data,gloss);
    vector<V> tmp(W*H);
    // Padding for bilinear and mip filtering across curved leaf silhouettes.
    if(level==1||level==2||level==5||level==7||level==8)for(int k=0;k<12;k++){
        tmp=data;
        auto oldCoverage=gloss;
        for(int i=W+1;i<(H-1)*W-1;i++)if(data[i].y==0)
            for(int j:{i-1,i+1,i-W,i+W})if(data[j].y>0){tmp[i]=data[j];gloss[i]=oldCoverage[j];break;}
        data.swap(tmp);
    }
    // Restrict the alpha range to keep RGB precision through browser
    // image decoders which internally premultiply transparency.
    for(auto &x:gloss)x=.5f+.5f*x;
    save(path,data,&gloss);
}

#ifndef VIEWRAWE_MEASURE
int main(int argc,char**argv){
    if(argc<4){fprintf(stderr,"light scene.dat vertex.bin samples [desk.rgba book.rgba point.rgba wide.rgba cover.rgba deck.rgba cabinet.rgba boards.rgba rug.rgba]\n");return 1;}
    auto start=chrono::steady_clock::now();
    auto report=[&](const char* s){fprintf(stderr,"%s %.2f s\n",s,chrono::duration<double>(chrono::steady_clock::now()-start).count());};
    sky.load();
    readScene(argv[1]);report("BVH");
    int S=max(4,atoi(argv[3])),M=int(P.size());
    fprintf(stderr,"%zu tris, %d vertices, base samples %d\n",tris.size(),M,S);
    vector<float> glow(M),solar(M);
    vector<V> direct(M),first(M),second(M),field(M);
    parallel(M,[&](int i){
        auto s=vertex(i);
        if(tag[i]==Skip||tag[i]==Bulb) {direct[i]={.22f,.21f,.20f};return;}
        int count=(tag[i]==Room||tag[i]==Studio||tag[i]==Desk||tag[i]>=Deck)?S:S*2;
        // Smooth sheets viewed against the light reveal sampling error
        // before textured surfaces do. Spend extra rays only on those.
        if(isPaper(tag[i]))count=max(144,count);
        if(tag[i]==Lamp)count=max(88,count);
        if(tag[i]==Vinyl)count=max(98,count);
        if(tag[i]==Wax)count=max(72,count);
        direct[i]=windowLight(s.p,s.n,count,i,Method::Production,&solar[i])+fixture(s.p,s.n,count,i+53,&glow[i]);
    });
    smooth(direct,2);report("windows");
    // Low-frequency screen radiance participates in both indirect passes.
    // High frequency marks and reflection remain view-dependent.
    auto screen=[](int i){
        if(tag[i]!=Screen||N[i].z<.8f)return V{};
        float h=clamp((P[i].y-.79f)/.183f,0.f,1.f);
        return h<.41f?V{.08f,.094f,.126f}:h<.78f?V{.76f,.57f,.39f}:V{.22f,.33f,.49f};
    };
    for(int i=0;i<M;i++)field[i]=direct[i]+screen(i);
    parallel(M,[&](int i){first[i]=transport(vertex(i),field,isPaper(tag[i])?max(144,S):S,i,(tag[i]==Ground||tag[i]==Rug)?0:10);});
    smooth(first,2);report("one bounce");
    parallel(M,[&](int i){second[i]=transport(vertex(i),first,max(isPaper(tag[i])?72:4,S/2),i+981);});
    smooth(second,2);report("two bounces");
    for(int i=0;i<M;i++){
        // A small tail estimates higher orders of the diffuse transport.
        field[i]=direct[i]+first[i]+second[i]*1.24f;
    }
    vector<V> visibility(M);
    for(int i=0;i<M;i++)visibility[i]={glow[i],solar[i],0};
    smooth(visibility,2);
    for(int i=0;i<M;i++){
        glow[i]=visibility[i].x;solar[i]=visibility[i].y;
    }
    exchangeFlux(field,Vinyl,"Polymer",.324f,5.2f,{.798f,.741f,.687f});
    exchangeFlux(field,Brew,"Coffee",1.18f,10.4f,{.982f,.92f,.85f});
    exchangeFlux(field,Wax,"Wax",.158f,1.38f,{.774f,.426f,.341f});
    saveSky(argv[2],solar);
    save(argv[2],field,&glow,true);report("vertices");
    for(int i=0;i<M;i++)field[i]=field[i]+screen(i);
    if(argc==6&&string(argv[5])=="boards"){
        atlas(7,1728,1856,S,field,argv[4]);report("floor");return 0;
    }
    if(argc==6&&string(argv[5])=="rug"){
        atlas(8,1360,1176,S,field,argv[4]);report("rug");return 0;
    }
    if(argc>=12){atlas(7,1728,1856,S,field,argv[11]);report("floor");}
    if(argc>=13){atlas(8,1360,1176,S,field,argv[12]);report("rug");}
    if(argc==7&&string(argv[6])=="case"){
        atlas(6,patchW,patchH,S,field,argv[4]);report("drawers");
        atlas(3,1536,840,S,field,argv[5]);report("full top");return 0;
    }
    if(argc==6&&string(argv[5])=="cover"){
        atlas(4,512,672,S,field,argv[4]);report("cover");return 0;
    }
    if(argc==6&&string(argv[5])=="deck"){
        atlas(5,deckW,deckH,S,field,argv[4]);report("keyboard");return 0;
    }
    if(argc>=5){atlas(0,576,464,S,field,argv[4]);report("desk");}
    if(argc>=6){atlas(1,640,480,S,field,argv[5]);report("paper");}
    if(argc>=7){atlas(2,320,1280,S,field,argv[6]);report("contact");}
    if(argc>=8){atlas(3,1536,840,S,field,argv[7]);report("full top");}
    if(argc>=9){atlas(4,512,672,S,field,argv[8]);report("cover");}
    if(argc>=11){atlas(6,patchW,patchH,S,field,argv[10]);report("cabinet");}
    if(argc>=10){atlas(5,deckW,deckH,S,field,argv[9]);report("keyboard");}
}
#endif
