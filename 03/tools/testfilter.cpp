// Slice tests for spatial denoising. Condition all low/high comparisons
// on the same indirect cache: this isolates receiver noise from vertex noise.
#define VIEWRAWE_MEASURE
#include "light.cpp"
#include <cstring>

struct Slice{
    const char* name;
    int W,H;
    V centre,dx,dz;
    bool paper;
};
Slice areas[]={
    {"sill",152,120,{-.668f,1.155018f,-1.815f},{.1786f,0,0},{0,0,.1157f},false},
    {"mug",184,148,{.15f,.770018f,-1.36f},{.1749f,0,0},{0,0,.141f},false},
    {"tip",136,128,{-.028f,.85f,-1.068f},{.02125f,0,0},{0,0,.020f},true},
    {"direct",144,120,{.028f,.85f,-1.172f},{.0675f,0,0},{0,0,.05625f},true}
};
struct Estimate {V reference,test,a,b,control,c,d;};

// Historical receiver filter, transcribed from checkpoint 28.
// Slice boundaries are outside the evaluation area.
void legacy(int W,int H,int level,const vector<float>& depth,vector<V>& data){
    vector<V> tmp(data.size());
    for(int k:{1,1,2}){
        for(int i=0;i<int(data.size());i++){
            V sum{};float total=0;
            neighbours(W,H,i,k,[&](int j,int a,int b){
                V d=data[j]-data[i];
                float z=(depth[j]-depth[i])/(.0007f*k);
                float range=(level==6?16.f:7.f)*dot(d,d)/(data[i].y+(level==6?.016f:.08f));
                float w=expf(-.31f*(a*a+b*b)-z*z-range);
                sum=sum+data[j]*w;total+=w;
            });
            tmp[i]=sum*(1.f/total);
        }
        data.swap(tmp);
    }
}
struct Result {
    double l1=0,l2=0,channel=0,peak=0;
    int n=0;
    void add(V rgb,V target){
        float d=signalPower(rgb-target);
        float q=127.5f*abs(sqrtf(rgb.y)-sqrtf(target.y));
        n++;l1+=sqrt(d);l2+=d;channel+=q*q;peak=max(peak,double(q));
    }
    void print(){
        printf(" %7.5f %7.5f %6.3f %5.1f",sqrt(l2/n),l1/n,sqrt(channel/n),peak);
    }
};

void compare(const Slice& area,const vector<Estimate>& input,const vector<float>& depth){
    int W=area.W,H=area.H;
    int level=strcmp(area.name,"sill")==0?6:1;
    for(int S:{24,128}){
        printf("\n%s %d   RGB RMSE    MAE sqrt(G) peak     same for edges\n",area.name,S);
        for(int method:{0,1,2}){
            vector<float> variance(W*H),attribute(W*H);
            vector<V> data(W*H);
            for(int i=0;i<W*H;i++){
                const Estimate& p=input[i];
                V a=S==24?p.a:p.c,b=S==24?p.b:p.d;
                variance[i]=.25f*signalPower(a-b);
                data[i]=method==2?(a+b)*.5f:S==24?p.test:p.control;
            }
            if(method==1)legacy(W,H,level,depth,data);
            if(method==2)filterReceiver(W,H,level,S,depth,variance,data,attribute);
            Result all,edge;
            for(int y=4;y<H-4;y++)for(int x=4;x<W-4;x++){
                int i=y*W+x;V ref=input[i].reference;
                all.add(data[i],ref);
                float t=0;
                for(int j:{i-1,i+1,i-W,i+W})t=max(t,signalPower(input[j].reference-ref));
                if(t>.00022f)edge.add(data[i],ref);
            }
            printf("%8s",method==0?"raw":method==1?"old":"guided");
            all.print();printf(" ");edge.print();printf("   n%d\n",edge.n);
        }
        fflush(stdout);
    }
}
int main(int argc,char **argv){
    if(argc<3)return 1;
    int S=argc>=4?atoi(argv[3]):1792;
    sky.load(thinCloud);
    readScene(argv[1]);
    vector<V> indirect(P.size());
    FILE *input=fopen(argv[2],"rb");
    if(!input)return 2;
    for (auto &i:indirect){
        auto read=[&](){float c=fgetc(input)/127.5f;return c*c;};
        i={read(),read(),read()};if(fgetc(input)==EOF)return 3;
    }
    if(fgetc(input)!=EOF)return 3;
    fclose(input);
    for(auto &area:areas){
        int W=area.W,H=area.H;
        vector<Estimate> samples(W*H);
        vector<float> depth(W*H);
        parallel(W*H,[&](int idx){
            V p=area.centre+area.dx*((idx%W+.5f)/W-.5f)+area.dz*((idx/W+.5f)/H-.5f);
            V n={0,1,0};
            if(area.paper){
                auto h=ray<false,1>(p,{0,-1,0},.1f);
                if(h.i<0)exit(5);
                auto &t=tris[h.i];n=unit(N[t.a]*(1-h.u-h.v)+N[t.b]*h.u+N[t.c]*h.v);
                p=t.p+t.e*h.u+t.f*h.v+n*.000012f;
            }
            depth[idx]=p.y;
            auto f=[&](int id,int count){
                return windowLight(p,n,count,id+3371)+fixture(p,n,count,id+573)+transport({p,n},indirect,count,id+236);
            };
            int i=idx+48200;
            samples[idx]={f(i+222257,S),f(i,24),f(i,12),f(i+87251,12),f(i,128),f(i,64),f(i+87251,64)};
        });
        compare(area,samples,depth);
    }
    return 0;
}
