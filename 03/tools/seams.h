// A complete UV sweep frequently has two copies of one geometric point.
// Keep both UVs for rasterisation. Share a single ring of neighbours when
// filtering radiance and emitter visibility across that point.
#include <array>
struct Seam {
    int start,count;
};
struct Continuity {
    vector<Seam> spans;
    vector<int> indices;
    void collect(int base,int size){
        struct Point {array<int,6> code;int i;};
        vector<Point> list(size);
        for(int j=0;j<size;j++){
            int i=j+base;
            Point &p=list[j];p.i=i;
            for(int k=0;k<3;k++){
                p.code[k]=int(roundf(P[i][k]*1.e7f));
                p.code[3+k]=int(roundf(N[i][k]*1.e5f));
            }
        }
        sort(list.begin(),list.end(),[](const Point& a,const Point& b){
            return a.code!=b.code?a.code<b.code:a.i<b.i;
        });
        for(int i=0,j;i<size;i=j){
            j=i+1;
            while(j<size&&list[i].code==list[j].code)j++;
            if(j<i+2)continue;
            spans.push_back({int(indices.size()),j-i});
            for(int k=i;k<j;k++)indices.push_back(list[k].i);
        }
    }
    void average(vector<V>& values)const{
        for(Seam c:spans){
            const int *id=indices.data()+c.start;
            V a{};
            for(int k=0;k<c.count;k++)a=a+values[id[k]];
            a=a*(1.f/c.count);
            for(int k=0;k<c.count;k++)values[id[k]]=a;
        }
    }
    void pool(vector<V>& sums,vector<float>& weights)const{
        for(Seam c:spans){
            const int *id=indices.data()+c.start;
            V a{};float w=0;
            for(int k=0;k<c.count;k++){a=a+sums[id[k]];w+=weights[id[k]];}
            for(int k=0;k<c.count;k++){sums[id[k]]=a;weights[id[k]]=w;}
        }
    }
};
Continuity seams;
