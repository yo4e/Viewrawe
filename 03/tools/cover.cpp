// Replay only atlas level 4 on the revised book. Reuse the immutable
// strip integrator and its pause/restore checks, including the old name
// for scratch blocks. There is no cabinet input or cabinet solve here.
#define main resume_receivers
#include "resume.cpp"
#undef main
#include <fstream>
#include <iomanip>
namespace {
constexpr int W=512,H=672;
using Pixel=array<unsigned char,4>;
using Image=vector<Pixel>;
Image load(const fs::path& p){
    Image raw(W*H);
    ifstream f(p,ios::binary);
    require(f.read(reinterpret_cast<char*>(raw.data()),4*W*H).good()&&f.peek()==EOF,"Invalid RGBA cover");
    return raw;
}
void score(const vector<V>& field,const Image& old,const Image& result,const fs::path& path){
    // Stratify around *both* the former and the revised temple positions.
    // x from -76 to +76 mm, z from -36 to +60 mm about the book.
    constexpr int U=48,VV=30;
    struct Test{int i;Pair a,b;};
    vector<Test> held(U*VV);
    parallel(held.size(),[&](int j){
        // Partition the *integer* pixel range first. Rounding a point
        // picked in each continuous cell can select the same boundary
        // pixel twice when the chart length is not a multiple of U,VV.
        auto pick=[](int k,int cells,int n,int seed){
            int first=k*n/cells,end=(k+1)*n/cells;
            return first+min(end-first-1,int((end-first)*scramble(seed)));
        };
        int x=21+pick(j%U,U,469,j+32009);
        int y=225+pick(j/U,VV,296,j+75449);
        auto& t=held[j];t.i=x+y*W;
        Surface s;float depth=-1;bool rim=false;
        if(!receiver(4,W,H,t.i,s,depth,rim))abort();
        t.a=integrate(s,field,t.i+4967039,4,4096,rim,0);
        t.b=integrate(s,field,t.i+9936893,4,4096,rim,0);
    });
    ofstream out(path);
    out<<"x,y,old_r,old_g,old_b,old_a,new_r,new_g,new_b,new_a,ref1_r,ref1_g,ref1_b,ref1_a,ref2_r,ref2_g,ref2_b,ref2_a\n";
    out<<setprecision(9);
    for(const auto& t:held){
        out<<t.i%W<<','<<t.i/W;
        for(const auto& p:{old[t.i],result[t.i]})for(auto x:p)out<<','<<int(x);
        for(const auto& p:{t.a,t.b})out<<','<<p.rgb.x<<','<<p.rgb.y<<','<<p.rgb.z<<','<<p.auxiliary;
        out<<'\n';
    }
    out.close();require(out.good(),"Short audit file");
}
}
int main(int argc,char** argv){
    if(argc!=6)return 1;
    try{
        fs::path out=argv[3];string id=argv[4];
        require(id.size()==64&&fs::is_directory(out),"Invalid job");
        require(!fs::exists(out/"recovery.json")&&!fs::exists(out/"plan.json"),"Use separate cover folder");
        checkPause(out);
        auto field=loadField(argv[1],argv[2]);
        fprintf(stderr,"Cover only. The strip helper labels level 4 scratch as cabinet.\n");
        solve(field,4,W,H,out,id);
        fs::rename(out/"cabinet.rgba",out/"cover.rgba");
        checkPause(out);
        score(field,load(argv[5]),load(out/"cover.rgba"),out/"holdout.csv");
        fprintf(stderr,"Cover validated against independent sequences at %.3f s\n",elapsed());
        return 0;
    }catch(const exception& e){
        fprintf(stderr,"Cover rejected: %s\n",e.what());return 2;
    }
}
