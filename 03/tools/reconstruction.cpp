// Check filtering of the retained direct and final indirect samples at
// independent points *inside visible triangles*. No additional light
// transport iteration: both controls share the verified incident field.
#define main resume_receivers
#include "resume.cpp"
#undef main
#include <fstream>
#include <iomanip>

namespace finish {
using Byte=unsigned char;
using RGB=array<Byte,3>;
struct Group {int start,end;string name;};
struct Camera {const char *name;V origin,target;float degrees;};
struct Row {int k,group,pixel;Surface point;V filtered,raw,a,b;};
const Camera views[]={
    {"folded",{-.837,.961,-1.033},{-.826,.806,-1.125},32},
    {"eye",{-.795,.923,-1.087},{-.793,.81,-1.122},30},
    {"across",{-.856,.835,-1.035},{-.866,.805,-1.129},24},
    {"ferrule",{-.768,.848,-1.062},{-.785,.803,-1.114},24},
    {"left",{-.904,.871,-1.077},{-.861,.805,-1.118},24},
    {"pothos",{.283,1.409,-1.683},{.37,1.255,-1.812},28},
    {"east",{.394,1.319,-1.777},{.394,1.256,-1.81},34},
    {"west",{.341,1.315,-1.802},{.358,1.256,-1.8},31},
    {"pot",{.386,1.343,-1.739},{.366,1.256,-1.795},31},
    {"collar",{-1.515,1.016,-.042},{-1.587,.965,-.115},33},
    {"bark",{-1.518,1.033,-.128},{-1.557,.957,-.111},22},
    {"stem",{-1.553,1.01,-.15},{-1.584,.959,-.131},37},
    {"rib",{-1.533,1.048,-.134},{-1.584,.997,-.116},24}
};
vector<Byte> maskOf(const fs::path& path,size_t n){
    ifstream in(path,ios::binary);
    vector<Byte> data(n);
    require(in.read(reinterpret_cast<char*>(data.data()),n).good()&&in.peek()==EOF,"Invalid mask");
    return data;
}
V decode(const RGB& rgb){
    auto linear=[](Byte x){const float v=x/255.f;return 4.f*v*v;};
    return {linear(rgb[0]),linear(rgb[1]),linear(rgb[2])};
}
Byte encode(float x){
    require(isfinite(x)&&x>=0&&x<4.016f,"invalid range of vertex light");
    return Byte(min(255,int(.5+127.5*sqrt(double(x)))));
}
V reference(Surface s,const vector<V>& field,int id){
    const int n=2048;
    return windowLight(s.p,s.n,n,id)+fixture(s.p,s.n,n,id+53)+transport(s,field,n,id+91753,10);
}
void run(const char* scene,const fs::path& local,const fs::path& out,const string& id,int last){
    auto field=loadField(scene,(local/"vertices.bin").c_str());
    require(last>=3&&last<=6&&id.size()==64,"invalid pass or job");
    const int M=int(P.size());
    auto mask=maskOf(local/"mask.bin",M);
    vector<int> addresses,group(M,-1);
    for(int i=0;i<M;i++)if(mask[i])addresses.push_back(i);
    require(addresses.size()>0&&addresses.size()<P.size()/10,"Invalid compact range");
    vector<Group> groups;
    ifstream input(out/"ranges.txt");
    Group g{};
    while(input>>g.start>>g.end>>g.name){
        require(g.start>=0&&g.start<g.end&&g.end<=M,"Invalid group");
        for(int i=g.start;i<g.end;i++){
            require(mask[i]==255&&tag[i]==Studio&&group[i]==-1,"Wrong target");
            group[i]=int(groups.size());
        }
        groups.push_back(g);
    }
    require(input.eof()&&groups.size()==14,"Incomplete groups");
    vector<V> raw(M);
    for(int start=0;start<int(addresses.size());start+=4096){
        const int n=min(4096,int(addresses.size())-start);
        uint64_t sequence=0;
        for(int pass:{0,last}){
            auto path=local/"blocks"/(to_string(pass)+"-"+to_string(start)+".bin");
            ifstream in(path,ios::binary);Head sample{};
            require(in.read(reinterpret_cast<char*>(&sample),sizeof sample).good(),"Missing block");
            if(!pass)sequence=sample.selection;
            Head head{};
            memcpy(head.id,id.data(),64);
            head.level=100;head.width=1024;head.height=768;
            head.pass=pass;head.first=start;head.count=n;head.selection=sequence;
            vector<Cell> cells(n);
            require(restore(path,head,cells),"Missing sample data");
            for(int j=0;j<n;j++){
                const int i=addresses[start+j];
                raw[i]=raw[i]+cells[j].value.rgb;
            }
        }
    }
    // UV splits use different random shifts at the very same point.
    // Pool them, but never average across a real step in position.
    seams.average(raw);
    ofstream patch(out/"candidate.bin",ios::binary);
    for(const auto& region:groups)for(int i=region.start;i<region.end;i++){
        const V v=raw[i];
        RGB c{encode(v.x),encode(v.y),encode(v.z)};
        patch.write(reinterpret_cast<char*>(c.data()),3);
        raw[i]=decode(c);
    }
    patch.close();require(patch.good(),"Write candidate");
    vector<Row> rows;
    constexpr int W=48,H=30;
    for(int k=0;k<int(sizeof(views)/sizeof(Camera));k++){
        const auto& c=views[k];
        V forward=unit(c.target-c.origin),right=unit(cross(forward,V{0,1,0})),up=cross(right,forward);
        float span=tanf(c.degrees*pi/360);
        int count=0;
        for(int j=0;j<W*H;j++){
            const int seed=3801205+k*W*H+j;
            V d=unit(forward+right*((2*(j%W+scramble(seed))/W-1)*span*W/H)
                    +up*((1-2*(j/W+scramble(seed+51885))/H)*span));
            Hit h=ray<false>(c.origin,d,.55f);
            if(h.i<0)continue;
            auto& f=tris[h.i];
            if(group[f.a]<0)continue;
            require(group[f.a]==group[f.b]&&group[f.a]==group[f.c],"cross-group hit");
            auto mix=[&](const vector<V>& a){
                return a[f.a]*(1-h.u-h.v)+a[f.b]*h.u+a[f.c]*h.v;
            };
            V n=unit(mix(N));
            if(dot(n,d)>-.025f)continue;
            Surface s{mix(P)+n*.000012f,n};
            rows.push_back({k,group[f.a],j,s,mix(field),mix(raw)});
            count++;
        }
        fprintf(stderr,"%s %d / %d first hits\n",c.name,count,W*H);
    }
    require(rows.size()>1000,"Missing surfaces");
    parallel(rows.size(),[&](int j){
        auto& r=rows[j];
        const int seed=19503119+r.k*W*H+r.pixel;
        r.a=reference(r.point,field,seed);
        r.b=reference(r.point,field,seed+7653021);
    });
    ofstream log(out/"samples.csv");
    log<<"camera,group,pixel,old_r,old_g,old_b,point_r,point_g,point_b,a_r,a_g,a_b,b_r,b_g,b_b\n"<<setprecision(9);
    for(const Row& r:rows){
        log<<views[r.k].name<<','<<groups[r.group].name<<','<<r.pixel;
        for(V v:{r.filtered,r.raw,r.a,r.b})log<<','<<v.x<<','<<v.y<<','<<v.z;
        log<<'\n';
    }
    log.close();require(log.good(),"Cannot write evidence");
    fprintf(stderr,"Checked %zu pairs at %.2fs\n",rows.size(),elapsed());
}
}
int main(int argc,char** argv){
    if(argc!=6)return 1;
    try{
        finish::run(argv[1],argv[2],argv[3],argv[4],stoi(argv[5]));
        return 0;
    }catch(const exception& e){
        fprintf(stderr,"Cannot recover measurements: %s\n",e.what());return 2;
    }
}
