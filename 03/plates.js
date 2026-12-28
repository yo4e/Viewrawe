// Index into the real 6 × 7 gallery. Keep this file free of the
// renderer so a visitor can compare the two rooms without WebGL.
// Version keys from tools/edition.py for the 03 comparison captures.
const editions={
  "attic": "c64d7784841ba8",
  "bureau": "47d7944925d313",
  "coffee": "ec95797d627f77",
  "cup": "ac32e92e05fb95",
  "ear": "632e83bb31313a",
  "eye": "3d1498dc123c7a",
  "grains": "dde17da31c0c2b",
  "hinge": "1d85179adc4815",
  "keys": "8bb717acb388c3",
  "knobs": "65eba2870ba453",
  "lamp": "83d0cfa801a505",
  "loops": "cabaf5c43c9f67",
  "pc": "e4f385f0906384",
  "reading": "0b32a2b0d21e4a",
  "rubber": "5cfd776d7fdc53",
  "stitched": "6672fe2b4a6658",
  "tassels": "2871bfe9fd903f",
  "tip": "a990820da5ef10",
  "window": "c664517a93195a"
};
export const plates=[
  ['attic',0,'屋根裏の書斎','窓から入る光をたどると、梁の下の壁から机の足元まで、明るさと色が少しずつ変わります。'],
  ['bureau',1,'机の上','手前の木目と窓の映り込み、奥の棚に差し込む光を見比べてください。'],
  ['cup',12,'コーヒーカップ','口の縁を一周する釉薬と、コルクに落ちる影。カップと持ち手を一続きの面にしました。'],
  ['ear',14,'持ち手の付け根','指が掛かる曲面を伝って、青みのある釉薬がくぼみにたまります。'],
  ['coffee',13,'水面に映る窓','液面は器に沿ってわずかに持ち上がります。縁の近くでは、窓の像と器の内側が入れ替わります。'],
  ['pc',2,'ノートPC','画面の下端とキーの列に注目。液晶からの光がアルミの天板にも届きます。'],
  ['keys',3,'指先の跡','使い込んだキーは指の触れる範囲だけ艶を変えています。刻印の細線やキーの隙間にも注目。'],
  ['hinge',4,'蝶番とスピーカー','ガラスの縁から蝶番へ。小さなスピーカーの穴には、見る方向によって内壁が見えます。'],
  ['tip',7,'鉛筆の先','実験02の紙と鉛筆を引き継ぎました。芯の下の影や、紙に回り込む光の違いを見てください。'],
  ['rubber',10,'消しゴム','紙のスリーブと丸く減った角。黒鉛が擦れた跡と、机に残った小さな消し屑を探してください。'],
  ['lamp',18,'緑の読書灯','光を透かす緑のシェードと真鍮の台座。机の上から棚の紙束へ光が広がります。'],
  ['eye',22,'読書用の眼鏡','丸いレンズを通して見る植物図鑑。枠の内と外で、表紙の箔や窓の像がどうずれるでしょうか。'],
  ['reading',24,'ひとり掛けの椅子','肘掛けに沿う毛布の重みと座面の沈み。背もたれではボタンに向かって布が引かれます。'],
  ['loops',26,'毛布の編み目','糸同士の上下関係に沿って小さな影が重なります。近づくと編み目から毛羽がほどけて見えます。'],
  ['tassels',28,'毛布の房','毛布の端から下がる束を一本ずつたどると、結び目とひねりが見えます。'],
  ['stitched',29,'革の縫い目','書斎椅子の座面を横から。縫い糸が革の中へ沈む場所を見比べてください。'],
  ['window',30,'窓辺','ガラスを横切る桟、留め具、反対側の窓の映り込み。遠景には同じ全周写真を使い、方角と投影を変えました。'],
  ['grains',32,'麦の穂','窓の逆光に透ける一粒ずつの薄い殻と、そこから伸びる細い芒を見比べてください。'],
  ['knobs',41,'扉の真鍮','取っ手のふくらみ、鍵穴の奥、木枠に沿って折れ曲がる光。閉じた扉を室内側から見ています。']
];

// Only resolve known view identifiers. A URL can never supply a file path.
export function resolveView(url){
  const requested=url.searchParams.get('view')||url.hash.slice(1);
  return Math.max(0,plates.findIndex(p=>p[0]===requested));
}
export function destination(index){
  const i=(index%plates.length+plates.length)%plates.length;
  const [key,slot,title,note]=plates[i];
  return {i,key,slot,title,note,compare:'?view='+key,enter:'./?view='+key,
    images:['02','03'].map(version=>'../docs/plates-03/'+version+'/'+key+'.webp'+
      (version==='03'?'?v='+editions[key]:''))};
}
export function splitAt(percent){
  const x=Math.max(0,Math.min(100,Math.round(percent)));
  const label=x===0?'実験03のみ':x===100?'実験02のみ':'左の実験02が'+x+'%、右の実験03が'+(100-x)+'%';
  return {x,label,mode:x===0||x===100?x:50};
}

// The previous view can finish loading after the next one. Keep each
// pair together and ignore stale results, including failed decodes.
export function pairLoader(read,display,failed){
  let serial=0,pending=null;
  return async item=>{
    const version=++serial;
    if(pending)pending.abort();
    const current=pending=new AbortController();
    try{
      const pair=await Promise.all(item.images.map((url,i)=>read(url,i,item,current.signal)));
      if(version===serial)display(pair,item);
    }catch(error){
      current.abort();
      if(version===serial)failed(item,error);
    }finally{
      if(version===serial)pending=null;
    }
  };
}
