// Sample the squared distance to two stacks of vertical segments.
// A pair of lower parabola envelopes queries a 0.5 mm cross-section
// lattice at coarser 4 mm locations, never creating a dense fine volume.
// See Felzenszwalb & Huttenlocher, Distance Transforms of Sampled Functions.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <thread>
#include <vector>
using namespace std;
constexpr int W=3072,H=1792,step=8,w=W/step,h=H/step;
struct Stack {float a,b,c,d;};
struct Hull {
    float start[W],height[W],pos[W];
    int count;
    void reset(){count=0;}
    void put(float x,float d2){
        // Intersection with the last surviving parabola. Pop arcs
        // whose surviving interval ends before it starts.
        float s=-1.e7f;
        while(count){
            int i=count-1;
            float dx=x-pos[i];
            s=(d2-height[i])/(2*dx)+(pos[i]+x)*.5f;
            if(s>start[i])break;
            count--;
        }
        pos[count]=x;
        height[count]=d2;
        start[count]=count?s:-1.e7f;count++;
    }
    template<typename F> void samples(int n,F use){
        int i=0;
        for(int k=0;k<n;k++){
            float x=(k+.5f)*4.f;
            while(i+1<count&&start[i+1]<=x)i++;
            float d=x-pos[i];
            use(k,height[i]+d*d);
        }
    }
};
int main(int argc,char **argv){
    if(argc!=3)return 1;
    vector<Stack> input(W*H);
    vector<uint8_t> rgba(W*(H+h*4)*4);
    auto in=fopen(argv[1],"rb");if(!in)return 2;
    if(fread(rgba.data(),4,W*H,in)!=W*H)return 3;
    fclose(in);
    auto sq=[](float x){return x*x;};
    for(size_t i=0;i<input.size();i++){
        auto a=&rgba[4*i];
        input[i]={438*sq(a[0]/255.f),438*sq(a[1]/255.f),
                  438*sq(a[2]/255.f),438*sq((a[3]-128)/127.f)};
    }
    auto layers=[&](int worker){
        Hull hull;
        vector<float> tmp(w*H);
        for(int n=worker;n<97;n+=4){
            float y=14+4*n;
            for(int j=0;j<H;j++){
                hull.reset();
                for(int i=0;i<W;i++){
                    auto e=input[W*j+i];
                    float d=e.b>0?max({0.f,e.a-y,y-e.b}):512.f;
                    if(e.d>0)d=min(d,max({0.f,e.c-y,y-e.d}));
                    if(d>=450&&hull.count>0)continue;
                    hull.put(.25f+.5f*i,d*d);
                }
                hull.samples(w,[&](int k,float f){tmp[w*j+k]=f;});
            }
            for(int k=0;k<w;k++){
                hull.reset();
                for(int j=0;j<H;j++)hull.put(.25f+.5f*j,tmp[w*j+k]);
                hull.samples(h,[&](int l,float f){
                    auto write=[&](int tile,int ch){
                        int i=k+w*(tile%8),j=H+l+h*(tile/8);
                        float t=min(1.f,sqrtf(sqrtf(f)/384.f));
                        rgba[4*(W*j+i)+ch]=ch==3?128+roundf(t*127):roundf(t*255);
                    };
                    if(n<96)write(n/3,n%3);
                    if(n%3==0&&n)write(n/3-1,3);
                });
            }
        }
    };
    array<thread,4> threads;
    for(int i=0;i<4;i++)threads[i]=thread(layers,i);
    for(auto& t:threads)t.join();
    auto file=fopen(argv[2],"wb");if(!file)return 4;
    fwrite(rgba.data(),1,rgba.size(),file);fclose(file);
}
