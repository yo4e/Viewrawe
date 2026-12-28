// After 512-R: test each of the 16 cabinet planes and six deck charts.
// Seeds are independent of the base pass and the selected second pass.
// Use the same decoded exterior field for all of these comparisons.
#define TRIAL_HELPERS
#include "retake.cpp"
#include <array>
#include <set>
#include <fstream>
#include <iomanip>
#include <filesystem>

namespace {
namespace fs=std::filesystem;
using Pixel=array<unsigned char,4>;
struct Region{
    int level,x,y,w,h;
    const char* name;
};
struct Measure{
    double linear=0,encoded=0,bias=0,visibility=0;
    vector<double> absCodes;
    void record(Pixel p,V reference,float aim){
        for(int j=0;j<3;j++){
            double v=p[j]/127.5;
            double diff=v*v-reference[j];
            double error=p[j]-127.5*sqrt(double(max(0.f,reference[j])));
            linear+=diff*diff;encoded+=error*error;bias+=error;
            absCodes.push_back(abs(error));
        }
        double error=p[3]-127.5*(1.+aim);
        visibility+=error*error;
    }
    void write(ostream& f){
        sort(absCodes.begin(),absCodes.end());
        int m=absCodes.size();
        if(!m)exit(7);
        f<<','<<sqrt(linear/m)<<','<<sqrt(encoded/m)<<','<<bias/m<<','
         <<absCodes[ceil(.95*m)-1]<<','<<absCodes.back()<<','<<sqrt(visibility*3/m);
    }
};
struct Attempt{
    int i=-1;
    Pixel small,raw;
    Pair a,b;
};
Pixel encode(Pair q){
    Pixel p{};
    for(int c=0;c<3;c++)p[c]=clamp(int(.5+127.5*sqrt(double(max(0.f,q.rgb[c])))),0,255);
    p[3]=clamp(int((.5f+.5f*q.auxiliary)*255.f+.5f),0,255);
    return p;
}
void audit(const Region& r,int id,const vector<Pixel>& image,const vector<V>& field,ostream& out){
    const int n=11,W=r.level==5?deckW:patchW,H=r.level==5?deckH:patchH;
    array<Attempt,n*n> list{};
    // Draw once in each of 121 cells. For incomplete cells (between
    // keycaps, outside a flap) try up to eight positions in that cell.
    if(r.w<n||r.h<n)exit(11);
    parallel(n*n,[&](int j){
        for(int k=0;k<8;k++){
            const int seed=id*3001+j*13+k+932147;
            // Partition integer pixels first. Rounded continuous intervals
            // can otherwise select the same pixel in two adjacent cells.
            auto pick=[](int k,int size,int s){
                int first=k*size/n,end=(k+1)*size/n;
                return first+min(end-first-1,int((end-first)*scramble(s)));
            };
            int x=r.x+pick(j%n,r.w,seed);
            int y=r.y+pick(j/n,r.h,seed+198423);
            int i=x+y*W;
            Surface s;float depth=-1;bool rim=false;
            if(!receiver(r.level,W,H,i,s,depth,rim))continue;
            auto& p=list[j];
            p.i=i;
            p.small=encode(integrate(s,field,i,r.level,22,rim,r.level==5?30:10));
            p.raw=encode(integrate(s,field,i,r.level,512,rim,r.level==5?30:10));
            p.a=integrate(s,field,i+8035127,r.level,4096,rim,0);
            p.b=integrate(s,field,i+12719041,r.level,4096,rim,0);
            break;
        }
    });
    Measure small,unfiltered,final;
    int valid=0;
    double difference=0;
    set<int> visited;
    for(auto& p:list){
        if(p.i<0)continue;
        if(!visited.insert(p.i).second)exit(12);
        V rgb=(p.a.rgb+p.b.rgb)*.5f;
        float aux=.5f*(p.a.auxiliary+p.b.auxiliary);
        for(int k=0;k<3;k++){
            double diff=127.5*(sqrt(max(0.f,p.a.rgb[k]))-sqrt(max(0.f,p.b.rgb[k])));
            difference+=diff*diff;
        }
        small.record(p.small,rgb,aux);unfiltered.record(p.raw,rgb,aux);final.record(image[p.i],rgb,aux);
        valid++;
    }
    if(!valid)exit(8);
    out<<r.level<<','<<r.name<<','<<valid<<','<<sqrt(difference/(valid*3));
    small.write(out);unfiltered.write(out);final.write(out);
    out<<endl;
    fprintf(stderr,"Checked %s %d/%d\n",r.name,valid,n*n);
}
}
int main(int argc,char** argv){
    if(argc!=5)return 1;
    const auto field=loadField(argv[1],argv[2]);
    if(field.size()!=3188406||tris.size()!=6126450||charts.size()!=6||patches.size()!=16)return 3;
    const char* pnames[]={"coaster","spunFoot","deskCorner","cordBend","sill","slide","pedestal","pigeonEast",
                          "pigeonWest","letterShelf","letterLo","letterHi","tags","bookcase1","bookcase2","bookcase3"};
    const char* cnames[]={"chassis","keytop","well","touchpad","envelope","flap"};
    ofstream out(argv[4]);out<<setprecision(8);
    out<<"level,patch,n,reference_ab_rms_codes";
    for(auto tag:{"s22","s512","final"})
        for(auto key:{"rms_linear","rms_codes","bias_codes","p95_codes","peak_codes","aux_rms_codes"})
            out<<','<<tag<<'_'<<key;
    out<<endl;
    for(int level:{6,5}){
        const int size=level==6?patchW*patchH:deckW*deckH;
        vector<Pixel> image(size);
        ifstream in(fs::path(argv[3])/(level==6?"cabinet.rgba":"deck.rgba"),ios::binary);
        if(!in.read(reinterpret_cast<char*>(image.data()),size*4)||in.peek()!=EOF)return 9;
        int n=0;
        if(level==6)for(const auto& p:patches){
            audit({level,p.x,p.y,p.w,p.h,pnames[n]},n,image,field,out);n++;
        }
        if(level==5)for(const auto& c:charts){
            audit({level,c.x,c.y,c.w,c.h,cnames[n]},16+n,image,field,out);n++;
        }
    }
    out.close();
    return out.good()?0:10;
}
