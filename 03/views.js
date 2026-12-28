// Eye and subject in metres, vertical field of view in degrees, then
// an optional optical focus point. Use the larger angle for portrait.
import {views as paper} from '../02/navigation.js';

export const sections={
  "机のまわり":["attic","bureau","pc","keys","hinge","writer"],
  "紙と鉛筆":["pages","tip","cedar","seam","rubber","rubTrail"],
  "午後の珈琲":["cup","coffee","ear","rimEdge","diskWest","lowTop"],
  "灯りと眼鏡":["lamp","green","brass","flora","eye","seal"],
  "椅子と毛布":["reading","throw","loops","edging","tassels","stitched"],
  "窓辺":["window","blue","grains","ivy","backlit","rowan"],
  "書斎のつくり":["shelf","bookbright","fray","lintel","door","knobs"],
};

const card={
  attic:["屋根裏",paper.attic[1],paper.attic[2]],
  bureau:["ライティングビューロー",[-0.259,1.343,-0.459,-0.292,0.895,-1.285,48],[-0.25,1.497,0.13,-0.296,0.98,-1.32,80]],
  pc:["ノートPC",[-0.363,1.136,-0.841,-0.439,0.859,-1.363,34],[-0.336,1.206,-0.76,-0.432,0.864,-1.35,64]],
  keys:angle("キーボード",[-0.481,0.939,-1.205,-0.457,0.783,-1.343,32],51),
  hinge:angle("蝶番とスピーカー",[-0.23,0.85,-1.337,-0.311,0.79,-1.413,27],54),
  writer:angle("書斎椅子",[0.44594,1.146,0.31328,-0.48,0.503,-0.41,44],71),
  pages:["糸綴じのノート",paper.pages[1],paper.pages[2]],
  tip:["鉛筆の先",paper.tip[1],paper.tip[2]],
  cedar:["軸と箔",paper.cedar[1],paper.cedar[2]],
  seam:["綴じ糸",paper.seam[1],paper.seam[2]],
  rubber:["消しゴム",paper.rubber[1],paper.rubber[2]],
  rubTrail:angle("黒鉛と消し屑",[0.108,0.793,-1.116,0.127,0.773,-1.153,30],61),
  cup:angle("コーヒーカップ",[0.166,1.079,-1.215,0.164,0.822,-1.392,28,[0.161,0.85,-1.372]],61),
  coffee:angle("水面の窓",[0.176,0.965,-1.289,0.15,0.85,-1.39,32],57),
  ear:angle("釉薬と持ち手",[0.208,0.894,-1.272,0.191,0.843,-1.364,23],41),
  rimEdge:angle("カップの縁",[0.185,0.912,-1.331,0.173,0.858,-1.356,23],42.55),
  diskWest:["コルクの粒",[0.028,0.807,-1.31,0.108,0.772,-1.34,22],[0.212,0.828,-1.214,0.192,0.772,-1.338,40]],
  lowTop:angle("天板の光沢",[-0.215,0.818,-0.968,-0.441,0.778,-1.386,25],53),
  lamp:angle("読書灯",[-0.532,1.184,-0.985,-0.833,0.99,-1.417,48],63),
  green:angle("緑のガラス",[-0.524,1.235,-1.081,-0.809,1.096,-1.41,30],64),
  brass:angle("真鍮の台座",[-0.714,0.926,-1.275,-0.833,0.809,-1.419,37],57),
  flora:angle("植物図鑑",[-0.748,1.067,-0.947,-0.831,0.789,-1.136,38],64),
  eye:["読書用眼鏡",[-0.795,0.923,-1.087,-0.793,0.81,-1.122,30],[-0.792,0.967,-1.088,-0.813,0.806,-1.127,62]],
  seal:angle("封蝋",[-.786,1.012,-1.56,-.79814,.979,-1.600168,31],65),
  reading:["ひとり掛け",[-0.03195,1.072,0.4114,1.15768,0.535,-0.25674,46],[-0.2,1.22,0.951,1.14,0.501,-0.225,63]],
  throw:angle("毛布の重み",[0.33458,0.959,-0.04694,0.85696,0.552,-0.19866,44],61),
  loops:angle("編み目",[0.5532,0.751,-0.22753,0.73581,0.632,-0.27164,25],43),
  edging:angle("赤い縞",[1.0906,0.541,0.20036,1.05118,0.443,0.14887,29],52),
  tassels:angle("房飾り",[0.21118,0.259,-0.30091,0.61326,0.164,-0.36158,34],57),
  stitched:angle("革の縫い目",[-0.41935,0.522,-0.68757,-0.42609,0.448,-0.61696,26],52),
  window:angle("窓辺",[-0.12,1.595,-0.69,-0.144,1.692,-1.992,53],74),
  blue:angle("青磁の花器",[-0.474,1.327,-1.583,-0.666,1.243,-1.813,37],54),
  grains:angle("麦の穂",[-0.582,1.545,-1.672,-0.664,1.536,-1.8,28],42),
  ivy:angle("ポトス",[0.705,1.572,-1.341,0.328,1.386,-1.733,38],62),
  backlit:angle("葉を透かす光",[-1.443,1.107,0.139,-1.529,1.109,-0.113,40],58),
  rowan:angle("ボタニカルアート",[-0.671,1.491,1.54,-0.967,1.297,2.12,48],54),
  shelf:angle("本棚",[-1.166,0.731,0.42,-1.514,0.651,0.018,46],73),
  bookbright:angle("背表紙",[0.254,0.966,-1.375,0.174,0.921,-1.57,30],54),
  fray:angle("絨毯と床板",[0.124,0.039,1.373,0.151,0.003,1.319,31],60),
  lintel:angle("梁と屋根",[0.311,1.56,-0.98,0.023,2.39,-1.887,54],67),
  door:angle("出入口",[0.014,1.482,0.132,-0.078,1.168,2.077,64],75),
  knobs:angle("ドアノブ",[0.28,1.22,1.52,0.236,0.965,2.061,37],62),
};
function angle(name,a,fov){
  const b=a.slice();b[6]=fov;return [name,a,b];
}

export const short={attic:'全景',bureau:'机上',pages:'ノート',tip:'鉛筆',cup:'珈琲',eye:'眼鏡',lamp:'灯り',reading:'ソファ'};
const quick=Object.fromEntries(Object.keys(short).map(k=>[k,card[k]]));
// Leave the lens close-up intact. A second viewpoint includes the full
// folded frame. Move the portrait camera back so its field can stay below
// the player's 82 degree zoom limit while keeping the ends in view.
const folded=['折り畳んだ眼鏡',
  [-.837,.961,-1.033,-.826,.806,-1.125,32],
  [-.84052,1.0106,-1.00356,-.826,.806,-1.125,76]];
export const views={...quick,...paper,...card,folded};
// Bookmarks to the first study still land on the same subject at /.
export function entryView(key){
  if(key==='sofa')return 'reading';
  if(key==='wool')return 'loops';
  return Object.hasOwn(views,key)?key:null;
}
export function framing(key,aspect){
  const view=views[key],portrait=aspect<.88;
  const pose=view[portrait?2:1];
  if(key!=='folded'||aspect>=1.6)return pose;
  const halfWidth=Math.tan(16*Math.PI/180)*1.6;
  const distance=portrait?1.32:1;
  const result=pose.slice();
  result[6]=Math.min(82,360/Math.PI*Math.atan(halfWidth/(aspect*distance)));
  return result;
}
