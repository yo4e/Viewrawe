// Static boundary for two plantings. Keep the exterior incident field
// fixed. Re-evaluate direct light and the local diffuse fixed point against
// the actual new triangles. Include the frozen strip I/O and solver.
#define main resume_receivers
#include "resume.cpp"
#undef main
#include <fstream>
#include <iomanip>

namespace planting {
using Byte=unsigned char;
using Colour=array<Byte,4>;
static_assert(sizeof(Colour)==4);
struct Range{int size,begin;string name;};
struct Active{int i;float w;};
struct Region{int oldBed=-1,bed=-1,litter=-1,end=-1;};
struct Trial{int i,side;V direct,indirect,reference,previous,solved;};
constexpr int sourceCount=3188406;
constexpr int S=1024,K=768;
float saturate(float x){return clamp(x,0.f,1.f);}
float ramp(float x){x=saturate(x);return x*x*(3-2*x);}
float halo(V p,V origin,float scale){
    V q=(p-origin)*(1000.f/scale);
    if(q.y<=88||q.y>=119||fabsf(q.x)>=54||fabsf(q.z)>=54)return 0;
    return ramp((54-hypotf(q.x,q.z))/2.5f)*ramp((q.y-88)/6)*ramp((119-q.y)/10);
}
float halo(int i){
    if(tag[i]!=Studio)return 0;
    return max(halo(P[i],{.376f,1.155f,-1.809f},1),
               halo(P[i],{-1.592f,.8255f,-.117f},1.294f));
}
V decode(int i,const Colour& p){
    const auto value=[&](float t){
        t/=255;
        return tag[i]==Lamp?.5f*(exp2f(7*t*t)-1):4*t*t;
    };
    V v{value(p[0]),value(p[1]),value(p[2])};
    if(tag[i]==Screen&&N[i].z>=.8f){
        float h=(P[i].y-.79f)/.183f;
        v=v+(h<.41f?V{.08f,.094f,.126f}:h<.78f?V{.76f,.57f,.39f}:V{.22f,.33f,.49f});
    }
    return v;
}
double code(float x){return 127.5*sqrt(double(max(0.f,x)));}
Byte quantize(float x){return Byte(clamp(int(255.f*x+.5f),0,255));}
template<class T> vector<T> readAll(fs::path path,int n){
    ifstream in(path,ios::binary);
    vector<T> data(n);
    require(in.read(reinterpret_cast<char*>(data.data()),n*sizeof(T)).good()&&
            in.peek()==EOF,"Source file length: "+path.string());
    return data;
}
template<class T> void writeAll(fs::path path,const vector<T>& data){
    ofstream f(path,ios::binary);
    f.write(reinterpret_cast<const char*>(data.data()),data.size()*sizeof(T));
    f.close();require(f.good(),"Short write: "+path.string());
}
template<class Sample> vector<Cell> sample(const fs::path& dir,const string& id,const vector<Active>& active,
                  int pass,Sample fn){
    const int count=active.size();
    vector<Cell> result(count);
    const int block=4096;
    int reused=0;
    for(int start=0;start<count;start+=block){
        checkPause(dir);
        int n=min(block,count-start);
        vector<Cell> data(n);
        Head head{};
        memcpy(head.id,id.data(),64);
        head.level=100;head.width=S;head.height=K;head.pass=pass;head.first=start;head.count=n;
        head.selection=checksum(&active[start],n*sizeof(Active));
        const auto p=dir/"blocks"/(to_string(pass)+"-"+to_string(start)+".bin");
        if(restore(p,head,data))reused+=n;
        else{
            parallel(n,[&](int j){data[j]=fn(active[start+j].i);});
            commit(p,head,data);
        }
        for(int j=0;j<n;j++){
            const auto& q=data[j].value;
            require(isfinite(q.rgb.x)&&isfinite(q.rgb.y)&&isfinite(q.rgb.z)&&
                    isfinite(q.auxiliary)&&isfinite(q.variance),"Invalid local sample");
            result[start+j]=data[j];
        }
        if((start/block)%4==3||start+n==count)
            fprintf(stderr,"local pass %d %d/%d reused %d at %.2fs\n",pass,start+n,count,reused,elapsed());
    }
    return result;
}
Cell direct(int i,int seed,int count){
    auto s=vertex(i);
    Cell c{};
    c.value.rgb=windowLight(s.p,s.n,count,seed,Method::Production,&c.value.variance)
               +fixture(s.p,s.n,count,seed+53,&c.value.auxiliary);
    return c;
}
// Compare the former preview rule (nearest top vertex × normal weight)
// to a disjoint angular sequence. Use the same 512-A base for the
// preview, so this does not also measure the preview's lower bake budget.
void audit(fs::path dir,const vector<V>& field,const vector<Colour>& original,
           const vector<Colour>& result,const Region (&region)[2]){
    vector<Trial> trials;
    for(int side=0;side<2;side++){
        const auto& r=region[side];
        require(r.bed>=0&&r.oldBed>=0&&r.litter>=0&&r.end>r.litter,"missing comparison region");
        for(int i=r.litter;i<r.end;i++){
            if(N[i].y>.12f&&scramble(i+53429)<.04f)trials.push_back({i,side});
        }
    }
    require(trials.size()>=300,"Insufficient audit data");
    parallel(trials.size(),[&](int j){
        Trial& t=trials[j];const int i=t.i;
        const auto& r=region[t.side];
        float best=1.e9f;int near=0;
        for(int k=225;k<3250;k++){
            const V q=P[i]-P[r.bed+k];const float d=q.x*q.x+q.z*q.z;
            if(d<best){best=d;near=k;}
        }
        float factor=sqrtf(max(.08f,.427f+.557f*N[i].y-.253f*N[i].z));
        Colour old=original[r.oldBed+near];
        for(int c=0;c<3;c++)old[c]=Byte(min(255,int(.5f+factor*old[c])));
        t.previous=decode(i,old);
        t.solved=decode(i,result[i]);
        t.direct=direct(i,i+261337,3072).value.rgb;
        t.indirect=transport(vertex(i),field,3072,i+149872,10);
        t.reference=t.direct+t.indirect;
    });
    ofstream f(dir/"audit.csv");
    f<<"plant,vertex,reference_r,reference_g,reference_b,est_r,est_g,est_b,local_r,local_g,local_b,direct_g,bounce_g\n";
    f<<setprecision(9);
    for(const auto& t:trials){
        f<<(t.side?"pilea":"pothos")<<','<<t.i;
        for(V x:{t.reference,t.previous,t.solved})f<<','<<x.x<<','<<x.y<<','<<x.z;
        f<<','<<t.direct.y<<','<<t.indirect.y<<'\n';
    }
    f.close();require(f.good(),"Audit output failed");
    fprintf(stderr,"Local comparison %zu samples at %.2fs\n",trials.size(),elapsed());
}

void solveRoots(const char* scene,const char* base,fs::path out,const string& id){
    require(id.size()==64,"Invalid ID");
    checkPause(out);
    fs::create_directories(out/"blocks");
    sky.load();readScene(scene);
    const int M=P.size();
    const auto source=readAll<Colour>(base,sourceCount);
    const auto oldSun=readAll<Byte>(out/"source-sun.raw",sourceCount);
    ifstream plan(out/"plan.txt");
    vector<Active> local;
    vector<Byte> mask(M);
    vector<V> field(M),fixed(M),visibility(M);
    vector<Colour> result(M);
    vector<float> solar(M);
    int baseIndex=0;
    Region region[2];
    Range row;
    while(plan>>row.size>>row.begin>>row.name){
        int a=baseIndex;int b=a+row.size;baseIndex=b;
        require(b<=M&&a<b&&row.begin+row.size<=sourceCount,"Invalid group");
        if(row.begin<0){
            auto& reg=region[row.name.find("pilea-")==0];
            if(row.name.find("-soil")!=string::npos){
                reg.bed=a;
            }else if(row.name.find("-loam")!=string::npos){
                reg.litter=a;reg.end=b;
            }
        }
        for(int i=a;i<b;i++){
            if(row.begin>=0){
                const int src=row.begin+i-a;
                result[i]=source[src];
                fixed[i]=field[i]=decode(i,result[i]);
                solar[i]=oldSun[src]/255.f;
                visibility[i]={source[src][3]/255.f,solar[i],0};
            }
            const float w=row.begin<0?1.f:halo(i);
            if(w>0){
                require(tag[i]==Studio,"unexpected receiver material");
                mask[i]=max(Byte(1),quantize(w));
                local.push_back({i,w});
            }
        }
    }
    require(plan.eof()&&baseIndex==M&&local.size()<size_t(M/10),"Incomplete or excessive region");
    // Removed source groups are identified by hash in graft.py. Their
    // addresses are passed independently because preceding groups resized.
    ifstream offsets(out/"tops.txt");
    require(bool(offsets>>region[0].oldBed>>region[1].oldBed),"Missing source offsets");
    for(const auto& r:region)require(r.oldBed>=0&&r.oldBed+3250<=sourceCount,"Bad source offset");
    fprintf(stderr,"Region %zu / %d vertices, %zu triangles at %.2fs\n",local.size(),M,tris.size(),elapsed());
    auto primary=sample(out,id,local,0,[&](int i){return direct(i,i,S);});
    vector<V> next=field;
    for(int j=0;j<int(local.size());j++){
        const auto i=local[j].i;
        const auto& v=primary[j].value;
        next[i]=v.rgb;
        visibility[i]={v.auxiliary,v.variance,0};
    }
    smooth(visibility,2);
    smooth(next,2);
    for(auto [i,w]:local){
        field[i]=fixed[i]*(1-w)+next[i]*w;
        result[i][3]=quantize((result[i][3]/255.f)*(1-w)+visibility[i].x*w);
        solar[i]=solar[i]*(1-w)+visibility[i].y*w;
    }
    vector<V>().swap(visibility);
    ofstream residual(out/"residual.csv");
    residual<<"iteration,rms_codes,max_codes,changed_channels,channels,elapsed_s\n";
    // Jacobi iteration with identical directions each time. The change
    // measures convergence to this sampled boundary problem only.
    for(int order=1;order<=6;order++){
        const auto reflected=sample(out,id,local,order,[&](int i){
            Cell value{};value.value.rgb=transport(vertex(i),field,K,i,10);
            return value;
        });
        next=fixed;
        for(int j=0;j<int(local.size());j++)next[local[j].i]=primary[j].value.rgb+reflected[j].value.rgb;
        smooth(next,2);
        double sum=0,peak=0;int different=0;
        for(auto [i,w]:local){
            V v=fixed[i]*(1-w)+next[i]*w;
            for(int c=0;c<3;c++){
                double x=code(v[c]),y=code(field[i][c]);
                require(isfinite(v[c])&&x<255.5,"Invalid or clipped local radiance");
                peak=max(peak,abs(x-y));sum+=(x-y)*(x-y);
                different+=int(x+.5)!=int(y+.5);
                result[i][c]=Byte(x+.5);
            }
            field[i]=v;
        }
        double rms=sqrt(sum/(3*local.size()));
        residual<<order<<','<<rms<<','<<peak<<','<<different<<','<<3*local.size()<<','<<elapsed()<<endl;
        if(order>=3&&rms<.02&&peak<.5)break;
    }
    residual.close();require(residual.good(),"Residual output failed");
    checkPause(out);
    audit(out,field,source,result,region);
    writeAll(out/"mask.bin",mask);
    writeAll(out/"vertices.bin",result);
    saveSky((out/"vertices.bin").string(),solar);
}
}
int main(int argc,char** argv){
    if(argc!=5)return 1;
    try{
        planting::solveRoots(argv[1],argv[2],argv[3],argv[4]);
        return 0;
    }catch(const exception& e){
        fprintf(stderr,"Local solve rejected: %s\n",e.what());return 2;
    }
}
