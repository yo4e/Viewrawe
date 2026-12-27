// Hold primary geometry and vertex transport fixed. Compare independent
// samples of small physical areas to a longer, separately seeded solve.
#define VIEWRAWE_MEASURE
#include "light.cpp"
#include <cstring>
struct Area {const char *name;int level,W,H,x,y;};
#ifdef HOLDOUT
const int w=48,h=36;
const Area areas[]={
    {"anodized",5,1024,1536,27,106},
    {"keys",5,1024,1536,248,947},
    {"hinge",5,1024,1536,551,46},
    {"liner",5,1024,1536,224,1337},
    {"case",6,1280,2496,317,1181},
    {"wire",6,1280,2496,906,1563},
    {"cup",6,1280,2496,241,2429},
    {"paper",1,640,480,383,362},
    {"cover",4,512,672,141,345},
    {"plank",7,1728,1856,903,189},
    {"pile",8,1360,1176,654,339}
};
#else
const Area areas[]={
    {"anodized",5,1024,1536,934,31},
    {"keys",5,1024,1536,903,718},
    {"hinge",5,1024,1536,856,41},
    {"liner",5,1024,1536,720,1212},
    {"cork",3,1536,840,1271,324},
    {"shadow",2,320,1280,120,1083},
    {"cover",4,512,672,322,318},
    {"plank",7,1728,1856,421,372}
};
const int w=80,h=64;
#endif
const int counts[]={22,128,256,1536,3584};
struct Trial {float depth=-1;Pair take[5];};
int pixel(const Area& a,int j){return a.x+j%w+a.W*(a.y+j/w);}
const int additional=1148077;
vector<V> loadField(const char* scene,const char* vertices){
    sky.load();readScene(scene);
    vector<V> f(P.size());
    FILE *src=fopen(vertices,"rb");if(!src)exit(3);
    for(int i=0;i<int(P.size());i++){
        auto channel=[&](){
            float v=fgetc(src)/255.f;
            return tag[i]==Lamp?.5f*(exp2f(7*v*v)-1):4*v*v;
        };
        f[i]={channel(),channel(),channel()};if(fgetc(src)==EOF)exit(4);
        if(tag[i]==Screen&&N[i].z>=.8f){
            float t=(P[i].y-.79f)/.183f;
            f[i]=f[i]+(t<.41f?V{.08f,.094f,.126f}:t<.78f?V{.76f,.57f,.39f}:V{.22f,.33f,.49f});
        }
    }
    if(fgetc(src)!=EOF)exit(4);
    fclose(src);
    return f;
}
void collect(const char* scene,const char *vertices,const char *dst){
    auto f=loadField(scene,vertices);
    FILE *out=fopen(dst,"wb");if(!out)exit(5);
    for(const auto& a:areas){
        vector<Trial> raw(w*h);
        parallel(w*h,[&](int j){
            int i=pixel(a,j);
            Surface s;bool keyRim=false;
            if(!receiver(a.level,a.W,a.H,i,s,raw[j].depth,keyRim))return;
            for(int m=0;m<5;m++){
                int n=m<3?budget(a.level,a.W,i,counts[m]):counts[m];
                int id=m<3?i:m==3?i+additional:i+2398153;
                raw[j].take[m]=integrate(s,f,id,a.level,n,keyRim);
            }
            if(a.level==5&&i==47*a.W+990)for(int id:{i,i+87251}){
                V A=windowLight(s.p,s.n,11,id+3371),B=fixture(s.p,s.n,11,id+573),C=transport(s,f,11,id+236);
                fprintf(stderr,"hinge 990x47 window %.6f tube %.6f bounce %.6f\n",A.y,B.y,C.y);
            }
        });
        if(fwrite(raw.data(),sizeof(Trial),w*h,out)!=w*h)exit(5);
        fflush(out);fprintf(stderr,"sampled %s\n",a.name);
    }
    fclose(out);
}
#include "revisit.h"
struct Score{
    int n=0,bright=0;
    double squares=0,code=0,largest=0,bias=0;
    void add(V e,V target){
        n++;squares+=signalPower(e-target);bias+=e.y-target.y;
        double d=127.5*(sqrt(e.y)-sqrt(target.y));
        code+=d*d;largest=max(largest,abs(d));
        bright+=abs(d)>=6;
    }
    void print() const{
        if(!n){printf(" na");return;}
        printf(" %.6f %.4f %.2f %d %+.5f",sqrt(squares/n),sqrt(code/n),largest,bright,bias/n);
    }
};
int scores(const char* path){
    FILE *src=fopen(path,"rb");if(!src)return 2;
    for(const auto& a:areas){
        vector<Trial> raw(w*h);
        if(fread(raw.data(),sizeof(Trial),w*h,src)!=w*h)break;
        vector<V> data(w*h);vector<float> depth(w*h),variance(w*h),aux(w*h);
        for(int i=0;i<w*h;i++)depth[i]=raw[i].depth;
        for(int j:{0,1,2}){
            int S=counts[j];
            for(int z=0;z<7;z++){
                for(int i=0;i<w*h;i++){
                    const auto& t=raw[i].take[j];
                    data[i]=t.rgb;aux[i]=t.auxiliary;variance[i]=t.variance;
                }
                int n=0;
                const Selection masks[]={{0,.019f},{1,.021f},{1,.015f},{1,.009f},{2,.015f},{1,.015f}};
                if(z==0)filterReceiver(w,h,a.level,S,depth,variance,data,aux);
                else n=revisit(w,h,a.level,S,depth,variance,data,aux,masks[z-1],[&](int i){return raw[i].take[3];},z!=6);
                Score test,edge;
                for(int y=5;y<h-5;y++)for(int x=5;x<w-5;x++){
                    int i=y*w+x;if(depth[i]<0)continue;
                    V ref=raw[i].take[4].rgb;
                    float delta=0;
                    for(int k:{i-1,i+1,i-w,i+w})if(depth[k]>=0)
                        delta=max(delta,signalPower(ref-raw[k].take[4].rgb));
                    test.add(data[i],ref);
                    if(delta>.00015f)edge.add(data[i],ref);
                }
                printf("%s %d %d %d %d",a.name,S,z,n,test.n);
                test.print();printf(" %d",edge.n);edge.print();printf("\n");
            }
        }
        if(a.level==5&&a.x==934)for(int z=0;z<5;z++){
            int j=990-a.x+(47-a.y)*w;
            auto sample=raw[j].take[z];
            fprintf(stderr,"990x47 %d G %.6f code %.2f raw sd %.6f\n",counts[z],sample.rgb.y,127.5*sqrt(sample.rgb.y),sqrt(sample.variance));
        }
    }
    fclose(src);return 0;
}
#ifndef TRIAL_HELPERS
int main(int argc,char**argv){
    if(argc==7){
        auto field=loadField(argv[1],argv[2]);
        atlas(5,deckW,deckH,atoi(argv[4]),field,argv[3],atoi(argv[5]),atoi(argv[6])!=0);
        return 0;
    }
    if(argc==2)return scores(argv[1]);
    if(argc==4){collect(argv[1],argv[2],argv[3]);return 0;}
    return 1;
}
#endif
