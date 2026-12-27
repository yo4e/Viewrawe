// Writing bureau and Emeralite-style lamp. Joinery dimensions and
// lathe profiles below are in millimetres, converted once at creation.
import * as T from '../vendor/three.module.js';
import { RoundedBoxGeometry } from '../vendor/RoundedBoxGeometry.js';

export function bureau(parent, mat) {
  const mm = .001, v = (x, y, z) => new T.Vector3(x * mm, y * mm, z * mm);
  function place(p, obj, x, y, z) {
    obj.position.set(x * mm, y * mm, z * mm);
    p.add(obj);
    return obj;
  }
  function group(p, x = 0, y = 0, z = 0) {
    return place(p, new T.Group(), x, y, z);
  }
  function mesh(p, m, g, x, y, z) {
    return place(p, new T.Mesh(g, m), x, y, z);
  }
  function box(p, m, x, y, z, w, h, d, r = 1.5, n = 1, pitch = 82) {
    const g = r
      ? new RoundedBoxGeometry(w * mm, h * mm, d * mm, n, Math.min(r, .47*Math.min(w,h,d))*mm)
      : new T.BoxGeometry(w * mm, h * mm, d * mm);
    const obj = mesh(p,m,g,x,y,z);
    obj.userData.pitch = pitch*mm;
    return obj;
  }
  function turn(p, m, x, y, z, profile, n = 28) {
    const curve = profile.map(([r,h]) => new T.Vector2(r * mm, h * mm));
    return mesh(p, m, new T.LatheGeometry(curve, n), x, y, z);
  }
  function ball(p, m, x, y, z, r, n = 12) {
    return mesh(p, m, new T.SphereGeometry(r * mm, n, Math.floor(n * .64)), x, y, z);
  }
  function tube(p, m, path, r, n = 20, sides = 8) {
    const curve = new T.CatmullRomCurve3(path.map(a => v(...a)));
    return mesh(p, m, new T.TubeGeometry(curve, n, r * mm, sides), 0, 0, 0);
  }
  function disk(p, m, x, y, z, r, h, n = 24) {
    return mesh(p, m, new T.CylinderGeometry(r * mm, r * mm, h * mm, n), x, y, z);
  }

  const walnut = mat('wood', 0x89502f, { roughness:.39 });
  const crown = mat('wood', 0x744329, { roughness:.35 });
  const dark = mat('wood', 0x502e21, { roughness:.43 });
  const edge = mat('wood', 0x633621, { roughness:.38 });
  const satin = mat('wood', 0xa4693e, { roughness:.41 });
  const holly = mat('wood', 0xd2a76b);
  const seam = mat('plain', 0x241918);
  const brass = mat('metal', 0xd5a051, { metalness:.83, roughness:.28 });
  const burnished = mat('metal', 0x9c682e, { metalness:.72, roughness:.37 });
  const aged = mat('metal', 0x664122, { metalness:.66, roughness:.47 });
  const chased = mat('metal', 0xe6b96c, { metalness:.88, roughness:.22 });
  const ivory = mat('paper', 0xe4d3b0);
  const paper = mat('paper', 0xf1e5c9);
  const kraft = mat('paper', 0xbc8958);
  const buckram = mat('cloth', 0xb78a45);
  const maroon = mat('leather', 0x79372c);
  const spruce = mat('leather', 0x26443f);
  const burgundy = mat('leather', 0x542c27);
  const blue = mat('cloth', 0x394856);
  const bookcloth = mat('cloth', 0xc1ac8c);

  const desk = group(parent);
  desk.name = 'Bureau';
  const carcass = group(desk);
  const back = group(desk, -290, 770, -1558);
  const lamp = group(desk, -830, 770, -1420);
  lamp.name = 'Banker';

  // Bullnose top with a thin crossband and two flush lines of stringing.
  box(carcass, walnut, -290, 756, -1340, 1460, 28, 800, 6, 2, 16);
  box(carcass, dark, -290, 741, -1340, 1448, 5, 790, 2);
  box(carcass, crown, -290, 735, -1340, 1438, 9, 782, 4, 2);
  box(carcass, edge, -290, 724, -1340, 1418, 15, 757, 3);
  box(carcass, dark, -290, 715, -1340, 1424, 6, 762, 2);
  for (const [m, off, w] of [[dark, 21, 4], [holly, 21, 1.6], [dark, 26, 1]]) {
    const h = m === holly ? 770.25 : 770.12;
    for (const s of [-1, 1]) {
      box(carcass, m, -290, h - .6, -1340+s*(400-off), 1460-2*off+w, 1.2, w, 0);
      box(carcass, m, -290+s*(730-off), h - .6, -1340, w, 1.2, 800-2*off-w, 0);
    }
  }

  // One open return, two turned and tapered legs.
  for (const z of [-1657,-1023]) {
    const x = -945;
    turn(carcass, crown, x, 0, z, [
      [0,0],[23,0],[25,3],[25,10],[22,13],[22,19],[25,22],[27,27],[27,33],
      [25,36],[21,40],[18,48],[17,56],[17,67],[19,72],[23,76],[24,81],[24,96],
      [23,100],[19,104],[18,110],[19,124],[27,425],[28,442],[31,445],[31,452],
      [28,456],[28,462],[30,465],[33,474],[34,485],[32,494],[26,503],[21,513],
      [20,525],[22,533],[30,541],[30,546],[32,549],[35,557],[35,568],[33,575],
      [31,578],[31,585],[35,588],[35,596],[0,596]
    ]);
    turn(carcass, burnished, x, 0, z, [[23,0],[25,1],[26,3],[26,10],[25,13],[21,14]]);
    turn(carcass, brass, x, 0, z, [[29,447],[31.6,448],[31.6,451],[29,452]]);
    box(carcass, crown, x, 655, z, 80, 120, 80, 3);
    box(carcass, edge, x, 595, z, 84, 10, 84, 3);
    box(carcass, dark, x, 704, z, 83, 8, 83, 2);
  }
  box(carcass, crown, -945, 90, -1340, 31, 34, 622, 6, 2);
  box(carcass, edge, -944, 657, -1340, 45, 105, 610, 3);
  box(carcass, dark, -944, 606, -1340, 51, 9, 610, 3);
  box(carcass, dark, -472, 570, -1665, 885, 285, 37, 3);
  box(carcass, crown, -472, 438, -1665, 890, 28, 48, 4);
  box(carcass, crown, -472, 87, -1657, 921, 43, 33, 5);
  box(carcass, edge, -480, 655, -1340, 853, 113, 676, 2);
  box(carcass, dark, -480, 600, -1340, 864, 9, 712, 3);

  // Right pedestal, recessed fielded panels and ogee plinth.
  const cx = 178;
  for (const x of [-1,1]) {
    for (const z of [-1030,-1652]) {
      turn(carcass, dark, cx+179*x, 0, z, [
        [0,0],[28,0],[30,4],[30,11],[27,13],[30,16],[35,20],[39,27],
        [39,35],[36,42],[30,46],[31,52],[0,52]
      ], 20);
    }
    const side = cx+x*214;
    box(carcass, crown, side, 391, -1340, 22, 633, 701, 2);
    box(carcass, walnut, side+x*12, 391, -1340, 12, 516, 575, 5);
    for (const z of [-1010,-1670]) {
      box(carcass, edge, side+x*7, 392, z, 31, 640, 50, 3);
      box(carcass, dark, side+x*6, 392, z < -1340 ? z+36 : z-36, 30, 544, 12, 4);
    }
    for (const y of [105,676]) {
      box(carcass, crown, side+x*6, y, -1340, 31, 43, 611, 2);
    }
  }
  box(carcass, dark, cx, 392, -1340, 420, 636, 680);
  box(carcass, edge, cx, 57, -1340, 484, 22, 737, 5);
  box(carcass, crown, cx, 73, -1340, 472, 12, 723, 4);
  box(carcass, dark, cx, 81, -1340, 477, 6, 728, 3);

  // Escutcheons, screws and hanging bail handles.
  function handle(p, x, y, z) {
    const pull = group(p, x, y, z);
    for (const s of [-1,1]) {
      const a = s*39;
      turn(pull, burnished, a, 0, 0, [
        [0,-1],[12,-1],[12.5,1],[11,2],[8,2],[7,4],[5,6],[4.5,12],[0,12]
      ], 18).rotation.x = Math.PI/2;
      ball(pull, brass, a, 0, 13, 5.6);
      disk(pull, chased, a, 0, 18, 2.3, 1, 12).rotation.x = Math.PI/2;
      box(pull, aged, a, 0, 18.58, 3.2, .5, .3, 0).rotation.z = .4*s;
    }
    tube(pull, brass, [
      [-39,0,13],[-39,-9,15],[-32,-20,19],[-19,-24,20],[0,-25,20],
      [19,-24,20],[32,-20,19],[39,-9,15],[39,0,13]
    ], 3.15, 28, 10);
    turn(pull, burnished, 0, -25, 20, [
      [2.7,-23],[4.1,-21],[4.1,-18],[3.8,-16],[4.8,-8],[5,0],
      [4.8,8],[3.8,16],[4.1,18],[4.1,21],[2.7,23]
    ], 12).rotation.z = Math.PI/2;
  }
  function keyway(p, x, y, z) {
    disk(p, brass, x, y, z, 11, 1.8).rotation.x = Math.PI/2;
    disk(p, seam, x, y+2, z+1, 2.4, .7, 14).rotation.x = Math.PI/2;
    box(p, seam, x, y-2, z+1, 2.3, 8, .6, 0);
  }
  function drawer(x, y, width, height, center) {
    const face = group(carcass, x, y, -984);
    box(face, seam, 0, 0, -11, width+4, height+4, 12, 0);
    box(face, crown, 0, 0, 3, width, height, 21, 2.5);
    box(face, walnut, 0, 0, 13, width-19, height-19, 9, 4, 2);
    for (const s of [-1,1]) {
      box(face, satin, 0, s*(height/2-17), 17.5, width-32, 1.6, .45, 0);
      box(face, satin, s*(width/2-17), 0, 17.5, 1.6, height-36, .45, 0);
    }
    if (center) {
      for (const s of [-1,1]) handle(face, s*264, 12, 17);
      keyway(face, 0, 0, 18);
    } else {
      handle(face, 0, 8, 17);
      if (height < 120) keyway(face, 0, 28, 18);
    }
  }
  drawer(-481, 656, 829, 96, true);
  for (const [y,h] of [[181,181],[360,153],[517,135],[652,111]]) {
    drawer(cx, y, 399, h, false);
    box(carcass, edge, cx, y-h/2-6, -993, 423, 9, 21, 1);
  }

  // Pigeonholes. Keep these shallow so the screen can tilt back under
  // the sill. The low return on the cubbies conceals the end grain.
  box(back, dark, 0, 143, -156, 1338, 277, 13, 1, 1, 50);
  box(back, crown, 0, 6, -80, 1364, 12, 165, 2);
  for (const x of [-665,-350,-89,173,377,665]) {
    box(back, edge, x, 146, -78, Math.abs(x) > 650 ? 20 : 12, 270, 154, 2, 1, 53);
  }
  box(back, crown, 0, 283, -80, 1352, 14, 160, 2);
  box(back, dark, 0, 291, -79, 1364, 6, 168, 2);
  box(back, walnut, 0, 300, -79, 1376, 13, 172, 4, 2);
  for (const a of [100,188]) box(back, walnut, -505.5, a, -77, 299, 10, 150, 2);
  box(back, walnut, -88, 85, -77, 515, 12, 150, 2);

  // One locally drawn atlas for the paper slips and gilt titles.
  function lettering() {
    if (typeof document === 'undefined') return new T.Texture();
    const canvas = document.createElement('canvas');
    canvas.width = 1024; canvas.height = 512;
    const ctx = canvas.getContext('2d');
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const titles = ['Maps','Letters','FLORA','FUNGI','AVES','ATLAS','RIVERS','MOSS','TREES'];
    for (let i=0; i<titles.length; ++i) {
      ctx.save();
      ctx.translate(i%4*256, Math.floor(i/4)*128);
      const slip = i<2, ink = slip ? '#443322' : '#ebc877';
      ctx.fillStyle = slip ? '#e9d2a8' : ['#362418','#612516','#20332e','#273440'][i%4];
      ctx.fillRect(0,0,256,128);
      ctx.strokeStyle = ctx.fillStyle = ink;
      ctx.lineWidth = 1.4;
      ctx.strokeRect(17,12,222,104);
      ctx.font = slip ? 'italic 61px serif' : 'bold 40px serif';
      ctx.fillText(titles[i],128,slip ? 68 : 56,201);
      if (!slip) {
        ctx.font = '21px serif';
        ctx.fillText(['I','II','III'][i%3],128,92);
      }
      ctx.restore();
    }
    const pixels = ctx.getImageData(0,0,1024,512);
    let state = 747;
    for (let k=0; k<pixels.data.length; k+=4) {
      state = (Math.imul(1664525,state)+1013904223)>>>0;
      const noise = (state>>>27)-16;
      for(let n=0;n<3;++n)pixels.data[k+n]+=noise;
    }
    ctx.putImageData(pixels,0,0);
    const tex = new T.CanvasTexture(canvas);
    tex.colorSpace = T.SRGBColorSpace;
    tex.anisotropy = 4;
    return tex;
  }
  const embossed = mat('plain',0xffffff,{roughness:.53,map:lettering()});
  function label(p, i, x, y, z, width, height, convex) {
    const g = new T.PlaneGeometry(width*mm,height*mm,convex?16:1);
    const {position:pos,uv} = g.attributes;
    for (let j=0;j<pos.count;++j) {
      const u = uv.getX(j), v = uv.getY(j);
      if (convex) {
        const a = (u-.5)*1.7;
        pos.setX(j,Math.sin(a)*width*mm*.5);
        pos.setZ(j,Math.cos(a)*mm*7.5);
      }
      uv.setXY(j,(i%4+.04+.92*u)/4,1-(Math.floor(i/4)+.95-.9*v)/4);
    }
    g.computeVertexNormals();
    mesh(p,embossed,g,x,y,z);
  }

  // The raised bands, gilt rules and crowned spine remain silhouettes
  // when inspected from the side.
  let slot = 2;
  function volume(x, y, z, w, h, d, binding, tilt = 0, detail = 1) {
    const b = group(back, x, y + (tilt<0 ? -w*.5*Math.sin(tilt) : 0), z);
    b.rotation.z = tilt;
    box(b, detail ? ivory : paper, 0, h/2, -d/2, w-4, h-6, d-9, 1.4, 1, 60);
    for (const s of [-1,1]) {
      box(b, binding, s*(w/2-1.3), h/2, -d/2-2, 2.6, h, d-3, 1.1, 1, 60);
    }
    function rib(m, offset, tall, radius) {
      const arch = new T.CylinderGeometry(w*mm*.5, w*mm*.5, tall*mm, 20, Math.ceil(tall/25), false, -Math.PI/2, Math.PI);
      const roll = mesh(b, m, arch, 0, offset, -5);
      roll.scale.set(1+radius/w, 1, (14+radius)/w);
    }
    rib(binding, h/2, h, 0);
    for (const a of [12, h-12, h-51]) {
      rib(binding, a, 4, 2.7);
      rib(brass, a-4, 1.1, 1);
    }
    if (detail) {
      rib(binding, 46, 4, 2.3);
      rib(brass, 51, 1.1, 1);
      rib(brass, h-20, .7, 1);
      const dy = .49*h;
      for (const shift of [-8,8]) {
        box(b, brass, 0, dy+shift, 2.16, 3.7, 3.7, .6, 0).rotation.z = Math.PI/4;
      }
      box(b, brass, 0, dy, 2.16, 6, 6, .8, 0).rotation.z = Math.PI/4;
      box(b, binding, 0, dy, 2.55, 4, 4, .6, 0).rotation.z = Math.PI/4;
      label(b,slot++,0,h-34,-5,w,21,true);
    }
  }
  volume(405,12,-14,42,232,131,spruce);
  volume(447,12,-5,40,219,139,maroon);
  volume(482,12,-11,26,222,130,buckram,0,0);
  volume(518,12,-21,41,240,123,burgundy);
  volume(575,12,-5,36,221,128,blue,-.287);
  volume(216,12,-12,31,226,135,spruce,-.08,0);
  volume(259,12,-16,43,229,126,buckram,-.08);
  volume(314,12,-13,39,184,124,maroon,-.20);
  volume(-128,109,-12,36,200,116,blue, Math.PI/2, 0);
  volume(-118,144,-22,34,212,115,burgundy, Math.PI/2);

  // A pair of small stationery drawers with brass label pulls.
  for (const x of [-220,42]) {
    box(back, seam, x, 45, -40, 249, 67, 71, 1);
    box(back, walnut, x, 45, -8, 245, 62, 19, 3);
    box(back, burnished, x, 49, 2, 74, 29, 2, 1);
    box(back, aged, x, 51, 3, 60, 20, 1.3, .6);
    label(back,x<0?0:1,x,51,3.9,56,16,false);
    for (const s of [-1,1]) {
      disk(back, brass, x+33*s, 50, 3.5, 1.9, 1, 10).rotation.x = Math.PI/2;
      box(back, aged, x+33*s, 50, 4.1, 2.9, .45, .5, 0).rotation.z = s*.7;
    }
    tube(back, brass, [[x-30,35,1],[x-27,32,6],[x-19,32,9],[x+19,32,9],[x+27,32,6],[x+30,35,1]], 2.6, 17);
  }
  // Correspondence sorted into uneven stacks, with contrasting edges.
  function stack(x, y, z, count, width, depth) {
    for (let i=0; i<count; ++i) {
      const w = width - 35*Math.abs(Math.sin(1.9*i+y));
      const d = depth - 9*Math.sin(3*i+.4*y);
      const m = [ivory, kraft, paper, ivory, paper][(i+y)%5];
      box(back, m, x+Math.sin(i*4)*12, y+2.2+4.4*i, z+i%3*3, w, 4.4, d, .65)
        .rotation.y = .054*Math.cos(i*2.2+y);
    }
  }
  stack(-515,12,-76,11,232,111);
  stack(-494,105,-76,4,245,116);
  stack(-505,193,-72,7,200,105);
  stack(41,91,-76,9,181,115);
  volume(151,145,-11,28,208,115,bookcloth,Math.PI/2,0);

  // Banker's lamp. Two spinnings support a tubular cast harp. All parts
  // share the real pivot axis so the reflector can be pitched as one.
  // Light leaking through the outer green layer fades toward the
  // thicker ends and the top of the shade.
  function transmittance() {
    const data = new Uint8Array(256*128*4);
    for (let j=0;j<128;j++) for (let i=0;i<256;i++) {
      const x = i/128-1, y = j/64-.78;
      const t = Math.min(255, 18 + 235*Math.exp(-4*x**4-3.2*y*y));
      data.set([t,t,t,255],(j*256+i)*4);
    }
    const tex = new T.DataTexture(data,256,128);
    tex.magFilter = tex.minFilter = T.LinearFilter;
    tex.needsUpdate = true;
    return tex;
  }
  const transmission = transmittance();
  const enamel = mat('plain', 0x07472f, {
    roughness:.135, metalness:.09, emissive:0x008247, emissiveIntensity:.58,
    emissiveMap:transmission
  });
  const glassRim = mat('plain', 0x177e53, {
    roughness:.18, emissive:0x11934d, emissiveIntensity:.42
  });
  const opal = mat('plain', 0xfff1cb, {
    roughness:.27, emissive:0xffcf8d, emissiveIntensity:1.25, emissiveMap:transmission
  });
  const filament = mat('plain', 0xfff8de, {
    roughness:.25, emissive:0xffe7ad, emissiveIntensity:5.8
  });
  turn(lamp, aged, 0,0,0, [[0,0],[73,0],[75,2],[75,5],[70,7],[0,7]], 56);
  turn(lamp, brass, 0,0,0, [
    [70,4],[77,4],[78,5],[78,8],[77,10],[75,11],[73,13],[72,17],[70,19],
    [69,19],[67,19],[66,18],[65,18],[63,21],[56,25],[45,29],[32,31],[28,34],
    [26,37],[22,38],[20,38],[20,42],[0,42]
  ], 56);
  turn(lamp, burnished, 0,0,0, [[70,11],[76,11],[76,12],[73,14],[70,15]], 56);
  turn(lamp, chased, 0,0,0, [[50,26],[54,26.5],[54,27.5],[51,28],[50,27]], 56);
  turn(lamp, burnished, 0,0,0, [
    [0,38],[24,38],[25,40],[25,43],[23,45],[18,46],[17,50],[19,53],[20,59],
    [19,66],[15,73],[11,76],[9,81],[9,91],[0,92]
  ], 40);
  disk(lamp, brass, 0, 144, 0, 9.2, 118, 40);
  for (const y of [81, 177]) {
    turn(lamp, chased, 0,y,0, [
      [8,0],[13,0],[14,2],[14,4],[11,6],[11,10],[12,11],[12,13],[10,15],[8,15]
    ], 32);
  }
  turn(lamp, burnished, 0,0,0, [
    [9,190],[14,192],[16,194],[15,199],[12,202],[12,209],[17,215],[19,221],
    [18,229],[13,235],[7,238],[8,241],[7,244],[0,244]
  ], 36);
  for (const s of [-1,1]) {
    tube(lamp, brass, [
      [s*10,222,0],[s*36,222,0],[s*82,221,0],[s*109,225,0],[s*132,241,0],
      [s*144,268,0],[s*145,299,0],[s*145,333,3]
    ], 5.5, 35, 14);
    disk(lamp, burnished, s*145, 314, 2, 7.5, 6);
    disk(lamp, brass, s*137, 333, 3, 12, 22, 30).rotation.z = Math.PI/2;
    turn(lamp, chased, s*145,333,3, [
      [0,-7],[12,-7],[14,-5],[14,2],[12,4],[9,4],[9,9],[7,11],[0,11]
    ], 26).rotation.z = -s*Math.PI/2;
    box(lamp, aged, s*156,333,3,.6,1.7,10,0).rotation.x = .56;
  }

  const shade = group(lamp, 0,333,3);
  shade.rotation.x = -.143;
  // Sections through blown glass. Each forms a flattened oblong with
  // varying taper and round end caps. The two surfaces meet at the rim.
  function shell(m, rows, reverse = false) {
    const pos = [], uv = [], faces = [], n = 96;
    if (rows.length>6) {
      // Interpolate the wall only. The long, flat closing segment
      // would otherwise take the short radius through zero.
      const cap = rows.pop();
      const curve = new T.CatmullRomCurve3(rows.map(v=>new T.Vector3(...v)));
      rows = curve.getPoints(2*rows.length+1).map(v=>v.toArray());
      rows.push(cap);
    }
    for (let j=0; j<rows.length; ++j) {
      const [y, a, b] = rows[j];
      for (let i=0; i<n; ++i) {
        const angle = 2*Math.PI*i/n, cs = Math.cos(angle), sn = Math.sin(angle);
        const x = a*Math.sign(cs)*Math.abs(cs)**.52, z = b*Math.sign(sn)*Math.abs(sn)**.73;
        pos.push(x*mm, y*mm, z*mm);
        uv.push(.5+x/260, (y+48)/110);
        if (!j) continue;
        const k = (j-1)*n+i, l = (j-1)*n+(i+1)%n;
        faces.push(k,k+n,l,l,k+n,l+n);
      }
    }
    if (reverse) faces.reverse();
    const geom = new T.BufferGeometry();
    geom.setAttribute('position', new T.Float32BufferAttribute(pos,3));
    geom.setAttribute('uv', new T.Float32BufferAttribute(uv,2));
    geom.setIndex(faces);
    geom.computeVertexNormals();
    mesh(shade, m, geom, 0,0,0);
  }
  shell(enamel, [
    [-44,129,72],[-41,129,72],[-37,127,70],[-31,126,69],[-24,126,69],
    [-8,127,68],[7,127,66],[19,126,63],[29,124,58],[38,121,51],
    [46,117,43],[52,112,34],[57,107,23],[60,101,12],[61,96,3],[61,0,0]
  ]);
  shell(glassRim, [[-46,122,65],[-47,124,67],[-47,127,70],[-46,128.5,71.5],[-44,129,72]]);
  shell(opal, [
    [-46,122,65],[-44,122,65],[-40,121,64],[-35,120,63],[-24,120,63],
    [0,121,61],[17,120,57],[28,117,52],[39,111,42],[49,103,26],[54,94,9],[55,0,0]
  ], true);
  disk(shade, burnished, 114, 0, 0, 20, 34, 32).rotation.z = Math.PI/2;
  disk(shade, aged, 89, 0, 0, 17, 23, 32).rotation.z = Math.PI/2;
  for (const x of [82,90,98]) disk(shade, brass, x, 0,0,18,3).rotation.z = Math.PI/2;
  turn(shade, filament, 0,0,0, [
    [0,-86],[11,-85],[15,-82],[17,-78],[18,-73],[18,51],[16,57],[11,66],[11,80],[0,80]
  ], 24).rotation.z = -Math.PI/2;

  // Gravity keeps the pull vertical even with the reflector angled up.
  tube(lamp, aged, [[105,319,5],[105,310,16],[105,302,19],[105,298,19]], 4, 8);
  disk(lamp, burnished, 105,232,19,.75,136,8);
  for (let i=0; i<27; ++i) ball(lamp, chased, 105,296-i*5,19,2.09,9);
  turn(lamp, brass,105,139,19, [
    [0,0],[3,1],[5.4,4],[5.8,7],[5,11],[3,15],[3,19],[4,20],[4,23],[1.5,25],[0,25]
  ], 20);

  // Cloth-covered cord clears the outer edge of the desktop.
  const flex = mat('cloth', 0x312a26);
  tube(lamp, flex, [
    [-66,9,-32],[-98,5,-50],[-125,3,-53],[-157,3,-39],[-183,3,-14],[-191,1,-4],
    [-195,-8,0],[-198,-32,6],[-198,-151,12],[-193,-307,9],[-185,-490,-22],
    [-174,-709,-99],[-176,-757,-128],[-176,-766,-159],[-168,-766,-276],
    [-137,-766,-343],[-53,-766,-385],[3,-762,-406],[20,-741,-421],[20,-701,-435]
  ], 3, 165, 8);
  box(lamp, seam,20,-698,-479,83,81,8,3);
  disk(lamp, aged,20,-698,-471,32,12).rotation.x = Math.PI/2;
  disk(lamp, seam,20,-698,-449,19,38).rotation.x = Math.PI/2;
  return desk;
}
