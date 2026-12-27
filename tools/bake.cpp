// Viewrawe | Static, diffuse transport solver. No third-party dependencies.
// Distances in metres. RGB radiance. Compile with -O3 -std=c++17 -pthread.
#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <thread>
#include <vector>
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
vector<V> P,N,rho;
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
template<bool any> Hit ray(V p,V d,float limit){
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
            auto &t=tris[i];V s=p-t.p,r=cross(d,t.f);
            float det=dot(t.e,r);
            if(fabsf(det)<1e-13f)continue;
            float u=dot(s,r)/det;
            if(u<0||u>1)continue;
            V q=cross(s,t.e);float v=dot(d,q)/det;
            if(v<0||u+v>1)continue;
            float dist=dot(t.f,q)/det;
            if(dist>0.00007f&&dist<limit){h={i,u,v};if(any)return h;limit=dist;}
        }
    }
    return h;
}
template<class F>void parallel(F fn){
    atomic<int> cursor=0;vector<thread> pool;
    for(unsigned j=0;j<min(8u,max(1u,thread::hardware_concurrency()));j++)
        pool.emplace_back([&]{
            for(;;){
                int a=cursor.fetch_add(128);
                if(a>=int(P.size()))break;
                for(int i=a;i<min(int(P.size()),a+128);i++)fn(i);
            }
        });
    for(auto &t:pool)t.join();
}
float frac(float x){return x-floorf(x);}
const V sun=unit({0.49f,.985f,-1.f}), sky={2.95f,3.56f,4.58f};
constexpr float pi=3.14159265f;
int main(int argc,char**argv){
    if(argc<3)return 1;
    auto start=chrono::steady_clock::now();
    auto report=[&](const char* s){fprintf(stderr,"%s %.2f s\n",s,chrono::duration<double>(chrono::steady_clock::now()-start).count());};
    FILE *f=fopen(argv[1],"rb");if(!f)return 2;
    auto read=[&](void* dest,size_t bytes){if(fread(dest,1,bytes,f)!=bytes)exit(3);};
    int groups;read(&groups,4);
    while(groups--){
        int n,t,skip,base=P.size();V color;
        read(&n,4);read(&t,4);read(&skip,4);read(&color,12);
        P.resize(base+n);N.resize(base+n);rho.resize(base+n,color);
        read(P.data()+base,n*12);read(N.data()+base,n*12);
        for(int i=0;i<t;i++){
            int a[3];read(a,12);if(skip)continue;
            int A=a[0]+base,B=a[1]+base,C=a[2]+base;
            V p=P[A],e=P[B]-p,q=P[C]-p;
            if(dot(cross(e,q),cross(e,q))>1e-23f)
                tris.push_back({A,B,C,p,e,q,p+(e+q)*(1.f/3)});
        }
    }
    fclose(f);build(0,tris.size());
    fprintf(stderr,"%zu tris, %zu samples\n",tris.size(),P.size());report("BVH");
    const int S=argc>3?max(4,atoi(argv[3])):48;
    vector<V> daylight(P.size()),outgoing(P.size()),indirect(P.size());
    parallel([&](int i){
        V n=unit(N[i]),p=P[i]+n*.00042f;float w=0;
        // Next-event estimation on the window aperture, including frame visibility.
        if(p.z> -2.03f)for(int j=0;j<S;j++){
            V q={-.81f+1.32f*(j+.5f)/S,1.15f+.99f*frac(j*.61803399f+.33f),-2.082f};
            V v=q-p;float r2=dot(v,v);V d=unit(v);
            float c=dot(n,d)*(-d.z);
            if(c>0&&ray<true>(p,v,1.f).i<0)w+=min(3.f,c/r2);
        }
        daylight[i]=sky*(w*1.3068f/(pi*S));
        // Cooler northern light entering the small rear casement.
        w=0;
        if(p.z<2.18f)for(int j=0;j<S;j++){
            V q={.512f+.668f*(j+.5f)/S,.827f+.797f*frac(j*.61803399f+.33f),2.31f};
            V v=q-p;float r2=dot(v,v);V d=unit(v);
            float c=dot(n,d)*d.z;
            if(c>0&&ray<true>(p,v,1.f).i<0)w+=min(3.f,c/r2);
        }
        daylight[i]=daylight[i]+V{5.4f,6.54f,8.5f}*(w*.5324f/(pi*S));
        float k=dot(n,sun);
        bool lit=k>0&&ray<true>(p,sun,6.f).i<0;
        V beam=V{3.25f,2.52f,1.61f}*(lit?k:0);
        V lamp=V{-.83f,1.04f,-1.4f}-p;
        V glow=V{.18f,.093f,.032f}*(max(0.f,dot(n,unit(lamp)))*max(0.f,-unit(lamp).y)/(.08f+dot(lamp,lamp)));
        outgoing[i]=rho[i]*(daylight[i]+beam+glow+V{.18f,.137f,.095f});
    });
    report("sun + area");
    // Cosine-weighted hemisphere integration of the visible first bounce.
    // Low-energy warm fill stands in for omitted higher orders.
    parallel([&](int i){
        V n=unit(N[i]),p=P[i]+n*.00045f;
        V b=unit(cross(n,fabsf(n.y)<.93f?V{0,1,0}:V{1,0,0})),t=cross(n,b);
        V sum{};
        int K=2*S;
        float phase=dot(p,{2.4f,3.9f,-1.5f});
        for(int j=0;j<K;j++){
            float a=2*pi*frac(.618033989f*j)+phase,r=(j+.5f)/K;
            V d=(b*cosf(a)+t*sinf(a))*sqrtf(r)+n*sqrtf(1-r);
            auto hit=ray<false>(p,d,8.f);
            if(hit.i==-1)continue;
            auto &s=tris[hit.i];
            V sample=outgoing[s.a]*(1-hit.u-hit.v)+outgoing[s.b]*hit.u+outgoing[s.c]*hit.v;
            V q=s.p+s.e*hit.u+s.f*hit.v-p;
            float dist2=dot(q,q);
            float ao=dist2/(dist2+.016f);
            sum=sum+lo(V{1.75f,1.65f,1.6f},sample)*(ao*.62f+.38f)+V{.123f,.12f,.13f}*ao;
        }
        indirect[i]=sum*(1.f/K);
    });report("indirect");
    // A short diffusion pass along triangle edges suppresses MC noise.
    vector<V> sums(P.size());vector<float> weights(P.size());
    for(int k=0;k<2;k++){
        fill(sums.begin(),sums.end(),V{});fill(weights.begin(),weights.end(),0);
        auto link=[&](int a,int b){
            V d=P[a]-P[b];float w=max(0.f,dot(N[a],N[b])-.65f)*(.004f/(.004f+dot(d,d)));
            sums[a]=sums[a]+indirect[b]*w;weights[a]+=w;
        };
        for(auto &t:tris){link(t.a,t.b);link(t.b,t.a);link(t.a,t.c);link(t.c,t.a);link(t.b,t.c);link(t.c,t.b);}
        for(size_t i=0;i<P.size();i++)indirect[i]=(indirect[i]*.75f+sums[i])*(1/(.75f+weights[i]));
    }
    FILE *dst=fopen(argv[2],"wb");if(!dst)return 4;
    for(size_t i=0;i<P.size();i++){
        V L=daylight[i]+indirect[i]+V{.024f,.018f,.014f};
        for(int c=0;c<3;c++)fputc(min(255,int(.5f+127.5f*sqrtf(max(0.f,L[c])))),dst);
    }
    fclose(dst);report("packed");
}
