// Reuse the scene, visibility query and actual aperture in light.cpp.
// Compile separately from light.cpp, from the same directory.
#define VIEWRAWE_MEASURE
#include "light.cpp"
#include <cassert>
#include <numeric>
struct Trial {const char* label; V centre,dx,dy,normal;};
vector<Trial> trials={
    {"sill",{-.676,1.155021,-1.819},{.309,0,0},{0,0,.184},{0,1,0}},
    {"pot",{.361,1.155021,-1.819},{.336,0,0},{0,0,.181},{0,1,0}},
    {"desktop",{-.002,.770022,-1.196},{.44,0,0},{0,0,.406},{0,1,0}},
    {"plaster",{1.917,.595,-.392},{0,0,2.417},{0,.428,0},{-1,0,0}},
    {"floor",{.124,.018,1.584},{1.946,0,0},{0,0,.66},{0,1,0}}
};
const int W=59,H=37;
constexpr int points=W*H;
struct Metrics {
    double mean=0,rms=0,l1=0,peak=0;
    int n=0;
    void update(double v,double ref){
        mean+=v;
        double error=fabs(v-ref);
        rms+=error*error;l1+=error;peak=max(peak,error);n++;
    }
    void print(const char* key){
        printf("  %8s %9.5f %9.5f %9.5f %9.5f\n",key,mean/n,sqrt(rms/n),l1/n,peak);
    }
};
int main(int argc,char **argv){
    if(argc<2)return 1;
    const int high=argc>=3?max(32,atoi(argv[2])):2048;
    const int low=argc>=4?max(8,atoi(argv[3])):23;
    if(argc>=6&&string(argv[5])=="alps")sky.load(thinCloud);
    if(argc>=6&&string(argv[5])=="afternoon")sky.load();
    readScene(argv[1]);
    printf("Reference %d, test %d, %d points, 6 shifts per method\n",high,low,points);
    printf("     method      mean     RMSE       MAE    maximum\n");
    for(const auto &t:trials){
        if(argc>=5&&string(argv[4])!="all"&&string(t.label)!=argv[4])continue;
        auto loc=[&](int i){
            return t.centre+t.dx*((i%W+.5f)/W-.5f)+t.dy*((i/W+.5f)/H-.5f);
        };
        vector<float> ref(points);
        parallel(points,[&](int i){
            ref[i]=windowLight(loc(i),t.normal,high,62345+i,Method::Area).y;
        });
        printf("%s\n",t.label);
        Metrics reference;
        for(auto x:ref)reference.update(x,x);
        reference.print("reference");
        for(const auto method:{Method::Old,Method::Angle,Method::Split,Method::Frame,Method::Guided,Method::Adaptive,Method::Portal,Method::Cosine,Method::Production}){
            const int n=6*points;
            const char* key=method==Method::Old?"old":method==Method::Angle?"angle":method==Method::Split?"split":method==Method::Frame?"frame":method==Method::Guided?"guided":method==Method::Adaptive?"adaptive":method==Method::Portal?"portal":method==Method::Cosine?"cosine":"chosen";
            if(!sky.enabled&&method==Method::Production)continue;
            if(sky.enabled&&(method==Method::Adaptive||method==Method::Guided||method==Method::Split))continue;
            vector<float> test(n);
            parallel(n,[&](int i){
                test[i]=windowLight(loc(i%points),t.normal,low,i+8711,method).y;
            });
            Metrics result;
            for(int i=0;i<n;i++)result.update(test[i],ref[i%points]);
            result.print(key);
        }
        fflush(stdout);
    }
}
