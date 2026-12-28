// Use the actual triangulated soil as a receiver, even where a ray from
// above would hit bark, a leaf or the rim first. Two height fields share
// one texture. Distances, normals and visibility stay in world space.
#define main resume_receivers
#include "resume.cpp"
#undef main
#include <fstream>
#include <iomanip>

namespace bedding {
constexpr int W=512,H=2*W,blocks=4096,side=64,S=512;
constexpr float span=.104f;
using Byte=unsigned char;
using Pixel=array<Byte,3>;
struct Patch {
    int index=0,first=0,end=0;
    V origin;
    float scale;
    vector<int> bins[side][side];
    float u(float x) const {return .5f+(x-origin.x)/(span*scale);}
    float v(float z) const {return .5f+(z-origin.z)/(span*scale);}
    bool top(int i)const{return i>=first+225&&i<first+3250;}
    int bin(float q)const{return clamp(int(q*side),0,side-1);}
    void prepare(){
        int count=0;
        for(int j=0;j<(int)tris.size();j++){
            const auto& t=tris[j];
            if(!top(t.a)||!top(t.b)||!top(t.c))continue;
            const auto a=lo(t.p,lo(P[t.b],P[t.c])),b=hi(t.p,hi(P[t.b],P[t.c]));
            require(cross(t.e,t.f).y>1.e-13f&&u(a.x)>0&&u(b.x)<1&&v(a.z)>0&&v(b.z)<1,
                "Not an upward height field");
            for(int y=bin(v(a.z));y<=bin(v(b.z));y++)
                for(int x=bin(u(a.x));x<=bin(u(b.x));x++)bins[y][x].push_back(j);
            count++;
        }
        require(count==112*(26*2+1),"Missing soil triangles");
    }
    bool sample(int x,int y,Surface& out) const {
        float s=(x+.5f)/W,t=(y+.5f)/W;
        V p=origin+V{s-.5f,0,t-.5f}*(span*scale);
        for(int j:bins[bin(t)][bin(s)]){
            auto& f=tris[j];
            V q=p-f.p;
            float det=cross(f.e,f.f).y;
            float a=cross(q,f.f).y/det,b=cross(f.e,q).y/det;
            if(a<-.00001f||b<-.00001f||a+b>1.00001f)continue;
            V n=unit(N[f.a]*(1-a-b)+N[f.b]*a+N[f.c]*b);
            out={f.p+f.e*a+f.f*b+n*.000012f,n};
            return true;
        }
        require(hypotf(p.x-origin.x,p.z-origin.z)>.0502f*scale,"Hole in receiver");
        return false;
    }
};
Patch patch[2];
V evaluate(Surface s,const vector<V>& field,int seed,int n){
    return windowLight(s.p,s.n,n,seed)+fixture(s.p,s.n,n,seed+53)+transport(s,field,n,seed+978317,10);
}
Pixel pixel(V q){
    Pixel c{};
    for(int i=0;i<3;i++){
        require(isfinite(q[i])&&q[i]>=0&&q[i]<4.016f,"Bad irradiance on soil");
        c[i]=Byte(min(255,int(.5+127.5*sqrt(double(q[i])))));
    }
    return c;
}
V raw(Pixel c){return {float(c[0]),float(c[1]),float(c[2])};}
V linear(V c){return (c*c)*(1.f/(127.5f*127.5f));}
V at(const vector<Pixel>& image,const Patch& bed,V p,int w){
    float s=bed.u(p.x)*w-.5f,t=(bed.index+bed.v(p.z))*w-.5f;
    int x=int(s),y=int(t);
    float u=s-x,v=t-y;
    int i=y*w+x;
    require(x>=0&&x<w-1&&y>=bed.index*w&&y<(bed.index+1)*w-1,"Bad lookup");
    auto a=raw(image[i])*(1-u)+raw(image[i+1])*u;
    auto b=raw(image[i+w])*(1-u)+raw(image[i+w+1])*u;
    return linear(a*(1-v)+b*v);
}
vector<Pixel> illuminate(const vector<V>& field,const fs::path& out,const string& id){
    vector<V> data(W*H);
    vector<Byte> valid(W*H);
    int reused=0;
    fs::create_directories(out/"blocks");
    for(int j=0;j<W*H;j+=blocks){
        checkPause(out);
        Head head{};
        memcpy(head.id,id.data(),64);
        head.level=130;head.width=W;head.height=H;head.first=j;head.count=blocks;head.selection=S;
        vector<Cell> cells(blocks);
        auto path=out/"blocks"/(to_string(j)+".bin");
        if(restore(path,head,cells))reused+=blocks;
        else{
            parallel(blocks,[&](int k){
                const int i=j+k;
                Surface s;
                if(!patch[i/(W*W)].sample(i%W,i/W%W,s))return;
                cells[k].depth=s.p.y;
                cells[k].value.rgb=evaluate(s,field,i+24042907,S);
            });
            commit(path,head,cells);
        }
        for(int k=0;k<blocks;k++){
            data[j+k]=cells[k].value.rgb;
            valid[j+k]=cells[k].depth>0;
        }
        if(j%(blocks*4)==blocks*3)fprintf(stderr,"Bedding %d/%d reused %d at %.2fs\n",j+blocks,W*H,reused,elapsed());
    }
    // A short guard band for the bilinear footprint at either outer lip.
    int samples=count(valid.begin(),valid.end(),1);
    require(samples>380000&&samples<390000,"Invalid support size");
    vector<Pixel> image(W*H);
    for(int i=0;i<W*H;i++)image[i]=pixel(data[i]);
    for(int pass=0;pass<5;pass++){
        auto last=valid;
        for(int i=W+1;i<W*(H-1)-1;i++){
            if(last[i]||i%W==0||i%W==W-1)continue;
            for(int n:{i-1,i+1,i-W,i+W})if(last[n]){
                image[i]=image[n];valid[i]=1;break;
            }
        }
    }
    fprintf(stderr,"Integrated %d texel centres in 2 patches\n",samples);
    return image;
}
struct Pose {const char *name;int side;V from,aim;float degrees;};
const Pose views[]={
    {"sunlit",0,{.378f,1.332f,-1.758f},{.392f,1.256f,-1.79f},29},
    {"pot_rim",0,{.340f,1.316f,-1.801f},{.357f,1.256f,-1.795f},27},
    {"leaf_litter",0,{.403f,1.314f,-1.843f},{.402f,1.257f,-1.82f},31},
    {"shelf",1,{-1.519f,1.069f,-.056f},{-1.554f,.957f,-.113f},34},
    {"under_stem",1,{-1.546f,1.035f,-.105f},{-1.587f,.958f,-.084f},29},
    {"dark_rim",1,{-1.552f,1.016f,-.151f},{-1.582f,.956f,-.146f},36}
};
struct Trial {
    int view,j;
    bool ground;
    Surface s;
    V interpolated,source,coarse,full,a,b;
};
void score(const vector<V>& field,const vector<Pixel>& image,const fs::path& out){
    constexpr int w=W/2;
    vector<Pixel> half(w*w*2);
    for(int i=0;i<(int)half.size();i++){
        int j=2*(i%w)+W*2*(i/w);
        for(int c=0;c<3;c++)half[i][c]=(image[j][c]+image[j+1][c]+image[j+W][c]+image[j+W+1][c]+2)/4;
    }
    vector<Trial> trials;
    vector<Pixel> source;
    for(int k=0;k<2;k++){
        auto& p=patch[k];
        ifstream in(out/("grit"+to_string(k)+".bin"),ios::binary);
        const int start=source.size(),n=p.end-p.first;
        source.resize(start+n);
        require(in.read(reinterpret_cast<char*>(&source[start]),3*n).good()&&in.peek()==EOF,"Candidate size");
    }
    constexpr int X=32,Y=20;
    int counts[2]{};
    for(int k=0;k<int(sizeof(views)/sizeof(Pose));k++){
        const auto& v=views[k];auto& bed=patch[v.side];
        V dir=unit(v.aim-v.from),u=unit(cross(dir,V{0,1,0})),z=cross(u,dir);
        float f=tanf(v.degrees*pi/360);
        for(int j=0;j<X*Y;j++){
            const int seed=13241397+k*X*Y+j;
            V d=unit(dir+u*((2*(j%X+scramble(seed))/X-1)*f*X/Y)
                       +z*((1-2*(j/X+scramble(seed+5182))/Y)*f));
            Hit h=ray<false>(v.from,d,.35f);
            if(h.i<0)continue;
            const auto& t=tris[h.i];
            if(t.a<bed.first+225||t.a>=bed.end)continue;
            auto mix=[&](auto get){return get(t.a)*(1-h.u-h.v)+get(t.b)*h.u+get(t.c)*h.v;};
            V n=unit(mix([](int i){return N[i];}));
            if(dot(n,d)>-.025f)continue;
            V p=mix([](int i){return P[i];});
            if(hypotf(p.x-bed.origin.x,p.z-bed.origin.z)>bed.scale*.0478f)continue;
            bool ground=bed.top(t.a)&&bed.top(t.b)&&bed.top(t.c);
            if(!ground&&min({t.a,t.b,t.c})<bed.first+3250)continue;
            V q=mix([&](int i){return field[i];});
            V r=mix([&](int i){
                const int start=v.side?patch[0].end-patch[0].first:0;
                return linear(raw(source[start+i-bed.first]));
            });
            V a=ground?at(half,bed,p,w):q,b=ground?at(image,bed,p,W):q;
            trials.push_back({k,j,ground,{p+n*.000012f,n},q,r,a,b});
            counts[v.side]++;
        }
    }
    require(counts[0]>350&&counts[1]>350,"Insufficient visible samples");
    parallel(trials.size(),[&](int j){
        auto& o=trials[j];int seed=27651079+o.view*X*Y+o.j;
        o.a=evaluate(o.s,field,seed,2048);
        o.b=evaluate(o.s,field,seed+5837191,2048);
    });
    ofstream csv(out/"validation.csv");
    csv<<"view,pot,part,pixel,base_r,base_g,base_b,point_r,point_g,point_b,half_r,half_g,half_b,full_r,full_g,full_b,a_r,a_g,a_b,b_r,b_g,b_b\n";
    csv<<setprecision(9);
    for(const auto& t:trials){
        const auto& v=views[t.view];
        csv<<v.name<<','<<(v.side?"pilea":"pothos")<<','<<(t.ground?"soil":"grit")<<','<<t.j;
        for(V c:{t.interpolated,t.source,t.coarse,t.full,t.a,t.b})csv<<','<<c.x<<','<<c.y<<','<<c.z;
        csv<<'\n';
    }
    csv.close();require(csv.good(),"validation.csv");
    fprintf(stderr,"Audited %zu points at %.2fs\n",trials.size(),elapsed());
}
void run(const char* path,const char* vertices,const fs::path& out,const string& id){
    require(id.size()==64,"Missing input identity");
    auto field=loadField(path,vertices);
    ifstream ranges(out/"ranges.txt");
    for(int k=0;k<2;k++){
        auto& bed=patch[k];
        bed.index=k;
        bed.origin=k?V{-1.592f,.8255f,-.117f}:V{.376f,1.155f,-1.809f};
        bed.scale=k?1.294f:1;
        require(bool(ranges>>bed.first>>bed.end)&&bed.end>bed.first+3250&&bed.end<=int(P.size()),"Invalid group");
        bed.prepare();
    }
    auto image=illuminate(field,out,id);
    checkPause(out);
    ofstream data(out/"bed.rgb",ios::binary);
    data.write(reinterpret_cast<char*>(image.data()),3*image.size());
    data.close();require(data.good(),"bed.rgb");
    score(field,image,out);
}
}
int main(int argc,char** argv){
    if(argc!=5)return 1;
    try{
        bedding::run(argv[1],argv[2],argv[3],argv[4]);
        return 0;
    }catch(const exception& e){fprintf(stderr,"Soil pass stopped: %s\n",e.what());return 2;}
}
