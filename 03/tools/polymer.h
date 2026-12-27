// Surface diffusion in one connected material. Normalised radial profile,
// area-lumped quadrature in mm. Do not transport light to the wrapper.
// A common symmetric normaliser and a retained self-weight leave a
// constant field unchanged and conserve area-weighted flux per channel.
void exchangeFlux(vector<V>& light,Kind kind,const char* name,float scale,float reach,V strength){
    vector<int> points;
    V low{100,100,100},high=low*(-1);
    for(int i=0;i<int(tag.size());i++)if(tag[i]==kind){
        points.push_back(i);low=lo(low,P[i]);high=hi(high,P[i]);
    }
    if(points.empty())return;
    int n=points.size(),base=points.front();
    if(points.back()-base+1!=n){fprintf(stderr,"Separate bodies must not exchange light\n");exit(7);}
    vector<float> area(n),mass(n);
    for(auto &t:tris)if(tag[t.a]==kind){
        V v=cross(t.e,t.f);
        float a=sqrtf(dot(v,v))*(1.e6f/6.f);
        area[t.a-base]+=a;area[t.b-base]+=a;area[t.c-base]+=a;
    }
    constexpr float pi=3.14159265f;
    const V span=(high-low)*(1000.f/reach);
    int dx=int(span.x)+3,dy=int(span.y)+3,dz=int(span.z)+3;
    vector<vector<int>> cell(dx*dy*dz);vector<int> at(n);
    for(int i=0;i<n;i++){
        V x=(P[base+i]-low)*(1000.f/reach);
        int k=1+int(x.x)+dx*(1+int(x.y)+dy*(1+int(x.z)));
        cell[k].push_back(i);at[i]=k;
    }
    // The central disk is integrated explicitly, not sampled at r=0.
    auto neighbours=[&](int i,auto visit){
        for(int z=-1;z<=1;z++)for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){
            for(int j:cell[at[i]+x+dx*(y+dy*z)]){
                if(i==j)continue;
                V d=P[i+base]-P[j+base];
                float q=dot(d,d)*1.e6f;
                if(q>reach*reach||q<=1.e-11f)continue;
                float r=sqrtf(q);
                float a=expf(-r/(3.f*scale));
                visit(j,area[j]*(a+a*a*a)/(8*pi*scale*r));
            }
        }
    };
    parallel(n,[&](int i){
        float a=expf(-sqrtf(area[i]/pi)/(3.f*scale));
        float sum=1.f-.25f*a*a*a-.75f*a;
        neighbours(i,[&](int,float w){sum+=w;});
        mass[i]=sum;
    });
    vector<V> result(n);
    parallel(n,[&](int i){
        V v=light[i+base],exchange;
        neighbours(i,[&](int j,float w){
            exchange=exchange+(light[base+j]-v)*(w/max(mass[i],mass[j]));
        });
        result[i]=v+exchange*strength;
    });
    double flux[3]={},error[3]={};
    for(int i=0;i<n;i++){
        V v=light[i+base];
        for(int c=0;c<3;c++){
            flux[c]+=double(area[i])*v[c];
            error[c]+=double(area[i])*(result[i][c]-v[c]);
            if(!isfinite(result[i][c])||result[i][c]<0)exit(9);
        }
        light[i+base]=result[i];
    }
    double worst=0.;
    for(int i=0;i<3;i++)worst=max(worst,abs(error[i])/max(1.e-9,flux[i]));
    fprintf(stderr,"%s %d vertices, maximum relative flux change %.3g\n",name,n,worst);
    if(worst>1.e-5)exit(9);
}
