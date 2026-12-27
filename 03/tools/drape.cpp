// Settle a static garment over the actual upholstery in millimetres.
//   c++ -std=c++17 -O3 03/tools/drape.cpp -o work/drape
//   work/drape work/contact.dat 03/loom.bin
// The renderer streams stitches independently of this offline solve.
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <stdexcept>
#include <vector>
using namespace std;
struct V{
  double x=0,y=0,z=0;
  double operator[](int i)const{return i==0?x:i==1?y:z;}
  V operator+(V a)const{return {x+a.x,y+a.y,z+a.z};}
  V operator-(V a)const{return {x-a.x,y-a.y,z-a.z};}
  V operator*(double t)const{return {x*t,y*t,z*t};}
  V& operator+=(V a){return *this=*this+a;}
  V& operator-=(V a){return *this=*this-a;}
};
double dot(V a,V b){return a.x*b.x+a.y*b.y+a.z*b.z;}
V cross(V a,V b){return {a.y*b.z-a.z*b.y,a.z*b.x-a.x*b.z,a.x*b.y-a.y*b.x};}
double square(V x){return dot(x,x);}
double length(V x){return sqrt(square(x));}
V unit(V x){return x*(1./max(1e-14,length(x)));}
V low(V a,V b){return {min(a.x,b.x),min(a.y,b.y),min(a.z,b.z)};}
V high(V a,V b){return {max(a.x,b.x),max(a.y,b.y),max(a.z,b.z)};}
struct Tri{
  V a,b,c,n,centre;
  Tri(V x,V y,V z):a(x),b(y),c(z),n(unit(cross(y-x,z-x))),centre((x+y+z)*(1./3)){}
  // Minimise the squared distance in the triangle and on each edge.
  V closest(V p)const{
    V ab=b-a,ac=c-a,bc=c-b,da=p-a,db=p-b;
    V projected=p-n*dot(n,da);
    if(dot(cross(ab,da),n)>=0&&dot(cross(bc,db),n)>=0&&dot(cross(da,ac),n)>=0)
      return projected;
    V x=a+ab*clamp(dot(da,ab)/square(ab),0.,1.);
    V y=a+ac*clamp(dot(da,ac)/square(ac),0.,1.);
    V z=b+bc*clamp(dot(db,bc)/square(bc),0.,1.);
    if(square(p-y)<square(p-x))x=y;
    return square(p-z)<square(p-x)?z:x;
  }
};
struct Tree{V lo,hi;int a,b,left=-1,right=-1;};
struct Touch{V foot,n;double r2;int tri;};
struct Body{
  vector<Tri> tris;
  vector<Tree> tree;
  int build(int a,int b){
    V lo=tris[a].a,hi=lo;
    for(int i=a;i<b;i++){
      auto &t=tris[i];
      lo=low(lo,low(low(t.a,t.b),t.c));hi=high(hi,high(high(t.a,t.b),t.c));
    }
    int id=int(tree.size());
    tree.push_back({lo,hi,a,b});
    if(b-a>6){
      int m=(a+b)/2;
      V w=hi-lo;
      int j=w.y>w.x?1:0;
      if(w.z>w[j])j=2;
      nth_element(tris.begin()+a,tris.begin()+m,tris.begin()+b,[j](const Tri& x,const Tri& y){
        return x.centre[j]<y.centre[j];
      });
      int l=build(a,m),r=build(m,b);
      tree[id].left=l;tree[id].right=r;
    }
    return id;
  }
  double dist(V p,int k)const{
    const auto &cell=tree[k];
    return square(p-high(cell.lo,low(cell.hi,p)));
  }
  void scan(V p,int k,Touch& t)const{
    const auto &cell=tree[k];
    if(cell.left>=0){
      int a=cell.left,b=cell.right;
      double x=dist(p,a),y=dist(p,b);
      if(x>y){swap(x,y);swap(a,b);}
      if(x<t.r2)scan(p,a,t);
      if(y<t.r2)scan(p,b,t);
    }else for(int i=cell.a;i<cell.b;i++){
      V q=tris[i].closest(p);
      double r=square(p-q);
      if(r<t.r2)t={q,tris[i].n,r,i};
    }
  }
  // Use the closest feature's orientation to choose the outward side.
  // A short cached separating plane is enough between broad-phase checks.
  double separation(V p,Touch& t,double range)const{
    t.tri=-1;t.r2=range*range;
    if(dist(p,0)<t.r2)scan(p,0,t);
    if(t.tri<0)return range;
    V off=p-t.foot;
    const double d=(dot(off,t.n)<0?-1.:1.)*sqrt(t.r2);
    if(abs(d)>.00001)t.n=off*(1./d);
    return d;
  }
};

struct Particle{
  V p,rest,speed,prev,n,anchor,last;
  double pin=0;
  double loose=0;
  bool hit=false;
};
struct Span{
  int a,b;
  double rest,soft,lambda=0;
};
struct Bend{
  int a,b,c;double flex;V rest;
};
template<typename T> T get(FILE *f){
  T v;
  if(fread(&v,sizeof(T),1,f)!=1)throw runtime_error("Incomplete garment file");
  return v;
}
V vec(FILE *f){return {get<float>(f),get<float>(f),get<float>(f)};}
int cols,rows,line;
double width,height;
vector<Particle> grid;
vector<Span> links,checkStretch;
vector<Bend> angles;
Body salon;
int idx(int i,int j){return i+j*cols;}
void load(FILE *f){
  cols=get<int>(f);rows=get<int>(f);line=get<int>(f);int n=get<int>(f);
  width=get<float>(f);height=get<float>(f);
  for(int k=0;k<n;k++){
    int np=get<int>(f),nf=get<int>(f);
    vector<V> p;
    for(int i=0;i<np;i++)p.push_back(vec(f));
    for(int j=0;j<nf;j++){
      const int a=get<int>(f),b=get<int>(f),c=get<int>(f);
      salon.tris.emplace_back(p[a],p[b],p[c]);
    }
  }
  salon.build(0,int(salon.tris.size()));
  for(int j=0;j<rows;j++)for(int i=0;i<cols;i++){
    int id=idx(i,j);
    Particle a{};
    a.p=a.rest=vec(f);
    // Static friction at the very crown keeps the ridge of the garment
    // close to its placed position; the tips slide freely under gravity.
    a.pin=exp(-pow((j-line)/8.3,2))*.014;
    grid.push_back(a);
    auto span=[&](int k,double rest,double compliance){
      links.push_back({id,k,rest,compliance});
    };
    if(i)span(id-1,width,.042);
    if(j)span(id-cols,height,.024);
    double diagonal=hypot(width,height);
    if(i&&j)span(id-cols-1,diagonal,1.117);
    if(j&&i+1<cols)span(id-cols+1,diagonal,1.117);
    // Long, unilateral chords propagate tensile strain along groups of
    // stitches. They go slack on bends and cannot force a fold to flatten.
    for(int period:{4,11}){
      if(j>=period)checkStretch.push_back({id,id-cols*period,height*period*1.023,.049});
      if(i>=period)checkStretch.push_back({id,id-period,width*period*1.024,.085});
    }
    auto fold=[&](int adjacent,double stiffness,double memory){
      V turn=grid[id].rest-grid[id-adjacent].rest*2+grid[id-2*adjacent].rest;
      turn=turn*min(memory,1.484/max(.00001,length(turn)));
      angles.push_back({id,id-adjacent,id-2*adjacent,stiffness,turn});
    };
    if(i>1)fold(1,.093,.93+.215*(j>120));
    if(j>1)fold(cols,.093,.442);
  }
}
constexpr double radius=3.016;
inline void push(Particle& a){
  if(square(a.n)<.5)return;
  double d=dot(a.p-a.anchor,a.n);
  if(d<radius){a.p+=a.n*(radius-d);a.hit=true;}
}
void contact(Particle& a,bool exact=false){
  if(!exact&&square(a.p-a.last)<a.loose*a.loose){
    push(a);return;
  }
  a.last=a.p;
  Touch t;
  double d=salon.separation(a.p,t,exact?67.:18.);
  a.loose=clamp(.49*(d-radius),1.19,10.);
  a.n={};
  if(t.tri<0)return;
  a.anchor=t.foot;a.n=t.n;
  push(a);
}
inline void stretch(Span& k,bool unilateral=false){
  V d=grid[k.a].p-grid[k.b].p;
  const double dist=max(.000001,length(d)),C=dist-k.rest;
  if(unilateral&&C<=0)return;
  const double alpha=k.soft*(C<0?1.47:1.);
  const double step=-(C+alpha*k.lambda)/(2+alpha);
  k.lambda+=step;
  V shift=d*(step/dist);
  grid[k.a].p+=shift;grid[k.b].p-=shift;
}
inline void bend(const Bend& k){
  V e=grid[k.a].p-grid[k.b].p*2+grid[k.c].p;
  const V move=(e-k.rest)*k.flex;
  grid[k.a].p-=move;grid[k.b].p+=move*2;grid[k.c].p-=move;
}
// A short-range spatial hash for the two sides of a doubled fold.
// Along an intact patch, adjacent particles are constrained separately.
constexpr int bins=1<<17;
vector<int> head(bins,-1),chain;
vector<array<int,2>> pairs;
inline int hashOf(int x,int y,int z){
  return (uint32_t(x)*3722299u+uint32_t(y)*17153u+uint32_t(z))&(bins-1);
}
void nearby(){
  fill(head.begin(),head.end(),-1);chain.resize(grid.size());pairs.clear();
  for(int k=0;k<int(grid.size());k++){
    V a=grid[k].p*(1./11.16);
    int x=floor(a.x),y=floor(a.y),z=floor(a.z);
    for(int i=x-1;i<=x+1;i++)for(int j=y-1;j<=y+1;j++)for(int l=z-1;l<=z+1;l++){
      for(int q=head[hashOf(i,j,l)];q>=0;q=chain[q]){
        if(abs(k%cols-q%cols)<=1&&abs(k/cols-q/cols)<=1)continue;
        if(square(grid[k].p-grid[q].p)<118.)pairs.push_back({k,q});
      }
    }
    int id=hashOf(x,y,z);chain[k]=head[id];head[id]=k;
  }
}
inline void keepApart(const array<int,2>& pair){
  const int i=pair[0],j=pair[1];
  V d=grid[i].p-grid[j].p;
  const double s=square(d);
  if(s>=64.96)return;
  V off=d*(.455*(8.063/sqrt(max(s,1.e-10))-1));
  grid[i].p+=off;grid[j].p-=off;
}
inline void keepArea(Particle& a,Particle& b,Particle& c){
  V x=b.p-a.p,y=c.p-a.p,n=cross(x,y);
  constexpr double target=7.3*6.16*.767;
  if(square(n)>=target*target)return;
  double d=max(.00001,length(n));
  n=n*(1./d);
  V dx=cross(y,n),dy=cross(n,x);
  double t=(target-d)/(square(dx)+square(dy)+square(dx+dy)+.0001);
  b.p+=dx*t;c.p+=dy*t;a.p-=(dx+dy)*t;
}
void step(int n,int last){
  const double dt=1./242;
  const double portion=clamp((last-n)/63.,.631,1.);
  for(auto &a:grid){
    a.hit=false;
    a.prev=a.p;
    a.speed.y-=9810.*dt*dt*portion;
    a.p+=a.speed;
    a.p+=(a.rest-a.p)*(.00047*portion);
    a.p.x+=(a.rest.x-a.p.x)*a.pin*1.8;
    double side=clamp((a.rest.x+355.)*.008,.0,1.);
    double ratio=min(1.,abs(a.rest.z-168.)/258.);
    a.p.z+=(a.rest.z-a.p.z)*(.00379+a.pin*1.234+.00349*side);
    a.p.x-=.000411*max(0.,a.rest.x+95.)*(.76+.38*ratio);
    contact(a,n==0);
  }
  for(auto &k:links)k.lambda=0;
  for(auto &k:checkStretch)k.lambda=0;
  nearby();
  const int sweeps=17;
  for(int j=0;j<sweeps;j++){
    if(j%2==0)for(auto &k:checkStretch)stretch(k,true);
    if((j+n)%2){
      for(auto &e:angles)bend(e);
      for(auto &e:links)stretch(e);
    }else{
      for(auto it=angles.rbegin();it!=angles.rend();++it)bend(*it);
      for(auto it=links.rbegin();it!=links.rend();++it)stretch(*it);
    }
    for(const auto &pair:pairs)keepApart(pair);
    if(j==4||j==10||j==16){
      for(int i=0;i<int(grid.size())-cols;i++)if((i+1)%cols){
        keepArea(grid[i],grid[i+1],grid[i+cols]);
        keepArea(grid[i+cols+1],grid[i+cols],grid[i+1]);
      }
    }
    for(auto &a:grid)push(a);
  }
  for(auto &a:grid){
    contact(a,n==last);
    a.speed=(a.p-a.prev)*(.829+.129*portion);
    if(a.hit)a.speed=(a.speed-a.n*dot(a.speed,a.n))*.536;
    double s=length(a.speed);
    if(s>7)a.speed=a.speed*(7/s);
  }
}

// Remove small residual strain concentrated at the rim of the arm.
// Check the edges and both diagonals between these particles as well.
// Otherwise a 5 mm welt can slip through a gap between collision points.
// Cached half-space constraints are refreshed during redistribution.
struct Between{
  int a,b;V n,p;
  void enforce()const{
    auto &u=grid[a].p,&v=grid[b].p;
    double gap=dot((u+v)*.5-p,n);
    if(gap<.0){
      const V shift=n*(-gap*.77);
      u+=shift;v+=shift;
    }
  }
};
void relax(){
  vector<Between> edges;
  for(int n=0;n<260;n++){
    if(n%23==0||n==256){
      edges.clear();
      for(auto &e:links){
        V p=(grid[e.a].p+grid[e.b].p)*.5;
        Touch t;
        double d=salon.separation(p,t,radius+.148);
        if(t.tri!=-1&&d<radius+.148)
          edges.push_back({e.a,e.b,t.n,t.foot+t.n*radius});
      }
    }
    if(n%12==0)nearby();
    auto stress=[](const Span& e){
      V dir=grid[e.a].p-grid[e.b].p;
      double d=max(.00001,length(dir));
      double band=e.soft<.1?.046:.214;
      double target=clamp(d,e.rest*(1.-band),e.rest*(1.+band));
      if(d==target)return;
      V adjust=dir*((target-d)/d*(e.soft<.1?.434:.191));
      grid[e.a].p+=adjust;grid[e.b].p-=adjust;
    };
    if(n%2)for(const auto &e:links)stress(e);
    else for(auto it=links.rbegin();it!=links.rend();++it)stress(*it);
    for(const auto &pair:pairs)keepApart(pair);
    for(int i=0;i<int(grid.size())-cols;i++)if((i+1)%cols){
      keepArea(grid[i],grid[i+1],grid[i+cols]);
      keepArea(grid[i+cols+1],grid[i+cols],grid[i+1]);
    }
    for(auto &e:edges)e.enforce();
    for(auto &a:grid){
      a.speed={};
      if(n%20==0||n==259)contact(a,true);
      else push(a);
    }
  }
}
void summary(int frame){
  int contact=0,pierce=0;
  double minimum=1e3,maxSpeed=0;
  vector<double> error;
  for(auto &e:links)if(e.soft<.1){
    error.push_back(abs(length(grid[e.a].p-grid[e.b].p)/e.rest-1));
  }
  sort(error.begin(),error.end());
  for(auto &p:grid){
    maxSpeed=max(maxSpeed,length(p.speed));
    Touch t;
    const double d=salon.separation(p.p,t,50);
    if(d<radius+.615)contact++;
    if(d<0)pierce++;
    minimum=min(minimum,d);
  }
  printf("step %4d, near %5d  inside %4d  min distance %7.3f mm, stretch abs median / p95 / peak %5.1f / %5.1f / %5.1f %%, vmax %6.2f\n",
    frame,contact,pierce,minimum,100*error[error.size()/2],100*error[error.size()*95/100],100*error.back(),maxSpeed);
}
int main(int argc,char **argv){
  if(argc<3)return 1;
  FILE* in=fopen(argv[1],"rb");
  if(!in)throw runtime_error("Cannot open input");
  load(in);fclose(in);
  summary(-1);
  const int last=argc>3?atoi(argv[3]):252;
  for(int i=0;i<=last;i++){
    step(i,last);
    if(i%40==0||i==last)summary(i);
  }
  relax();summary(last+1);
  // Packed rest state, 1/32 mm units in local coordinates.
  FILE* out=fopen(argv[2],"wb");
  if(!out)throw runtime_error("Cannot open output");
  int16_t size[2]={int16_t(cols),int16_t(rows)};
  fwrite(size,2,2,out);
  for(auto &v:grid)for(int d=0;d<3;d++){
    double number=round(32*v.p[d]);
    if(!isfinite(number)||abs(number)>32767)throw runtime_error("Unstable solve");
    const int16_t q=int16_t(number);
    fwrite(&q,2,1,out);
  }
  fclose(out);
}
