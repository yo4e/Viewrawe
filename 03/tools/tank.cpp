// Two sheets of marbled paper. Generate offline in material coordinates,
// in millimetres. The pull-back through each operation is area preserving
// outside a new drop. No pictures or surface scans as inputs.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <cstdint>
#include <cstdlib>
#include <thread>
#include <vector>
using namespace std;
constexpr double tau=6.283185307179586;
struct Point { double x,y; };
struct Drop { double x,y,r2; int ink; };
struct Bath {
    vector<Drop> drops;
    uint32_t state=6079;
    double random(){state=1664525*state+1013904223;return state*0x1p-32;}
    void add(double x,double y,double r,int k){
        drops.push_back({x,y,r*r,k});
    }
    explicit Bath(int key){
        for(int i=0;i<9;i++){
            double x=random()*210-5,y=random()*323-12;
            add(x,y,26+random()*16,(i+4)%6);
        }
        for(int i=0;i<37;i++){
            const double r=6+8*random();
            double x=231*random()-13,y=315*random()-11;
            int k=int(6*random());
            add(x,y,r,k);
            if(i%2==0){
                add(x+random(),y-r*.27,r*.88,3);
                add(x-1.8,y-r*.32,r*.688,(k+1)%3);
            }
        }
        for(int i=0;i<24;i++){
            double x=231*random()-13,y=321*random()-13;
            add(x,y,2.6+4.8*random(),i%6);
        }
        if(key)for(int i=0;i<168;i++){
            double x=240*random()-16,y=331*random()-11;
            double r=1.2+9.2*random();
            if(i%3!=2)add(x,y,r*.37,3);
            add(x+r*.039,y,r,(i%5==3?2:i%5));
        }
    }
    int pigment(Point p) const {
        for(auto it=drops.rbegin();it!=drops.rend();it++){
            double x=p.x-it->x,y=p.y-it->y,d2=x*x+y*y;
            if(d2<=it->r2)return it->ink;
            double scale=sqrt(1-it->r2/d2);
            p={it->x+x*scale,it->y+y*scale};
        }
        double a=hypot(p.x-111,p.y-139)*.071;
        return int(a)%6;
    }
};
// Exponential influence in the transverse distance to a moving tine.
// Include all repeats of a comb, even at the edge of the crop.
double rake(double t,double spacing,double a,double scale){
    double b=t-spacing*floor(t/spacing);
    return a*(exp(-b/scale)+exp(-(spacing-b)/scale))/(1.-exp(-spacing/scale));
}
Point drag(Point p,int key){
    double x=p.x,y=p.y;
    x+=.43*sin(.22*y)+.052*cos(.17*y+x);
    y+=.72*sin(.14*x)+.092*cos(y*.321);
    if(key==0){
        x+=2.1*sin(y*.143);
        y-=rake(x+2.3,17.5,26,3.61);
        y+=rake(x-6.45,17.5,22,3.7);
        x+=rake(y+4,38,29,7.4)-rake(y+23,38,28,6.8);
        y-=rake(x+7,56,33,12)-rake(x-20,56,27,14);
        x+=rake(y+14,66,27,12);
    }else{
        x+=1.12*sin(y*.312)+1.71*sin(y*.071)+.31*sin(y*.648);
        y+=.61*cos(x*.402)+.31*sin(x*.739);
        for(auto c:{Point{168,48},Point{97,142},Point{21,205},Point{181,254},Point{52,47}}){
            double u=x-c.x,v=y-c.y;
            double angle=5.18*exp(-(u*u+v*v)/516.);
            x=c.x+cos(angle)*u-sin(angle)*v;
            y=c.y+sin(angle)*u+cos(angle)*v;
        }
        y-=rake(x+22,55,42,15);
        x+=rake(y-34,65,26,11);
    }
    return {x,y};
}
int main(int argc,char**argv){
    if(argc<2)return 1;
    const int w=argc>2?atoi(argv[2]):1024,h=w*23/16,ss=argc>3?atoi(argv[3]):4;
    if(w<=0||ss<1||ss>16)return 2;
    const int N=2*w*h;
    vector<uint8_t> out(N*3);
    const Bath tank[]={Bath(0),Bath(1)};
    const int palette[2][6]={
        {0x1b363b,0x8a402c,0x3b6263,0xd4b576,0x9c7a4e,0x362227},
        {0x283742,0x753733,0x3e5c7a,0xd1b483,0xa38054,0x293439}
    };
    auto run=[&](int start){
        for(int row=start;row<h;row+=4)for(int i=0;i<w*2;i++){
            int k=i/w;
            int sum[3]={0,0,0};
            for(int y=0;y<ss;y++)for(int x=0;x<ss;x++){
                Point p{(i%w+(x+.5)/ss)*208./w,(row+(y+.5)/ss)*208./w};
                const auto colour=palette[k][tank[k].pigment(drag(p,k))];
                for(int j=0;j<3;j++){
                    int t=(colour>>(16-8*j))&255;
                    sum[j]+=t*t;
                }
            }
            for(int j=0;j<3;j++)out[3*(row*w*2+i)+j]=int(sqrt(double(sum[j]))/ss+.5);
        }
    };
    thread a(run,1),b(run,2),c(run,3);run(0);a.join();b.join();c.join();
    FILE *f=fopen(argv[1],"wb");if(!f)return 2;
    fprintf(f,"P6\n%d %d\n255\n",w*2,h);
    if(fwrite(out.data(),1,out.size(),f)!=out.size())return 3;
    return fclose(f)!=0;
}
