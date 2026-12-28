// Relight the two re-hung prints and the surrounding window reveal.
// The frozen solver supplies scene loading, transport, filters and
// transactional block I/O. Never mutate the field supplied as input.
#define main archived_receivers
#include "resume.cpp"
#undef main
#include <fstream>
#include <iomanip>

namespace {
using Byte=unsigned char;
using RGBA=array<Byte,4>;
constexpr int primaryRays=1024,bounceRays=768;
struct Site{int i;float weight;};
static_assert(sizeof(Site)==8);
Byte encode(float a){return Byte(clamp(int(255*a+.5f),0,255));}
double code(double linear){return 127.5*sqrt(max(0.,linear));}

template<class T> vector<T> exact(fs::path path,size_t size){
    ifstream file(path,ios::binary);
    vector<T> v(size);
    require(file.read(reinterpret_cast<char*>(v.data()),sizeof(T)*size).good()&&
            file.peek()==EOF,"Incomplete input "+path.string());
    return v;
}

// No partial pass is a dependency of the next pass. On resume, rebuild
// the smoothed field from the validated blocks, in the original order.
vector<Cell> solvePass(const fs::path& out,const string& id,const vector<Site>& sites,
                       const vector<V>& field,int pass){
    const int count=int(sites.size()),block=2048;
    vector<Cell> values(count);
    for(int first=0;first<count;first+=block){
        checkPause(out);
        const int n=min(count-first,block);
        Head h{};
        memcpy(h.id,id.data(),64);
        h.level=101;h.pass=pass;h.first=first;h.count=n;
        h.width=primaryRays;h.height=bounceRays;
        h.selection=checksum(sites.data()+first,sizeof(Site)*n);
        auto path=out/"blocks"/(to_string(pass)+"-"+to_string(first)+".bin");
        vector<Cell> blockValues(n);
        const bool saved=restore(path,h,blockValues);
        if(!saved){
            parallel(n,[&](int j){
                const int i=sites[first+j].i;
                const auto s=vertex(i);
                auto& v=blockValues[j].value;
                if(pass)v.rgb=transport(s,field,bounceRays,i,10);
                else v.rgb=windowLight(s.p,s.n,primaryRays,i,Method::Production,&v.variance)
                          +fixture(s.p,s.n,primaryRays,i+53,&v.auxiliary);
            });
            commit(path,h,blockValues);
        }
        copy(blockValues.begin(),blockValues.end(),values.begin()+first);
        fprintf(stderr,"pass %d %d/%d %s %.2fs\n",pass,first+n,count,saved?"reused":"new",elapsed());
    }
    return values;
}
void illuminate(const char* path,fs::path out,const string& id){
    require(id.size()==64,"Invalid fingerprint");
    checkPause(out);
    fs::create_directories(out/"blocks");
    const auto base=out/"original.bin";
    const auto boundary=loadField(path,base.c_str());
    const size_t n=P.size();
    auto rgba=exact<RGBA>(base,n);
    const auto sun=exact<Byte>(out/"sky.raw",n);
    const auto mask=exact<Byte>(out/"weights.raw",n);
    vector<Site> sites;
    vector<float> solar(n);
    vector<V> visibility(n);
    for(size_t i=0;i<n;i++){
        solar[i]=sun[i]/255.f;
        visibility[i]={rgba[i][3]/255.f,solar[i],0};
        if(!mask[i])continue;
        require(tag[i]==Room||tag[i]==Studio||tag[i]==Sheet,"Unexpected receiver");
        sites.push_back({int(i),mask[i]/255.f});
    }
    require(sites.size()>20000&&sites.size()<50000,"Unexpected region");
    fprintf(stderr,"Active %zu of %zu sites, %zu triangles\n",sites.size(),n,tris.size());
    const auto light=solvePass(out,id,sites,boundary,0);
    auto field=boundary;
    for(size_t j=0;j<sites.size();j++){
        const int i=sites[j].i;
        const auto& v=light[j].value;
        require(isfinite(v.auxiliary)&&isfinite(v.variance),"Visibility error");
        field[i]=v.rgb;
        visibility[i]={v.auxiliary,v.variance,0};
    }
    smooth(field,2);smooth(visibility,2);
    auto blend=[](float a,float b,float t){return a+(b-a)*t;};
    for(const auto [i,w]:sites){
        rgba[i][3]=encode(blend(rgba[i][3]/255.f,visibility[i].x,w));
        solar[i]=blend(solar[i],visibility[i].y,w);
    }
    vector<V>().swap(visibility);
    auto next=boundary;
    for(auto [i,w]:sites)next[i]=boundary[i]*(1-w)+field[i]*w;
    field.swap(next);
    ofstream csv(out/"residual.csv");
    csv<<"pass,rms_codes,max_codes,changed_channels,total_channels\n"<<setprecision(9);
    for(int order=1;order<=7;order++){
        const auto indirect=solvePass(out,id,sites,field,order);
        next=boundary;
        for(size_t j=0;j<sites.size();j++)
            next[sites[j].i]=light[j].value.rgb+indirect[j].value.rgb;
        smooth(next,2);
        double sum=0,peak=0;
        int changed=0;
        for(auto [i,w]:sites){
            const V v=boundary[i]*(1-w)+next[i]*w;
            for(int c=0;c<3;c++){
                const double x=code(v[c]),y=code(field[i][c]);
                require(isfinite(v[c])&&v[c]>=0&&x<255.5,"Invalid or clipped radiance");
                peak=max(peak,abs(x-y));sum+=(x-y)*(x-y);
                changed+=int(x+.5)!=int(y+.5);
                rgba[i][c]=Byte(x+.5);
            }
            field[i]=v;
        }
        const double rms=sqrt(sum/(3*sites.size()));
        csv<<order<<','<<rms<<','<<peak<<','<<changed<<','<<3*sites.size()<<endl;
        if(order>=3&&rms<.02&&peak<.5)break;
    }
    csv.close();require(csv.good(),"Short convergence record");
    checkPause(out);
    const auto dest=out/"vertices.bin";
    ofstream output(dest,ios::binary);
    output.write(reinterpret_cast<const char*>(rgba.data()),n*4);
    output.close();require(output.good(),"Short irradiance output");
    saveSky(dest.string(),solar);
}
}
int main(int argc,char** argv){
    if(argc!=4)return 1;
    try{illuminate(argv[1],argv[2],argv[3]);}
    catch(const exception& e){fprintf(stderr,"Rehang rejected: %s\n",e.what());return 2;}
    return 0;
}
