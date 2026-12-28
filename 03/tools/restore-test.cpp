// Reconstruct the frozen irradiance field from the published-precision
// vertex format. Compare small, fully filtered crops to full-float 512-A.
// Preserve the original global linear sample ID, including on revisits.
#define TRIAL_HELPERS
#include "retake.cpp"
#include <cassert>
#include <numeric>
#include <iomanip>

struct Crop {const char* name;int level,W,H,x,y;};
const Crop crops[]={
    {"desk",0,576,464,470,400},{"wide",3,1536,840,1271,324},
    {"cover",4,512,672,202,330},{"point",2,320,1280,120,1083},
    {"book",1,640,480,213,165},{"boards",7,1728,1856,1461,306},
    {"rug",8,1360,1176,654,339}
};

int main(int argc,char** argv){
    if(argc<4||argc>5)return 1;
    const auto start=chrono::steady_clock::now();
    auto field=loadField(argv[1],argv[2]);
    const auto done=[](FILE* f){return ferror(f)==0 && fclose(f)==0;};
    fprintf(stderr,"%zu vertices / %zu triangles\n",field.size(),tris.size());
    // At most 3+3+5 pixels for a three-pass guide, two extra for the
    // source variance and a one-pixel vote. Leave a second filter's halo.
    constexpr int guard=30,width=32,M=width+2*guard,S=512;
    printf("name,x,y,valid_pixels,rgb_exact,rgb_1,rgb_2plus,peak,rmse_codes,mean_signed,alpha_diff,elapsed_s\n");
    int which=0;
    for(const auto& a:crops){
        if(argc==5 && which++>=atoi(argv[4]))break;
        vector<float> z(M*M,-1),aux(M*M),variance(M*M);
        vector<V> rgb(M*M);
        const int xo=a.x-M/2,yo=a.y-M/2;
        const auto global=[&](int p){return (yo+p/M)*a.W+xo+p%M;};
        auto estimate=[&](int p,bool additional){
            Surface s;bool key=false;
            int i=global(p);
            float depth=-1;
            if(!receiver(a.level,a.W,a.H,i,s,depth,key))return Pair{};
            if(!additional)z[p]=depth;
            return integrate(s,field,i+(additional?1148077:0),a.level,
                additional?1536:budget(a.level,a.W,i,S),key,
                additional?0:a.level==7||a.level==8?0:10);
        };
        parallel(M*M,[&](int p){
            auto q=estimate(p,false);
            rgb[p]=q.rgb;aux[p]=q.auxiliary;variance[p]=q.variance;
        });
        revisit(M,M,a.level,S,z,variance,rgb,aux,{1,.009f},[&](int i){return estimate(i,true);});
        string path=string(argv[3])+"/"+a.name+".rgba";
        auto src=fopen(path.c_str(),"rb");
        if(!src)return 4;
        int valid=0,hist[3]={},peak=0,coverage=0;
        double squared=0,bias=0;
        for(int j=0;j<width;j++){
            auto p=(guard+j)*M+guard;
            if(fseek(src,4*global(p),SEEK_SET))return 5;
            for(int i=0;i<width;i++,p++){
                unsigned char code[4];
                if(fread(code,1,4,src)!=4)return 6;
                if(z[p]<0)continue;
                valid++;
                for(int k=0;k<3;k++){
                    int d=min(255,int(.5+127.5*sqrt(double(max(0.f,rgb[p][k])))))-code[k];
                    hist[min(2,abs(d))]++;
                    peak=max(peak,abs(d));squared+=d*d;bias+=d;
                }
                int alpha=clamp(int((.5f+.5f*aux[p])*255.f+.5f),0,255);
                coverage+=alpha!=code[3];
            }
        }
        if(!done(src)||!valid)return 7;
        printf("%s,%d,%d,%d,%d,%d,%d,%d,%.7f,%.7f,%d,%.3f\n",a.name,a.x,a.y,
           valid,hist[0],hist[1],hist[2],peak,sqrt(squared/(3*valid)),bias/(3*valid),
           coverage,chrono::duration<double>(chrono::steady_clock::now()-start).count());
        fflush(stdout);
    }
}
