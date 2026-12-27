// Measure the reflected visibility weight used in the actual shader.
// Rerun after material/scene edits, directed to stdin of testvarnish.cpp.
import {studio} from './studio.mjs';
import assert from 'node:assert/strict';
await studio(async page=>{
  const {rows,stats}=await page.evaluate(async check=>{
    const T=await import('./vendor/three.module.js');
    const {reflectedDesk}=await import('./03/shaders/varnish.js');
    const {illuminateAt}=await import('./03/shaders/radiator.js');
    const {world,film}=lab,r=film.r,st=world.state;
    const targets=[
      [[.165,.815,-1.225],[.15,-1.3337],0],
      [[-.808,.821,-1.245],[-.83,-1.3415],0],
      [[-.347,.877,-.974],[-.401,-1.2087],.073],
      [[-.208,.819,-.978],[-.177,-1.055],-.135],
      [[.124,.813,-1.072],[.13354,-1.14954],-.36],
      [[.32,.963,-1.158],[.1898,-1.3503],.7854],
      [[-.736,.864,-1.298],[-.776,-1.363],.768],
      [[-.166,.954,-1.249],[-.2735,-1.334],1.644],
      [[-.473,1.188,-.672],[-.159,-1.053],-.135],
      [[.24,1.1,-1.059],[.139,-1.147],-.36]
    ];
    const distances=[.26,.55,1.,1.5,2.1,2.8,3.5,4.2,5,6.5,8,10,12.5,15,18,21,25,30,36,42];
    let seed=240613;
    function next(){
      seed=(Math.imul(1664525,seed)+1013904223)>>>0;
      return seed*2**-32;
    }
    if(check){
      targets.length=0;
      for(let i=0;i<24;i++)
        targets.push([[-1.08+1.52*next(),.81+.88*next(),-.92+.63*next()],[-.93+next()*1.26,-1.472+next()*.43],0]);
    }
    const width=check?40:distances.length,height=3;
    const pts=new Float32Array(width*height*4);
    const values=new Float32Array(pts.length);
    const texture=new T.DataTexture(pts,width,height,T.RGBAFormat,T.FloatType);
    const result=new T.WebGLRenderTarget(width,height,{type:T.FloatType,depthBuffer:false});
    const body=reflectedDesk.replace(/return varnishValid\*\(add.*;/,'return vec3(factor,taken,total);');
    if(body===reflectedDesk)throw Error('Missing coverage');
    const material=new T.ShaderMaterial({
      vertexShader:film.present.material.vertexShader,
      uniforms:{...st,locations:{value:texture}},depthWrite:false,depthTest:false,
      fragmentShader:`uniform vec2 areaShift;
      uniform bool travel;
      uniform sampler2D locations;
      ${body}
      void main(){
        vec3 q=texelFetch(locations,ivec2(gl_FragCoord.xy),0).xyz;
        vec3 p=vec3(q.x,.77,q.y);
        vec3 value=nearby(p,vec3(0.,1.,0.),normalize(localEye-p),vec3(.04),q.z,vec3(.0));
        gl_FragColor=vec4(value,1.);
      }`
    });
    const shape=new T.Mesh(film.present.geometry,material);
    const camera=world.camera;
    st.travel.value=false;
    const rows=[],stats=[];
    for(const [index,[eye,base,angle]] of targets.entries()){
      const u=Math.sin(angle),v=Math.cos(angle);
      camera.position.set(...eye);
      camera.lookAt(base[0]+u*.016,.77,base[1]+v*.016);
      camera.fov=49;camera.aspect=1.6;camera.updateProjectionMatrix();
      world.visibility();
      stats.push({...world.varnish.stats,amount:st.varnishValid.value});
      for(let y=0;y<3;y++)for(let x=0;x<width;x++){
        if(check){
          const p=new T.Vector3();
          for(let trial=0;;trial++){
            if(trial>3000)throw Error('Invalid bench angle');
            p.set(-1.003+1.425*next(),.77,-1.68+.722*next());
            const q=p.clone().project(camera);
            if(Math.max(Math.abs(q.x),Math.abs(q.y),Math.abs(q.z))<=1.)break;
          }
          pts.set([p.x,p.z,[.218,.362,.495][y],0],4*(x+y*width));
          continue;
        }
        const d=distances[x]*.001;
        pts.set([base[0]+d*u,base[1]+d*v,[.218,.362,.495][y],0],4*(x+y*width));
      }
      texture.needsUpdate=true;
      const sums=new Float64Array(pts.length);
      for(let i=0;i<24;i++){
        st.areaShift.value.set(...illuminateAt(i));
        r.setRenderTarget(result);r.render(shape,film.eye);
        r.readRenderTargetPixels(result,0,0,width,height,values);
        for(let j=0;j<pts.length;j++)sums[j]+=values[j]/24;
      }
      for(let j=0;j<pts.length;j+=4)rows.push([check?10+index:index,...eye,...pts.slice(j,j+3),sums[j]]);
    }
    return {rows,stats};
  },process.argv.includes('--check'));
  assert.ok(stats.every(s=>s.amount>.99));
  assert.ok(rows.every(q=>Number.isFinite(q[7])&&q[7]>=0&&q[7]<1.00001));
  for(const row of rows)console.log(row.join(' '));
},896,560);
