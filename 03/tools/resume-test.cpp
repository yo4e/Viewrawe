// Tiny end-to-end test. Compare the 8-row checkpoints with atlas() on
// matching inputs, covering both receiver types, padding and resampling.
// Build via limited.py, pass a NEW scratch directory to the resulting test.
#define main recover_main
#include "resume.cpp"
#undef main
#include <fstream>

string bytes(const fs::path& p){
    ifstream f(p,ios::binary);
    require(f.good(),"Missing output "+p.string());
    return string(istreambuf_iterator<char>(f),{});
}
int main(int argc,char** argv){
    if(argc!=2)return 1;
    fs::path dir=argv[1];
    require(fs::create_directory(dir),"Supply a new directory");
    constexpr int W=49,H=37;
    string id(64,'a');
    vector<V> field;
    auto tri=[&](V p,V e,V f,int material,V n,V energy){
        const int base=P.size();
        tris.push_back({base,base+1,base+2,p,e,f,p+(e+f)*(1.f/3)});
        for(V q:{p,p+e,p+f}){
            P.push_back(q);N.push_back(n);tag.push_back(material);
            field.push_back(energy);rho.push_back({.7f,.6f,.4f});
        }
    };
    tri({-.17f,.785f,-1.34f},{0,0,.35f},{.29f,0,0},Deck,{0,1,0},{.65f,.8f,.7f});
    tri({-.04f,.811f,-1.31f},{.075f,0,0},{0,0,.15f},Room,{0,-1,0},{.15f,.19f,.25f});
    tri({-.139f,.843f,-1.14f},{.088f,0,0},{0,0,.13f},Room,{0,-1,0},{1.3f,.72f,.25f});
    build(0,tris.size());
    patches.push_back({0,0,32,H,{-.097f,.78f,-1.15f},{.132f,0,0},{0,0,.32f},{0,1,0}});
    patches.push_back({32,0,W-32,H,{.068f,.792f,-1.213f},{.12f,0,0},{0,1,0}});
    charts.push_back({Deck,0,0,W,H,0,.25f,.24f,0,.78f,{0,.8f,-1.2f},0});
    for(int level:{6,5}){
        const string name=level==6?"cabinet":"deck";
        fs::path control=dir/(name+"-reference.rgba"),actual=dir/(name+".rgba");
        atlas(level,W,H,512,field,control.c_str());
        solve(field,level,W,H,dir,id);
        require(bytes(actual)==bytes(control),"split solve differs");
        // Interruptions can leave a partial file next to completed ones.
        const auto root=dir/(name+"-blocks");
        fs::path source=root/("pass-"+to_string(8*W)+".bin");
        fs::rename(source,source.string()+".part");
        solve(field,level,W,H,dir,id);
        require(bytes(actual)==bytes(control),"resume differs");
        bool wrong=false;
        try{solve(field,level,W,H,dir,string(64,'b'));}catch(const runtime_error&){wrong=true;}
        require(wrong,"accepted a stale checkpoint");
        auto corrupt=bytes(source);corrupt.back()^=1;
        ofstream(source,ios::binary|ios::trunc).write(corrupt.data(),corrupt.size());
        wrong=false;
        try{solve(field,level,W,H,dir,id);}catch(const runtime_error&){wrong=true;}
        require(wrong,"accepted damaged data");
        printf("PASS %s: %d RGBA bytes and restart match, stale and damaged blocks rejected\n",name.c_str(),W*H*4);
    }
}
