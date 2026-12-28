// Joint quadrature for the particular screen and lens ray paths in this
// camera. Match box-filtered disk transfer on *both* sides of focus.
// Purely offline. No image, material or test camera is used in the fit.
#include <algorithm>
#include <array>
#include <cassert>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <vector>
using namespace std;
namespace {
constexpr int N=48;
constexpr double pi=3.14159265358979323846;
struct V {
    double x=0,y=0,u=0,v=0;
    double dot(const V& a) const {return x*a.x+y*a.y+u*a.u+v*a.v;}
    void add(const V& a,double k){x+=k*a.x;y+=k*a.y;u+=k*a.u;v+=k*a.v;}
};
using Pattern=array<V,N>;
uint32_t seed=19199771;
double next(){seed=seed*1664525+1013904223;return (seed+.5)*0x1p-32;}
double sinc(double x){return abs(x)<1.e-10?1.:sin(x)/x;}
double aperture(double x){return x<1.e-10?1.:2*j1(x)/x;}
struct Band {V direction;double target;array<double,N> weight;};
vector<Band> bands;
void setup(){
    // Radius in pixels. Limit r->infinity isolates the marginal disk.
    const double radii[]={0,.18,-.18,.37,-.37,.61,-.61,1.,-1.,1.63,-1.63,3.,-3.,6.8,-6.8,1.e9};
    const double cost[N]={.65,.66,.55,6.72,1.75,.4,.28,2.7,3.,.11,.13,.56,.08,6.,6.,.4,
        .12,.12,.12,.22,.12,.14,.14,10.,.05,.05,.05,.2,.05,.05,.05,.81,
        .04,.04,.04,.1,.04,.04,.04,.52,.02,.05,.05,.08,.05,.05,.05,8.};
    // Isotropic directions with a different phase per frequency. Weight
    // long wavelengths more, while retaining a broader band for long runs.
    for(double r:radii){
        double b=1./sqrt(1.+3*r*r);
        for(int j=0;j<13;j++){
            const double cycles=.128*pow(1.367,j);
            const double t=2*pi*cycles*b;
            const double phase=next();
            for(int i=0;i<13;i++){
                double angle=pi*(i+phase)/13;
                if(i<2)angle=i*pi*.5;
                V w{t*cos(angle),t*sin(angle),t*r*cos(angle),t*r*sin(angle)};
                double target=sinc(w.x*.5)*sinc(w.y*.5)*aperture(abs(r*t));
                Band band{w,target,{}};
                for(int k=0;k<N;k++){
                    double n=k+1,s=cycles/sqrt(n);
                    double importance=r==0?7.5:r>100.?6.:1.;
                    double roll=1./(1.+pow(s/.49,4));
                    band.weight[k]=(i<2?1.5:1.)*importance*cost[k]*roll/n;
                }
                bands.push_back(band);
            }
        }
    }
}
double gradient(const Pattern& points,Pattern& g){
    double loss=0;
    g={};
    double x[N],y[N],real[N],imag[N];
    for(const auto& band:bands){
        double a=0,b=0;
        for(int j=0;j<N;j++){
            const double t=band.direction.dot(points[j]);
            x[j]=cos(t);y[j]=sin(t);
            a+=x[j]-band.target;b+=y[j];
            const double c=band.weight[j];
            loss+=c*(a*a+b*b);
            real[j]=c*a;imag[j]=c*b;
        }
        a=b=0;
        for(int j=N-1;j>=0;j--){
            a+=real[j];b+=imag[j];
            g[j].add(band.direction,2*(b*x[j]-a*y[j]));
        }
    }
    return loss;
}
void fit(Pattern& p,int steps){
    Pattern first{},second{},g{},best{};
    double record=1.e30;
    for(int i=1;i<=steps;i++){
        // Start with two antithetic pairs in quadrature. Rotating
        // pixel offsets through a right angle to get pupil offsets keeps
        // the projected samples distinct for either sign of defocus.
        p[0]={.162,.162,.314,-.314};
        p[1]={-.162,-.162,-.314,.314};
        p[2]={-.342,.342,.595,.595};
        p[3]={.342,-.342,-.595,-.595};
        double score=gradient(p,g);
        if(score<record){record=score;best=p;}
        const double rate=.000002+.011*(1.+cos(i*pi/steps));
        auto step=[rate](double& x,double& m,double& w,double d){
            m=.88*m+.12*d;w=.986*w+.014*d*d;
            x-=rate*m/(sqrt(w)+1.e-9);
        };
        for(int j=0;j<N;j++){
            V &x=p[j],&m=first[j],&w=second[j],&d=g[j];
            step(x.x,m.x,w.x,d.x);step(x.y,m.y,w.y,d.y);
            step(x.u,m.u,w.u,d.u);step(x.v,m.v,w.v,d.v);
            x.x=clamp(x.x,-.499999,.499999);
            x.y=clamp(x.y,-.499999,.499999);
            const double r=max(1.,hypot(x.u,x.v)*1.000001);
            x.u/=r;x.v/=r;
        }
    }
    fprintf(stderr,"objective %.7f\n",record);
    p=best;
}
}
int main(int argc,char** argv){
    setup();Pattern p;
    seed=argc>1?atoi(argv[1]):3793101;
    for(int i=0;i<N;i++){
        double r=sqrt(next()),a=2*pi*next();
        p[i]={next()-.5,next()-.5,r*cos(a),r*sin(a)};
    }
    fit(p,argc>2?atoi(argv[2]):1150);
    puts("// Generated with 03/tools/sampling.cpp. Unit square offsets and disk coordinates.\nexport const pattern=[");
    for(auto x:p)printf("  [%.8f,%.8f,%.8f,%.8f],\n",x.x,x.y,x.u,x.v);
    puts("];");
}
