// Compute only the two unfinished irradiance fields from 512-A. Retain
// global sample numbers and run the two filters across the entire image.
// First-pass strips and sparse second-pass batches are atomic checkpoints.
// Build through limited.py to impose a one- or two-worker cap.
#define TRIAL_HELPERS
#include "retake.cpp"
#include <filesystem>
#include <stdexcept>
#include <system_error>
#include <cerrno>

namespace fs = std::filesystem;
using Clock = std::chrono::steady_clock;
static_assert(sizeof(V)==12 && sizeof(float)==4 && sizeof(int)==4);
struct Cell { Pair value{}; float depth=-1; };
static_assert(sizeof(Cell)==24);
struct Head {
    char id[64];
    uint32_t level, width, height, pass, first, count;
    uint64_t selection, data;
};
static_assert(sizeof(Head)==104);

namespace {
const auto start=Clock::now();
double elapsed(){return chrono::duration<double>(Clock::now()-start).count();}
void require(bool test,const string& reason){if(!test)throw runtime_error(reason);}
uint64_t checksum(const void* p,size_t n){
    const auto* bytes=static_cast<const unsigned char*>(p);
    uint64_t v=14695981039346656037ULL;
    for(size_t i=0;i<n;i++)v=(v^bytes[i])*1099511628211ULL;
    return v;
}
void checkPause(const fs::path& dir){
    if(fs::exists(dir/"PAUSE")){
        fprintf(stderr,"Paused after a complete block at %.3f s\n",elapsed());
        exit(75);
    }
}
void commit(const fs::path& path,Head head,const vector<Cell>& data){
    auto tmp=path.string()+".part";
    auto f=fopen(tmp.c_str(),"wb");
    require(f,"Cannot open "+tmp);
    head.data=checksum(data.data(),data.size()*sizeof(Cell));
    bool ok=fwrite(&head,sizeof head,1,f)==1&&fwrite(data.data(),sizeof(Cell),data.size(),f)==data.size();
    require(fclose(f)==0&&ok,"Write failed "+tmp);
    fs::rename(tmp,path);
}
bool restore(const fs::path& path,const Head& expect,vector<Cell>& data){
    if(!fs::exists(path))return false;
    auto f=fopen(path.c_str(),"rb");
    require(f,"Cannot read "+path.string());
    Head head{};
    bool ok=fread(&head,sizeof head,1,f)==1&&
        memcmp(&head,&expect,offsetof(Head,data))==0&&
        fread(data.data(),sizeof(Cell),data.size(),f)==data.size()&&
        fgetc(f)==EOF&&!ferror(f);
    require(fclose(f)==0&&ok&&head.data==checksum(data.data(),data.size()*sizeof(Cell)),
            "Checkpoint mismatch "+path.string());
    return true;
}

void solve(const vector<V>& field,int level,int W,int H,const fs::path& dir,const string& id){
    const string name=level==5?"deck":"cabinet";
    const fs::path root=dir/(name+"-blocks"),out=dir/(name+".rgba");
    fs::create_directories(root);
    const int S=512,M=W*H,mode=level==5?30:10;
    vector<V> rgb(M);
    vector<float> depth(M,-1.f),aux(M),variance(M);
    fprintf(stderr,"%s %d x %d, %d workers, %d spp\n",name.c_str(),W,H,VW_WORKERS,S);
    auto pass=[&](const vector<int>* selected){
        const bool revisit=selected!=nullptr;
        const int count=revisit?int(selected->size()):M;
        const int block=revisit?2048:W*8;
        const auto index=[&](int p){return revisit?(*selected)[p]:p;};
        int reused=0;
        for(int from=0;from<count;from+=block){
            checkPause(dir);
            const int length=min(block,count-from);
            Head head{};
            memcpy(head.id,id.data(),64);
            head.level=level;head.width=W;head.height=H;head.pass=int(revisit);
            head.first=from;head.count=length;
            head.selection=revisit?checksum(&(*selected)[from],sizeof(int)*length):0;
            const auto path=root/((revisit?"redo-":"pass-")+to_string(from)+".bin");
            vector<Cell> values(length);
            const bool cached=restore(path,head,values);
            if(cached)reused+=length;
            else{
                parallel(length,[&](int k){
                    const int i=index(from+k);
                    Surface s;bool rim=false;
                    auto& v=values[k];
                    if(!receiver(level,W,H,i,s,v.depth,rim)){
                        if(revisit)abort();
                        return;
                    }
                    v.value=integrate(s,field,i+(revisit?1148077:0),level,
                        revisit?1536:budget(level,W,i,S),rim,revisit?0:mode);
                });
                commit(path,head,values);
            }
            for(int k=0;k<length;k++){
                const int i=index(from+k);
                const auto& v=values[k];
                require(isfinite(v.depth)&&isfinite(v.value.variance)&&isfinite(v.value.auxiliary)&&
                    isfinite(v.value.rgb.x)&&isfinite(v.value.rgb.y)&&isfinite(v.value.rgb.z),"Non-finite sample");
                rgb[i]=v.value.rgb;aux[i]=v.value.auxiliary;variance[i]=v.value.variance;depth[i]=v.depth;
            }
            if(!cached||from+length==count)
                fprintf(stderr,"%s %s %d/%d restored %d %.3f s\n",name.c_str(),revisit?"redo":"first",from+length,count,reused,elapsed());
        }
    };
    pass(nullptr);
    checkPause(dir);
    vector<int> selected;
    {
        auto pilot=rgb;
        auto test=aux;
        filterReceiver(W,H,level,S,depth,variance,pilot,test);
        const Selection choose{1,.009f};
        for(int i=0;i<M;i++)if(choose(W,H,i,depth,pilot))selected.push_back(i);
    }
    pass(&selected);
    checkPause(dir);
    filterReceiver(W,H,level,S,depth,variance,rgb,aux);
    fprintf(stderr,"receiver %d: %zu / %d points revisited at 1536\n",level,selected.size(),M);
    if(level==5){
        // Same 12-pixel extension across holes as the full solver.
        for(int k=0;k<12;k++){
            auto dst=rgb;auto prev=aux;
            for(int i=W+1;i<(H-1)*W-1;i++)if(rgb[i].y==0)
                for(int j:{i-1,i+1,i-W,i+W})if(rgb[j].y>0){dst[i]=rgb[j];aux[i]=prev[j];break;}
            rgb.swap(dst);
        }
    }
    for(auto& q:aux)q=.5f+.5f*q;
    const auto tmp=out.string()+".part";
    save(tmp.c_str(),rgb,&aux);
    require(fs::file_size(tmp)==4ull*M,"Short RGBA output");
    fs::rename(tmp,out);
    fprintf(stderr,"%s finished %.3f s\n",name.c_str(),elapsed());
}
}

int main(int argc,char** argv){
    if(argc!=6)return 1;
    try{
        const fs::path dir=argv[3];
        const string id=argv[4],what=argv[5];
        require(id.size()==64&&fs::is_directory(dir),"Missing job ID or output directory");
        require(what=="cabinet"||what=="deck"||what=="both","Unexpected receiver");
        checkPause(dir);
        auto field=loadField(argv[1],argv[2]);
        require(field.size()==3188406&&tris.size()==6126450&&patchW==1280&&patchH==2496&&
            deckW==1024&&deckH==2560,"Shape changed");
        fprintf(stderr,"512-A decoded field, %zu vertices, %zu tris, %.3f s\n",field.size(),tris.size(),elapsed());
        if(what!="deck")solve(field,6,patchW,patchH,dir,id);
        if(what!="cabinet")solve(field,5,deckW,deckH,dir,id);
        return 0;
    }catch(const exception& e){
        fprintf(stderr,"Cannot continue: %s\n",e.what());
        return 2;
    }
}
