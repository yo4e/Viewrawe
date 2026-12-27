// Small orthogonal light maps. The geometry exporter and the browser
// share these plane origins, physical dimensions (mm) and texel bounds.
// A receiver remains valid underneath an opaque occluder at every angle.
export const atlasSize=[1280,1344];
export const patches={
  sill:{rect:[0,1120,1280,224],at:[-150,1155,-1819.195],face:"xz",size:[1504,216]},
  slide: {rect:[0,0,1280,176],at:[-481,656,-966.5],face:'xy',size:[848,116]},
  pedestal:{rect:[0,176,640,944],at:[178,398,-966.5],face:'xy',size:[420,633]},
  pigeonEast:{rect:[640,176,396,136],at:[127,782,-1634],face:'xz',size:[492,164]},
  pigeonWest:{rect:[1036,176,244,136],at:[-795.5,782,-1634],face:'xz',size:[310,164]},
  letterShelf:{rect:[640,312,408,128],at:[-378.5,861,-1634],face:'xz',size:[526,162]},
  letterLo:{rect:[1048,312,232,128],at:[-795.5,875,-1634],face:'xz',size:[310,162]},
  letterHi:{rect:[1048,440,232,128],at:[-795.5,963,-1634],face:'xz',size:[310,162]},
  tags:{rect:[640,440,408,128],at:[-378.5,815.5,-1556],face:'xy',size:[524,152]},
  bookcase1:{rect:[640,568,640,176],at:[-1585,111.5,340],face:'zx',size:[1260,313]},
  bookcase2:{rect:[640,744,640,176],at:[-1585,464.5,340],face:'zx',size:[1260,313]},
  bookcase3:{rect:[640,920,640,200],at:[-1592,825.5,340],face:'zx',size:[1370,344]}
};
const axis={x:[1,0,0],y:[0,1,0],z:[0,0,1]};
export function plane({at,face,size}){
  const [x,y,negative]=face;
  const scale=(a,s)=>axis[a].map(v=>v*s);
  const normal='xyz'.replace(x,'').replace(y,'');
  return [at.map(v=>v*.001),scale(x,size[0]*.001),scale(y,size[1]*.001),scale(normal,negative?-1:1)];
}
export function writePatches(put){
  put(new Uint32Array([...atlasSize,Object.keys(patches).length]));
  for(const patch of Object.values(patches)){
    put(new Uint32Array(patch.rect));
    put(new Float32Array(plane(patch).flat()));
  }
}
const vec=a=>(a.length===2?'vec2(':'vec3(')+a.map(v=>v.toFixed(7)).join(',')+')';

export function receive(s,names){
  if(!names)return;
  let fields='';
  for(const name of names){
    const p=patches[name];
    if(!p)throw Error('No receiver '+name);
    const [at,,,normal]=plane(p),[x,y,w,h]=p.rect;
    const origin=[(x+w*.5)/atlasSize[0],(y+h*.5)/atlasSize[1]],extent=[w/atlasSize[0],h/atlasSize[1]];
    fields+=`
      {
        vec3 boxOffset=vRoom-`+vec(at)+`;
        vec2 planeUV=boxOffset.`+p.face.slice(0,2)+`/`+vec(p.size.map(t=>t*.001))+`;
        float inside=1.-smoothstep(.482,.499,max(abs(planeUV.x),abs(planeUV.y)));
        float faceOn=smoothstep(.892,.997,dot(patchNormal,`+vec(normal)+`));
        float planeHeight=abs(dot(boxOffset,`+vec(normal)+`));
        vec2 target=`+vec(origin)+`+planeUV*`+vec(extent)+`;
        vec3 incident=texture2D(cabinetLight,target).rgb;
        float onPanel=faceOn*inside*(1.-smoothstep(.00013,.00121,planeHeight));
        received=mix(received,4.*incident*incident,receiver*onPanel);
      }
    `;
  }
  s.fragmentShader='uniform sampler2D cabinetLight;\n'+s.fragmentShader
    .replace('vec3 received=vBounce;',`
      vec3 received=vBounce;
      vec3 patchNormal=inverseTransformDirection(geometryNormal,viewMatrix);
    `+fields);
}
