// Paired rays through the old and new scenes, in separate processes.
// These charts test the fixed exterior assumption. Level 4 is a positive
// control, where the lighting *should* change when the temples move.
#define TRIAL_HELPERS
#include "retake.cpp"
#include <fstream>
#include <iomanip>

struct Sample{
    int id=0,x=0,y=0,valid=0;
    Pair a,b;
};
struct Rect{
    int level,W,H,x,y,w,h,n;
    const char* name;
};
void measure(const Rect& r,int key,const vector<V>& field,ostream& out){
    vector<Sample> points(r.n*r.n);
    parallel(points.size(),[&](int j){
        auto& q=points[j];
        const int seed=3214781+10019*key+j;
        q.id=j;
        q.x=r.x+int(r.w*((j%r.n+scramble(seed))/r.n));
        q.y=r.y+int(r.h*((j/r.n+scramble(seed+18767))/r.n));
        int i=q.x+q.y*r.W;
        Surface s;
        bool rim=false;float depth=-1;
        if(!receiver(r.level,r.W,r.H,i,s,depth,rim))abort();
        if(r.level==3){
            // Avoid the closed book and the lip of the desktop itself.
            V p=rotateXZ(s.p.x+.831f,s.p.z+1.136f,-.158f);
            if(p.x>-.089f&&p.x<.084f&&fabsf(p.z)<.110f)return;
            if(s.p.x<-.990f||s.p.z>-.971f)return;
        }
        if(r.level==6){
            bool sill=r.y>=1120;
            float x=s.p.x-(sill?.376f:-1.592f),z=s.p.z-(sill?-1.809f:-.117f);
            if(hypotf(x,z)<(sill?.063f:.082f))return;
        }
        // Retain only paired points for which a local, 2 mm vertical
        // segment above the receiver is clear in both scenes.
        if(ray<true>(s.p,s.n,.002f).i>=0)return;
        q.valid=1;
        q.a=integrate(s,field,seed+1099327,r.level,768,rim,0);
        q.b=integrate(s,field,seed+10120961,r.level,768,rim,0);
    });
    for(const auto& p:points){
        out<<r.name<<','<<p.id<<','<<p.x<<','<<p.y<<','<<p.valid;
        for(const auto& q:{p.a,p.b})out<<','<<q.rgb.x<<','<<q.rgb.y<<','<<q.rgb.z<<','<<q.auxiliary;
        out<<'\n';
    }
    out.flush();
    fprintf(stderr,"paired rays: %s\n",r.name);
}
int main(int argc,char** argv){
    if(argc!=4)return 1;
    auto field=loadField(argv[1],argv[2]);
    if(patches.size()!=16||patchW!=1280||patchH!=2496)return 2;
    ofstream out(argv[3]);
    out<<"patch,point,x,y,valid,ar,ag,ab,aa,br,bg,bb,ba\n"<<setprecision(9);
    measure({3,1536,840,43,464,313,336,52,"desk"},1,field,out);
    measure({6,1280,2496,995,1124,184,212,34,"sill"},2,field,out);
    measure({6,1280,2496,34,936,145,168,34,"shelf"},3,field,out);
    measure({4,512,672,22,230,468,284,32,"cover"},4,field,out);
    out.close();
    return out.good()?0:3;
}
