// Orthographic vertical sections of the real scene in the desk band.
// Compress opaque runs to two intervals by preserving the largest air gap.
// Build after the geometry exporter. No rendered views as input.
#define VIEWRAWE_MEASURE
#include "light.cpp"
#include <array>
struct Boundary{float y;int next;bool exit;};
struct Segment{float low,high;};
int main(int argc,char**argv){
    if(argc<3)return 1;
    readScene(argv[1]);
    // 1536 x 896 mm. The table is 1460 x 800 mm.
    const int d=argc>3?atoi(argv[3]):2,W=1536*d,H=896*d;
    if(d<1||d>3)return 1;
    const float scale=1e3f*d,top=.438f;
    auto map=[&](V v){return V{(v.x+1.058f)*scale-.5f,v.y-.770f,(v.z+1.788f)*scale-.5f};};
    vector<int> head(W*H,-1);
    vector<Boundary> data;
    long long faces=0;
    for(const auto &t:tris){
        if(tag[t.a]==Desk)continue;
        V p=map(t.p),q=map(P[t.b]),r=map(P[t.c]);
        V a=lo(lo(p,q),r),b=hi(hi(p,q),r);
        if(a.y>top||b.y<-.00001f||a.x>W-1||b.x<0||a.z>H-1||b.z<0)continue;
        int x0=int(ceilf(max(a.x,0.f))),x1=int(min(b.x,float(W-1)));
        int z0=int(ceilf(max(a.z,0.f))),z1=int(min(b.z,float(H-1)));
        V e=q-p,f=r-p;
        float det=e.x*f.z-e.z*f.x;
        if(abs(det)<1.e-9f)continue;
        faces++;
        for(int z=z0;z<=z1;z++)for(int x=x0;x<=x1;x++){
            V t={x-p.x,0,z-p.z};
            float u=(t.x*f.z-t.z*f.x)/det,v=(e.x*t.z-e.z*t.x)/det;
            if(u<0||v<0||u+v>1)continue;
            const int cell=x+W*z;
            const float y=p.y+e.y*u+f.y*v;
            if(y>top||y<-.00001f)continue;
            data.push_back({max(0.f,y),head[cell],det<0});head[cell]=int(data.size())-1;
        }
    }
    printf("%d x %d %lld faces and %zu crossings\n",W,H,faces,data.size());
    vector<uint8_t> out(W*H*4);
    vector<int> count(W*H);
    parallel(W*H,[&](int i){
        out[4*i+3]=128;
        if(head[i]<0)return;
        vector<Boundary> events;
        for(int k=head[i];k>=0;k=data[k].next)events.push_back(data[k]);
        sort(events.begin(),events.end(),[](auto a,auto b){return a.y<b.y;});
        vector<Segment> runs;
        int n=0;float last=0,prev=-1;
        bool face=false;
        auto add=[&](float a,float b){
            if(b<=.00002f)return;
            if(!runs.empty()&&runs.back().high>=a-.00031f){
                runs.back().high=max(runs.back().high,b);return;
            }
            runs.push_back({max(.0f,a-.000072f),min(top,b+.000072f)});
        };
        for(auto e:events){
            if(e.exit==face&&e.y-prev<.000001f)continue;
            face=e.exit;prev=e.y;
            if(!e.exit){
                if(!n)last=e.y;
                n++;
            }else if(n){
                if(!--n)add(last,e.y);
            }else add(max(0.f,e.y-.0004f),e.y);
        }
        if(n)add(last,top);
        if(runs.empty())return;
        int pivot=-1;float gap=.00031f;
        for(int j=1;j<int(runs.size());j++){
            if(runs[j].low-runs[j-1].high>gap){gap=runs[j].low-runs[j-1].high;pivot=j;}
        }
        auto encode=[&](float v,int maxCode=255){return uint8_t(roundf(sqrtf(v/top)*maxCode));};
        out[4*i]=encode(runs[0].low);
        out[4*i+1]=encode(pivot<0?runs.back().high:runs[pivot-1].high);
        if(pivot>0){
            out[4*i+2]=encode(runs[pivot].low);
            out[4*i+3]=128+encode(runs.back().high,127);
        }
        count[i]=runs.size();
    });
    printf("Nonempty %zu, more than two %zu\n",
           size_t(count_if(count.begin(),count.end(),[](int n){return n>0;})),
           size_t(count_if(count.begin(),count.end(),[](int n){return n>2;})));
    FILE *dest=fopen(argv[2],"wb");if(!dest)return 3;
    fwrite(out.data(),1,out.size(),dest);fclose(dest);
}
