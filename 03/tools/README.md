# 実験03の照明
作業用のシーンと実行ファイルは公開ツリーの外に置く。実験02と同じ位置で頂点を展開し、03で追加した部分に小物用の精度を指定する。形を変えた後は頂点の順序が変わり得るため再計算する。

## 01 カップの接合試作を復元する場合

このチェックポイントの光は暫定値。以下は当時の手順。03のディレクトリを含むリポジトリのルートで行う。

```sh
mkdir -p work 03/light
node 03/tools/joins.mjs
node 03/tools/export.mjs work/scene.dat
clang++ -O3 -std=c++17 -pthread 02/tools/light.cpp -o work/light
work/light work/scene.dat 03/light/vertices.bin 28
npm run serve
```

[液面](../../docs/plates-03/stages/01-brew.webp) と [付け根](../../docs/plates-03/stages/01-handle.webp) は Chrome の WebGL 2 出力。1000 × 625、静止 24 サンプル。視点はそれぞれ coffee と ear。02 の机中央とノートの照明データ、鏡面用の環境データを仮に共用した。

## 02 面積を持つランプと天板全体の試作

03 用の計算器に移行した。光のファイルは頂点ごとの RGB に電球の可視率を加えた4バイト。机の天板と本の表紙を追加した。試作時のサンプル数は10。薄い影の位置を判定するための [眼鏡](../../docs/plates-03/stages/02-cover.webp) と [台座](../../docs/plates-03/stages/02-lamp.webp) で、モデルはこの時点では02のまま。試作の復元には Python と Pillow も必要。

```sh
mkdir -p work 03/light
node 03/tools/export.mjs work/scene.dat
clang++ -O3 -std=c++17 -pthread 03/tools/light.cpp -o work/light
work/light work/scene.dat 03/light/vertices.bin 10 work/desk.rgb work/book.rgb work/point.rgb work/wide.rgb work/cover.rgb
python3 03/tools/fields.py work 03/light
```

## 03 ノートPCの試作

[キーボード](../../docs/plates-03/stages/03-keys.webp) と [側面の端子](../../docs/plates-03/stages/03-ports.webp) は初回の照明確認後、筐体に溝を切り直し、PCの受光面も計算した結果。再計算では上の手順で最後にもう一つ引数 `work/deck.rgba` を付ける。PC専用の再試験は最後の二引数を `work/deck.rgba deck` とする。試作時はほかの領域を10、PCと頂点を24で計算。光沢はランプが見える割合と視線に依存する。スピーカーの細孔は解析的な陰影で、USBの端子部は筐体に穴を開けた形状。

## 04 ガラスと真鍮の試作

[シェード](../../docs/plates-03/stages/04-shade.webp) と [傾きを固定するねじ](../../docs/plates-03/stages/04-screw.webp) は、局所的な反射の計算を導入した時点での実描画。光沢の計算用に、物体を除外して室内の光を全方向から取得する。途中の光データは試作ごとの重複を避けるため、必要に応じソースから再生成する。実験03用の計算器で全受光面を出力した後、Chrome と playwright-core を入れた環境で以下を実行する。

```sh
node 03/tools/probe.mjs
```

## 05 図鑑と眼鏡の試作

図鑑の[表紙](../../docs/plates-03/stages/05-flora.webp)、[レンズ](../../docs/plates-03/stages/05-lens.webp)、[折ったつる](../../docs/plates-03/stages/05-temple.webp)。眼鏡を一度横から撮影し、部品が離れているのに気づいた。修正後は芯の先が左右とも樹脂の中にあることを奇偶判定で検査する。表紙のランプ可視率にはアルファを使うため、この版以後は引数の末尾を `work/cover.rgba work/deck.rgba` に変更する。表紙のみ再計算する場合は `work/cover.rgba cover`。試作の画像は表紙34、頂点18。レンズは表裏の球面で屈折方向を求め、奥の物体を別途描いた深度と色を参照する。レンズ自身の集光による影の変化は未計算。

## 06 家具、光沢と模様の継ぎ目

[天板の留め継ぎ](../../docs/plates-03/stages/06-mitre.webp) と [引手](../../docs/plates-03/stages/06-brass.webp)。前板などの平面は `receivers.js` で寸法を共有する。計算器の最後の引数に `work/cabinet.rgb` を足す。試作での天板全域と前板、頂点は20サンプル。

木材の艶むらに使う低周波成分が、一部の視点で木目を断ち切っていた。[修正前](../../docs/plates-03/stages/06-seam-before.webp) と [修正後](../../docs/plates-03/stages/06-seam-after.webp) を比べる。姿勢は `[-.718,.871,-.849,-.606,.77,-1.082,28]`。境界は x = −0.6659878 m。1000 × 625 での画像上の (96.86,167.44) → (317.06,478.85) にあたる。各行で直線の左右1、2、3画素のグレースケール差をとり、311行で符号付き平均をとった。JPEG品質96の元キャプチャで −4.99 → −0.65 階調。24、45画素離れた平行線での修正後の平均は −0.37〜+0.76。これは特定の境界の検出試験で、写実性の得点ではない。複数の粗さで独立して周期を指定し、負座標や縦横比の異なる格子を含めたラップ試験を追加した。

## 07 書棚と手紙

[書籍の背](../../docs/plates-03/stages/07-titles.webp) と [本棚](../../docs/plates-03/stages/07-case.webp)、[紙札の窓](../../docs/plates-03/stages/07-label.webp)、[重しの下](../../docs/plates-03/stages/07-edge.webp)、[封蝋](../../docs/plates-03/stages/07-seal.webp)。棚幅に収まるかは傾けた後の各本の頂点で検査する。薄い紙の札や本の天側では角にしか受光点がなく、窪み全体が黒くなった。中央にも受光点を設けた。箔や印の原画はコードで描き、模様と物体自身の陰影を別に扱う。奥行きを持つ封蝋の印面の細線は法線と濃淡による。紙との間の細い接触影は、蝋の輪郭から求めた近似で補った。

開発中の画像は暫定照明で比較している。試作の頂点は本棚と紙札が31、封蝋と重しが18サンプル。折り返し中央で無効な数値が出たことを受けて、計算の前にシーンの全メッシュで座標の有限性をチェックするようにした。

## 08 書斎椅子

[全景](../../docs/plates-03/stages/08-chair.webp)、[角](../../docs/plates-03/stages/08-corner.webp)、[針と糸の通り道](../../docs/plates-03/stages/08-stitch.webp)。[Sakurai らの革の構造モデル](https://diglib.eg.org/server/api/core/bitstreams/e1d8915e-79fa-4d7a-9a83-19d91bd0e4a4/content)を参考に、複数の大きさの凹凸、溝、毛穴と、座面固有の擦れやしわを分けた。286針の糸と縁のパイピングは立体。開口の黒ずみと窪みは糸と同じ曲線上に法線と反射率で表した。`node 03/tools/seat.mjs` は65の取り合いの検査に加え、すべての糸の両端が革の内側にあることと、上側に糸が出ていることを確認する。初回は後ろ脚が座面と交差したため、約8 mm後退させた。

[横木の試作](../../docs/plates-03/stages/08-before.webp) と [組み直した横木](../../docs/plates-03/stages/08-after.webp)、[穴を上から見る](../../docs/plates-03/stages/08-socket.webp)。[Jimenez らの GTAO](https://www.activision.com/cdn/research/Practical_Real_Time_Strategies_for_Accurate_Indirect_Occlusion_NEW%20VERSION_COLOR.pdf)を参考に奥行きから失われた明るさを角度方向に積分した。中間版でこの変更だけを有効にしたとき、横木の右の柱のすぐ下の50 × 5画素（左上826,347）の平均階調は135.0から129.1に変わったが、光沢が柱と交差する問題が残った。そこで横木に止まり穴を7つ開け、反射方向の遮蔽を柱の根元の円柱で近似した。曲げ加工で反転していた三角形4枚は、穴に沿った三角形の対角線を曲げる前に選び直して解消した。

画像は1000 × 625。頂点の基準サンプル数は初期の横木が18、遮蔽比較が32、改修後は28。遮蔽比較のカメラは椅子のローカル座標で位置 (−.102, .62, .426)、目標 (−.102, .537, .21)、縦画角27度。2枚の PNG をグレースケールで比較した。公開する段階画像は圧縮した別撮りで、座面を含めて形状も更新している。

## 09 一人掛けのソファ

ブランケットを掛ける前に、[張り地](../../docs/plates-03/stages/09-salon.webp) と [毛並みの反射を外した対照](../../docs/plates-03/stages/09-flat.webp)、[ひだ](../../docs/plates-03/stages/09-tuft.webp) と [ボタン](../../docs/plates-03/stages/09-button.webp) を撮影した。毛並みの反射は [Estevez と Kulla の分布](https://blog.selfshadow.com/publications/s2017-shading-course/imageworks/s2017_pbs_imageworks_sheen.pdf)と [Sadeghi らによる糸の方向の研究](https://sadeghi.com/Sadeghi-2013-A-Practical-Microcylinder-Appearance-Model-for-Cloth-Rendering.pdf)を参考に、二つの窓に対する近似を加えた。`pile=0` で向きによる色と光沢、`fibres=0` で立体の短繊維だけを外せる。実測した布の反射特性との適合は行っていない。

肘掛けの縁取りは最初、[途中で切れていた](../../docs/plates-03/stages/09-loose.webp)ため、手前の丸みを回り込ませて[縁に差し込んだ](../../docs/plates-03/stages/09-tucked.webp)。`node 03/tools/salon.mjs` で8端とボタンの取付、支持面との交差、壁際の余裕を確認する。頂点の試作は初回が20、修正後は30サンプル。1000 × 625 のボタン接写（椅子基準の位置 .102, .727, −.123、目標 .129, .714, −.17、画角31度）で短繊維は95,464本、全景で0本。毛は根と曲がりを固定して幅だけを視点へ向けた5三角形。`node 03/tools/fuzz.mjs` は倍率を変えても毛の根が入れ替わらないことと、ランプの可視率が RGB に混ざらないことを検査する。

接写の座標 (640,202) にだけ出る孤立した白い点を追い、法線と視線の内積から求めた値を、非整数乗する前に定義域へ制限した。同一姿勢・24サンプルの PNG で変化はその1画素だけ。明度は248から46へ戻った。

## 10 毛布の掛かり方と編み目

[張りすぎた試作](../../docs/plates-03/stages/10-trial.webp) から [縁取りで折れる布](../../docs/plates-03/stages/10-throw.webp) へ。重力、曲げ、長さ、面積の下限、離れたひだ同士の反発に加え、実際の椅子から最短距離を求める。弾性のある長さの制約には [XPBD](https://mmacklin.com/xpbd.pdf) を参考にした。最初に掛けた位置も弱く残してある。保存するのは着地後の静止形だけ。

```sh
node 03/tools/hang.mjs work/contact.dat
c++ -std=c++17 -O3 03/tools/drape.cpp -o work/drape
work/drape work/contact.dat 03/loom.bin 252
node 03/tools/testweft.mjs
node 03/tools/stitch.mjs
```

1/32 mm 刻みの格子を読み直して検査する。点で衝突を調べた第5案では、裏面の三角形44枚が肘のパイピングと交差した。辺と対角線の中点にも分離面を入れた第6案では、中央・表・裏とも0枚。29,958辺の設計長に対する伸縮率の絶対値は中央値2.11%、95パーセンタイル4.78%、最大6.55%。これは布の支持面の検査で、微細な毛先やすべての編み目の衝突までは保証しない。

[一目ずつ描いた接写](../../docs/plates-03/stages/10-loops.webp) と [同じ立体から得た法線・陰影の繰り返しだけ](../../docs/plates-03/stages/10-map.webp)。この段階は両方とも縁と遊び毛の追加前。1000 × 625、頂点18、静止24サンプル。前者では1,703目、1,371,312三角形を追加した。平面の一目は長さ29.69 mm、横7.30、縦6.16 mm。隣の糸との垂直二等分面で断面をつぶす。水平に繰り返した状態で隣接目と3段の解像度の全27組を検査。距離で糸を省く時にも、表裏それぞれで同じ立体を投影して作った起伏が残る。

参考にしたのは [Choi と Lo の式を扱う比較](https://doi.org/10.1088/1757-899X/406/1/012026) と Cornell の [Stitch Meshes](https://www.cs.cornell.edu/projects/stitchmeshes/stitchmeshes.pdf)、[CT からの布の再構成](https://www.cs.cornell.edu/projects/ctcloth/)。編み目、法線、模様はすべてここで計算した。動かした糸一本ずつの力学平衡は解いていない。

## 11 撚り、縁の始末、距離による明度の変化

[毛先と戻る繊維](../../docs/plates-03/stages/11-wool.webp)、[縁の試作](../../docs/plates-03/stages/11-trial.webp)、[包み直した縁](../../docs/plates-03/stages/11-edge.webp)、[結び目](../../docs/plates-03/stages/11-knot.webp) と [房](../../docs/plates-03/stages/11-fringe.webp)。[Fitting Procedural Yarn Models for Realistic Cloth Rendering](https://www.cs.cornell.edu/~kb/publications/SIG16ProceduralYarn.pdf) の遊び毛の分類を参考にした。立体の糸の表面から、外に出て戻るものと短い毛先が残るものを、目の番号を種にして伸ばす。多少カメラを動かしても毛根が移らない。`fibres=0` はソファの毛と遊び毛を、`yarn=0` は毛布の立体の編み目と遊び毛を省く。

縁と24束の房を巻く工程では、最初の密な巻き方で法線の反転を438枚検出した。糸の断面を平行移動しながら、折り返し内側の各半径を前後の節との垂直二等分面で制限。結び目の内側を少し広げ、該当数を0にした。`testweft.mjs` は巻き糸・芯・房について境界辺、潰れた三角形、反転、オイラー標数と椅子張りとの交差を検査する。糸同士が抱き合うところでは毛の厚みを許しており、断面の完全な非交差試験ではない。


### 切り替えの検査

立体の糸が徐々に現れる途中で暗い帯ができた。[補正前](../../docs/plates-03/stages/11-dip.webp) と [配分を変えた後](../../docs/plates-03/stages/11-balance.webp) を比較。800 × 500、絞り0、14サンプル、頂点21、露出1.45固定。肘掛けの上の一点を狙い、目の縦間隔を正面投影した目安を p 画素とする。椅子基準の目標 (−.351, .624, .148) m に (−.15, .986, .071) × (250 × .00616 / tan(14°) / p) m を足した位置で画角28度。画像の中心から左右上下それぞれ min(153, 9p) 画素の矩形。JPEG 品質96を L に変換した8ビット平均と、同じ距離で立体の糸だけを省いた対照の平均との差を測った。

| p | 13 | 16 | 17 | 18 | 20 | 22 | 32 | 57 | 89 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| 補正前 | −0.4 | −14.9 | −17.1 | −18.5 | −19.5 | −19.6 | −18.9 | −20.3 | −20.8 |
| 補正後 | −0.01 | +0.01 | +0.35 | −0.01 | −0.20 | −0.25 | +0.88 | +0.16 | −0.39 |

20距離で発見し、表の9点に10、14、15を加えた12距離で再検した。遠景の糸の陰影を残す長さ、谷への散乱、斜め方向の明るさを調整。この面での平均値は連続に近づくが、影の濃さの分布や個々の画素は変わる。20画素地点で標準偏差は対照19.1、立体24.7。

赤い縞で別の問題を見つけた。色の変わり目が[直線](../../docs/plates-03/stages/11-printed.webp)のまま残るため、起伏の生成時に最も手前の糸の段までのずれも記録し、[遠景](../../docs/plates-03/stages/11-row.webp) と [立体](../../docs/plates-03/stages/11-volume.webp) の両方で段の色を引くようにした。この赤い接写の中央262 × 262画素では明度差が +2.26 から +3.23 へ増えた。直線の消失を優先した。結果はこのモデルの暫定照明での検証。WebP の掲載画像は記録用で JPEG の数値とは異なる。

## 12 オークの床、前枠

[荒い試作](../../docs/plates-03/stages/12-marks.webp) では斑点が不自然に目立った。既存の [Old Wooden Floor 01](https://polyhaven.com/a/old_wooden_floor_01) の26列の木目を継ぎ目ごとに分けて用いる。提供者と変換方法は [SOURCES.md](../../SOURCES.md)。[仮想の髄を通した板](../../docs/plates-03/stages/12-pith.webp)、[打ち込んだ釘](../../docs/plates-03/stages/12-clout.webp)、[斜光](../../docs/plates-03/stages/12-oak.webp) を比較。[Simulating the Structure and Texture of Solid Wood](https://www.cs.cornell.edu/projects/wood/simulating_the_structure_and_texture_of_solid_wood.pdf) を参考に、原木内の半径の変化を年輪と導管の出方に重ねた。樹種の実測パラメータを復元したわけではない。

`node 03/tools/floor.mjs` が検査するのは77枚の板、622個の釘頭、埋めた窪み。板同士の境界箱の最小距離は0.558 mm。床板の光は、家具や房越しにも床自体を探す上向きの受光面で解き、常に上から見た物体で塗りつぶすのを避けた。中央の敷物で必ず隠れる範囲は省く。`boards.rgb` のサイズは 1728 × 1856。頂点の試作は14、17、20サンプル、床面の試作は17。

低いカメラで[引き出し脇の角](../../docs/plates-03/stages/12-corner.webp) に黒い隙間が見つかり、[四つの開口を持つ前枠](../../docs/plates-03/stages/12-fit.webp)に変更した。`joins.mjs` でオイラー標数 −6 と全前板の交差なしを確認する。

## 13 経糸と結び目

[Encyclopaedia Iranica の製法解説](https://www.iranicaonline.org/articles/carpets-iii/) を参考に、横680 × 縦584、397,120か所の結び目がそれぞれ2本ずつ毛先を持つようにした。配色は実験01の幾何模様から割り当てた。裏の結びや織りは省いている。7本の家具の脚の下で毛の有効長が変わる。投影幅が8.2画素を超える辺りから地の面を下げ、8×8目単位と各目の2段の視錐台判定を経て立体を出す。毛束の側面は6、10、16分割。さらに寄ると途中で曲がる繊維が生える。規則的な[隙間のある試作](../../docs/plates-03/stages/13-short.webp)、[寝た毛足を足した段階](../../docs/plates-03/stages/13-matted.webp)、[遊び毛の有無](../../docs/plates-03/stages/13-fibres.webp) と[同じ角度の毛束だけ](../../docs/plates-03/stages/13-clumps.webp)。

両側に伸びる房は[初期形状](../../docs/plates-03/stages/13-ropes.webp) から、角度と長さ、隣のカプセル形状との距離、床板に対する高さを使って[接地させた](../../docs/plates-03/stages/13-taut.webp)。`node 03/tools/settle.mjs` は105回の拘束の適用と実断面による補正を行い、変位を1/512 mm刻みで `03/warp.bin` に記録する。`node 03/tools/carpet.mjs` で復号し、床板三角形を直接調べた。2,720本のうち最も低い点が床から0.05 mm以内にあるのは2,714本。残り6本は別の糸との隙間が0.15 mm未満。最深の食い込みは0.021 mm。計測点は各断面の頂点で、5本の先端断面は板の隙間の上にある。ねじれた端と端同士の全断面の非交差までは保証しない。


### 毛足の距離試験

[元の立体](../../docs/plates-03/stages/13-rake.webp)、[横から見た光の配分と染料の摩耗を反映](../../docs/plates-03/stages/13-bounce.webp)、[地の面だけの対照](../../docs/plates-03/stages/13-bed.webp)。試作の受光面15サンプル。`knots=0` で立体を省いた場合と比べた中央部の平均明度差。静止14サンプル、絞り0、露出1.45固定、画角28度。画像と領域は11の測定と同じ。カメラは目標点に (0.33 cos θ, sin θ, 0.944 cos θ) × (250 × 0.00365 / tan(14°) / p) m を足した位置。p は毛束の間隔を正面に投影した画素数の目安。θ はラジアン。

| 目標 (m)、仰角 | 8 | 11 | 13 | 16 | 21 | 29 | 38 | 52 | 68 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| (−.600, .005, .827)、.31 調整前 | −.12 | −1.23 | −2.52 | −3.64 | −5.03 | −5.98 | −6.66 | −7.45 | −8.11 |
| 同 調整後 | −.12 | +.84 | +.95 | +1.10 | +1.56 | +1.70 | +1.37 | +.20 | −.67 |
| (.326, .005, .366)、1.12 調整後 | 0 | −.66 | −.45 | −.85 | −1.04 | −.70 | −.22 | −.53 | −.75 |
| (.052, .005, .212)、1.12 調整後 | 0 | −1.00 | −.30 | −.80 | −.07 | +1.19 | +1.34 | +1.94 | +2.12 |

最初は3か所で各19距離、再試験は表に10、12、14を加えた各12距離。数値は同じ画質を保証する指標ではなく、急に黒ずむ現象を探すためのもの。幾何形状による重なりと影の細かさは意図的に異なる。

## 14 房の先と両耳の処理

[低い位置から覗いた穴](../../docs/plates-03/stages/14-hollow.webp) を見つけ、縁取りの両端を[包み込んだ](../../docs/plates-03/stages/14-round.webp)。長辺2本の検査は境界辺0、反転0、オイラー標数4。根元の経糸を帯の内側に移して接地を解き直した。床の測定では前段と同じ本数を確認し、最深は0.020 mmになった。

[角ばった切り口](../../docs/plates-03/stages/14-cut.webp)、[撚りのほどけた房](../../docs/plates-03/stages/14-split.webp)、[床越しの毛先](../../docs/plates-03/stages/14-brush.webp)。最後の断面と、そのひとつ前の断面から中心軸、太さ、撚り方向を拾った。7本の小さな束と69本の細い毛に分け、見える範囲のものだけ描画する。末端の遊び毛の接地は下端からの推定。1000 × 625、静止24サンプル。

## 15 屋根の納まり

[従来の屋根](../../docs/plates-03/stages/15-before.webp) と [架け直した屋根](../../docs/plates-03/stages/15-fit.webp) を同じカメラから見上げた。前者は14の状態。棟木と桁は通し、母屋は左右の斜材の間に入れる。斜材は桁に当たる部分を水平に落とし、壁側は垂直に切る。参考にした [Colchester Archaeological Trust の記録](https://catuk.org/wp-content/uploads/2025/05/CAT-report-0990.pdf#page=14) には古い小屋組の栓や工具跡が残る。ここで検証したのは視覚上の納まり。荷重計算や隠れたほぞまでの復元はしていない。

[初めの木栓](../../docs/plates-03/stages/15-round.webp) は細い材の中心に樹芯が毎回見えた。[木取りの変更後](../../docs/plates-03/stages/15-drawbore.webp) は木口に輪と導管、[側面](../../docs/plates-03/stages/15-post.webp) には節の周囲を回り込む繊維が現れる。既存の Wood Table 画像の板の境目を除いた部分を使う。[全体](../../docs/plates-03/stages/15-roof.webp) はまだ以前の壁・窓・植物。1000 × 625、静止24サンプル。

`node 03/tools/frame.mjs` は33本の材と56本の栓の水密性と表面の交差を調べる。初めの配置で両妻の柱と2本の栓が重なったので、この2か所の穴を廃した。修正後は部材間の交差を検出せず。8本の斜材それぞれの座面と桁の基準面までの最小の隙間は最大0.213 mm。実際の桁表面には細かな凹凸がある。

## 16 漆喰と巾木

壁と天井は取り合いの位置が一致する6面。`node 03/tools/shell.mjs` で0.001 mmに丸めた頂点を合わせた。残る輪郭は床の外周15,880 mm、二つの窓4,620 mmと2,930 mm。約256画素おきに筋を含む漆喰のスキャンを、筋の位置で隣の面の中ほどのサンプルと交差させて使う。こての軌跡を別に合成。巾木は[柱に突き付ける位置](../../docs/plates-03/stages/16-foot.webp) と[留め切り](../../docs/plates-03/stages/16-mitre.webp) を分けた。13本相互と木組みの本体との表面交差を検査した。

### 天井のむらは素材か、照明か

[頂点17](../../docs/plates-03/stages/16-17.webp) と [頂点96](../../docs/plates-03/stages/16-96.webp) サンプル。勾配天井に斑点が浮いたので、同じ照明で素材の細部を切った [17](../../docs/plates-03/stages/16-light17.webp) と [96](../../docs/plates-03/stages/16-light96.webp) も比較。光の計算だけを増やして得られた変化を測った。

| サンプル | 細部ありの平均 | 細部ありのむら | 細部なしの平均 | 細部なしのむら | 頂点計算の秒数 |
|---|---:|---:|---:|---:|---:|
| 17 | 96.71 | 1.549 | 96.73 | 1.478 | 32.1 |
| 96 | 96.83 | 0.963 | 96.91 | 0.784 | 168.2 |

指標はJPEG品質96をLに変換し、Pillowの半径3と14画素のGaussianBlurの差の二乗平均平方根。実際の照明勾配や圧縮も含み、物理的に正しい解への誤差ではない。880 × 550、露出1.43固定、絞り0、静止14サンプル。カメラ (−.341, 1.749, 1.24) m、目標 (.179, 2.428, −.22) m、画角69度。左上原点の (58,205) (283,122) (303,188) (78,309) と (473,189) (535,86) (739,326) (595,352) の二つの多角形内部、計52,880画素。頂点の時間は M4 のCPU計算器がシーンを読むところから出力まで。表示時には既計算の値を利用する。

## 17 二つの開き窓

[Cotswold District Council の断面資料](https://www.cotswold.gov.uk/media/au2exqoh/traditional-casement-windows-cotswold-district-council-technical-and-design-guide-2013.pdf) を参照。木の飾り縁、ガラス、外側のパテ、戸当たりを別にし、[枠の塗膜](../../docs/plates-03/stages/17-wear.webp) は端から傷む。`node 03/tools/sash.mjs` で金具を付ける前の正面63部品、背面59部品の表面同士、壁・屋根の材との交差を検査した。

屋外には従来の Alps Field を用いる。山は無限遠、草原は高い位置から見下ろすことを仮定した近似。地平線付近で二つの方向を混合すると、俯角の大小が逆転して[家が折り返して見えた](../../docs/plates-03/stages/17-fold.webp)。方向の傾きに単調な関数を使い[折り返しを除いた](../../docs/plates-03/stages/17-correct.webp)。実際の地形や建物の奥行きを復元していない。屋外には出られない。

正面・背面のガラスに各一枚、反転させた目から室内を見た投影を使う。各ガラスからの幾何学的な反射と、少しずらした裏面の副像を重ねる。鏡面どうしの再帰反射は省略。[反射を切った状態](../../docs/plates-03/stages/17-without.webp)、[同じ露出での反射](../../docs/plates-03/stages/17-double.webp)、[目を移した位置](../../docs/plates-03/stages/17-oblique.webp)。880 × 550、露出1.19、静止14サンプル、絞り0、頂点19。麦の位置に注目。最初の2枚で比較したのは (−.139, 1.483, −1.616) から (−.487, 1.457, −1.978) m を向いた画角37度。後者は (−.26, 1.586, −1.465) から (−.513, 1.445, −1.981) m へ35度。麦は次の造形前の状態。

## 18 真鍮のクレモン錠と蝶番

[建築金物の資料](https://www.gutenberg.org/files/72897/72897-h/72897-h.htm) で上下に掛ける錠を調べ、閉じた状態の[つまみ](../../docs/plates-03/stages/18-handle.webp)、[受け座](../../docs/plates-03/stages/18-slide.webp)、[蝶番とねじ](../../docs/plates-03/stages/18-pin.webp) を作った。各窓の棒、貫通孔のある受け金具、面取りした座金などを `node 03/tools/fittings.mjs` で検査する。6個の蝶番の中央の筒が板に当たる問題を直し、金物の部品同士および建具との表面交差は前51部品・後35部品とも0。開閉動作は含めていない。内部の歯車やねじの軸は省略。棒の外観は一本の軸で近似した。

[部屋の共通の反射](../../docs/plates-03/stages/18-before.webp) と [つまみのそばで再取得](../../docs/plates-03/stages/18-after.webp)。1000 × 625、静止24サンプル、頂点24。窓際では部屋の中央と比べて枠や色の影響が特に大きい。二つのつまみの位置で室内を撮り、光沢に応じた広がりごとに前計算。近傍の明るい金属は取得時に除外した。映り込みの移動は方向と部屋の内側での交点を併用した近似で、すべての局所的な反射を追跡したものではない。

## 19 四枚の羽目板を収めた扉

[フィラデルフィアの歴史地区の建具資料](https://www.phila.gov/media/20190213124021/Historic-District-Rittenhouse-Fitler-Manual.pdf#page=27) を参考に、縦框、上下の桟と錠を受ける中桟、面を取った羽目板、留めに切った押縁を組んだ。[握り玉と真鍮の座金](../../docs/plates-03/stages/19-grip.webp)、[蝶番](../../docs/plates-03/stages/19-hinge.webp)、[手と鍵の当たる部分を再調整](../../docs/plates-03/stages/19-worn.webp)。最後の画像は露出も違う。閉じた状態専用。ほぞや内部の機構、戸の向こうの部屋はない。`node 03/tools/entry.mjs` で72部品の組み合わせや隣の建具と幅木との表面交差、64個の閉じたメッシュの位相、鍵穴を抜ける5本の光線と外側の対照1本を検査する。

[旧配置の床の影](../../docs/plates-03/stages/19-oldshadow.webp) と [更新後](../../docs/plates-03/stages/19-newshadow.webp)。柱の位置が変わっても以前の床の光が残り、隅に黒い四角が生じた。880 × 550、露出1.782、絞り0、静止14サンプル。西のカメラ (−1.298, .372, 1.747) m、目標 (−1.66, .05, 2.101) m、画角41度。元のJPEGをLに変換し、左上 (533,253) から 37 × 21 画素の平均を測定。床の照明を現状に合わせると 0.96 から 17.49 へ回復。東も (1.283, .286, 1.383) m から (1.496, .026, 2.1) m へ36度、(102,262) から32 × 11画素で 1.43 → 28.74。0〜255の階調。比較時の床の基準サンプル数は17と19、頂点20と19。完成版では全受光面を一緒に作り直す。

## 20 額装した植物画

[シダ](../../docs/plates-03/stages/20-polypody.webp)、[月桂樹](../../docs/plates-03/stages/20-laurel.webp)、[ナナカマド](../../docs/plates-03/stages/20-rowan.webp)。図柄は `engrave.js` で葉の縁、軸、葉脈、実、網掛けと点描を作ったオリジナルの習作。標本の同定用ではない。`node 03/tools/press.mjs` で3枚を再描画できる。`playwright-core` と Chrome を使用。文字は実行環境のシステム書体で画像化し、書体ファイルを配布しない。

- [Polypodium vulgare](https://www.ema.europa.eu/en/documents/herbal-report/assessment-report-polypodium-vulgare-l-rhizoma_en.pdf#page=7) は葉裏の黄色から褐色の胞子嚢群を二列に配置。
- [Laurus nobilis](https://landscapeplants.oregonstate.edu/plants/laurus-nobilis) は互生する葉のゆるい波、黒い実、別図に淡い花。
- [Sorbus aucuparia](https://extension.usu.edu/treebrowser/catalog/mountain-ash-european-rowan) は鋸歯のある小葉と赤い果実。彩色と点描を[版画の技法例](https://www.metmuseum.org/art/collection/search/830253)から着想した。資料画像の流用はない。
- [紙作品の額装](https://www.loc.gov/preservation/care/mat)を調べ、厚紙の窓の下に絵を配置。紙からガラスの表まで 4.702 mm。`node 03/tools/frames.mjs` は各16部品を周囲の建具と漆喰に対して検査。ガラス越しに見える絵は光を受ける面。明るい遠景と室内が額のガラスに重なる分は、枠ごとに別の鏡像視点から投影する。小さく投影されるときは省略。

[マットを継いだ試作](../../docs/plates-03/stages/20-board.webp)、[一体の厚紙に窓を切り抜いた版](../../docs/plates-03/stages/20-reflection.webp)、[そのガラス反射だけを切った状態](../../docs/plates-03/stages/20-open.webp)。カメラ (−1.084, 1.173, 1.839) m、目標 (−1.082, 1.124, 2.118) m、画角25度、940 × 588、露出1.89、絞り0、静止14サンプル。元のJPEG画面の左上から (148,110)〜(292,146) の144 × 36画素のLの標準偏差は3.790、1.226、1.270。厚紙の下側 (115,300) から323 × 31画素では3.267、1.744、1.738。初回は全体の光の基準数15。改良時は全体15のまま、版と厚紙の5,454頂点だけ最低144に引き上げ、面内での平滑化距離も変えた。厚紙では形状と紙質も同時に変えており、単一の要因の効果とは言えない。

## 21 素焼きと釉薬の鉢

[赤土の試作](../../docs/plates-03/stages/21-before.webp)は全周の白化が強く、縁が滑らかにへこんで見えた。[改良版](../../docs/plates-03/stages/21-clay.webp) は白い析出を水位付近に寄せ、縁の一部を細分し二方向から削った。[横から](../../docs/plates-03/stages/21-break.webp) と [上から](../../docs/plates-03/stages/21-over.webp) の見え方。棚には[白い釉薬と青い線の鉢](../../docs/plates-03/stages/21-slip.webp)。ここでの図は植え付ける前の状態。

排水穴を囲む回転断面。鉢底は受け皿の内底に、土の上の樹皮と白い粒は三角形の高さを求めて配置する。`node 03/tools/pots.mjs` で全583粒が土と交差することと、土や粒が陶器を突き抜けないことを検査。`node 03/tools/supports.mjs` で全景の組み上げ時にも各32点の受け皿底面を測り、窓台から47 µm、本棚から61 µm の作図上の隙間を確認した。接触する面のちらつきを避けるための値。

## 22 ピレアの葉と裏からの光

[NC State の形態解説](https://plants.ces.ncsu.edu/plants/pilea-peperomioides/) を参考に、葉柄が葉裏の中央に入る17枚の葉を作った。[最初の放射線](../../docs/plates-03/stages/22-radial.webp) では葉脈が等間隔すぎたので、[曲線を分岐させたもの](../../docs/plates-03/stages/22-veins.webp)に更新。葉1枚ごとに曲げ方・傾き・大きさを変え、7〜9本の主脈から分かれる4種類の網を使う。`node 03/tools/pilea.mjs` で葉の閉じ方と、茎・葉柄・葉身の接続や隣接部品との交差を検査。全葉柄の両端で、中心点と周囲13頂点が対応する茎または葉身の内側にあることを確認する。

[葉の透過光の研究](https://www.cg.tuwien.ac.at/research/publications/2009/Habel-09-RAT/) を参考にした独自の薄層近似。閉じた葉の表裏で頂点を対応づけ、反対側の入射光と主脈・細脈の位置、緑の波長域が通りやすいことを使う。反射と透過の割合は見た目に合わせた近似。品種ごとに分光計測した値ではない。

|比較|カメラ → 目標、単位m|縦画角|左上からの位置|透過なし|透過あり|
|---|---|---:|---|---:|---:|
|逆光の葉| (−1.443,1.107,.139) → (−1.529,1.109,−.113) |40°|(599,523)|[27.3](../../docs/plates-03/stages/22-dark.webp)|[57.4](../../docs/plates-03/stages/22-through.webp)|
|手前の葉| (−1.229,1.085,−.029) → (−1.456,1.004,−.048) |31°|(493,333)|[62.8](../../docs/plates-03/stages/22-covered.webp)|[63.9](../../docs/plates-03/stages/22-face.webp)|

撮影時にはまだ古い葉痕と節の鱗片は付けていない。1000 × 625、露出2.11、絞り設定.064、静止24サンプル、頂点23。各位置から22 × 22画素、元JPEGをLにした平均階調。反対側からの寄与だけを `translucent` で切り替えた。両視点の差は、透過の近似が葉全体を一律に明るくする操作と違う挙動を示した例。

[葉と小さな鱗片のある節](../../docs/plates-03/stages/22-petiole.webp)と[鉢全体](../../docs/plates-03/stages/22-pilea.webp)。

## 23 窓辺のポトス

[ウィスコンシン大学の園芸資料](https://hort.extension.wisc.edu/articles/pothos-epipremmum-aureum/) と [NC State](https://plants.ces.ncsu.edu/plants/epipremnum-aureum/) にある若い葉の輪郭、斑と気根を参考にした。[窓辺の日陰](../../docs/plates-03/stages/23-window.webp)、[上から見た艶](../../docs/plates-03/stages/23-leaves.webp)、[透過光なし](../../docs/plates-03/stages/23-opaque.webp) と [あり](../../docs/plates-03/stages/23-through.webp)。[強く折れていた葉柄](../../docs/plates-03/stages/23-kink.webp) は根元と先の向きを与えた三次曲線で修正し、[節と短い気根](../../docs/plates-03/stages/23-joint.webp) を作った。

[縦筋の強い斑](../../docs/plates-03/stages/23-streaks.webp) → [側脈に沿わせた斑](../../docs/plates-03/stages/23-islands.webp)。カメラ (.354,1.446,−1.691) から (.366,1.321,−1.805) へ、縦21°、露出1.27、絞り.089、静止24サンプル、頂点23。形や光を固定して色の生成方法を切り替えた。1000 × 625 の原JPEGをLに変換し、葉の内側 (386,86) から344 × 392画素について左と上に各4画素離れた点との絶対階調差の平均を比較。左7.28 / 上4.88（比1.49）から左5.97 / 上6.14（比0.97）へ。この部分の縦の偏りが弱まったことを確認する目安で、写真らしさの尺度ではない。

`node 03/tools/pothos.mjs` はつる5本、葉32枚、葉柄、気根の閉曲面と接合、葉同士・鉢・窓との交差を検査する。`node 03/tools/supports.mjs` で全景中の設置を検査。この段階ではポトス105部品に対して周囲21部品との衝突0。

## 24 青磁の花瓶と窓台

[Met の龍泉窯の瓶](https://www.metmuseum.org/art/collection/search/51050) と [Smithsonian の高台の解説](https://asia.si.edu/explore-art-culture/collections/search/edanmdm%3Afsg_F1946.25/) を参照。胴の16本の稜、肩の丸み、少し偏った口、高台を独自に設計した。高台から縁を回って内底まで連続していて、焼き締まった赤褐色の素地が下端に見える。`node 03/tools/vessel.mjs` で開いた辺、裏面、退化三角形はすべて0、体積222.12 cm³、高台の底32点と窓台との隙間はいずれも約54 µm。

[最初の水色](../../docs/plates-03/stages/24-turquoise.webp) → [稜の薄い釉と内側の溜まり](../../docs/plates-03/stages/24-green.webp)。透過距離に応じた色の減衰を近似し、反射は瓶を隠して撮った室内の放射輝度を使う。[貫入の形成順の研究](https://journals.aps.org/pre/abstract/10.1103/PhysRevE.71.046214) を参考に、線が古い線で止まる4段階の手続き的な網を作った。応力計算は行っていない。高さで投影したときに縁で [折り返した線](../../docs/plates-03/stages/24-fold.webp) は [断面の弧長に沿わせて修正](../../docs/plates-03/stages/24-wall.webp)。`crazing` の切り替えで [滑らかな釉](../../docs/plates-03/stages/24-smooth.webp) と [貫入あり](../../docs/plates-03/stages/24-crackle.webp) を比較できる。

窓台では [周辺の頂点](../../docs/plates-03/stages/24-air.webp) だけでは足元が浮いて見えた。`receivers.js` に1280 × 224の [窓台専用の光](../../docs/plates-03/stages/24-shadow.webp) を追加した。中心 (−671,−1806) mm、半径34.5 mmを基準に、室内側の15方向（π/16 刻み）で調べた。高台から2 / 12 / 28 / 48 mm外側で、窓台の光の緑成分の平均は0.063 / 0.132 / 0.354 / 0.487。平方根符号化した光の場を線形に戻した値。頂点・面ともに基準23サンプルの試作で粒がまだ目立つ。ここでの写真は麦を挿す前、1000 × 625、静止24サンプル、露出1.38、絞り.067。

## 25 乾いた小麦

[キュー王立植物園の形態記載](https://powo.science.kew.org/taxon/urn:lsid:ipni.org:names:332110-2/general-information) と [オーストラリア政府のコムギ解説](https://www.ogtr.gov.au/sites/default/files/files/2021-07/the_biology_of_triticum_aestivum_l._bread_wheat.pdf#page=20) を参考にした。乾燥させて短く切った [9本](../../docs/plates-03/stages/25-vase.webp)。[花瓶の中で交差しない茎](../../docs/plates-03/stages/25-culm.webp)、[節に残る葉鞘](../../docs/plates-03/stages/25-flag.webp)、[芒と小穂](../../docs/plates-03/stages/25-awns.webp) を別々に造形。品種の厳密な再構成はせず、実とそれを包む内側の殻を一体として描いた。

`node 03/tools/wheat.mjs` で184小穂、503小花、うち3番目が135個。1,263部品の位相と表裏、茎から穂軸、外穎から芒などの接続を確認し、意図した接合以外の部品同士の交差0。底の間隔は全て29 µm。周辺の8本は花瓶の内側、中央の1本は隣の茎との距離を両向きに頂点から三角形まで測り、最小距離の上限は47〜61 µm。`node 03/tools/vessel.mjs` で窓や窓台を含む周囲とも照合する。

- [初回](../../docs/plates-03/stages/25-first.webp) → [間隔と殻の凹凸、色と透過を調整](../../docs/plates-03/stages/25-light.webp)。カメラ (−.459,1.545,−1.821) → (−.616,1.54,−1.782)、縦23°。原JPEGのL画像で (380,0) から164 × 392の範囲で明度240以上が6,242 → 1,023画素。この試行は形状も変わる。
- [粒全体の散乱なし](../../docs/plates-03/stages/25-shadow.webp) → [あり](../../docs/plates-03/stages/25-amber.webp)。カメラ (−.612,1.468,−1.615) → (−.671,1.443,−1.771)、縦20°。(461,184) から20 × 32の平均明度69.73 → 86.95。こちらは `kernels` だけを切り替えた。

どちらも1000 × 625、露出1.22、絞り.077、静止24サンプル、頂点19。`diffusion.js` は殻と実の組ごとに高さを3分割し、各面の入射光の強度と法線方向の一次モーメントを集計して反対側へ回り込む光を近似する。`translucent` による薄い殻の表裏対応は別に働く。散乱係数は実測値ではなく、特に窓を背景にした芒ではまだサブピクセルのちらつきがあり得る。

## 26 組み立てを独立させる

ここからは実験01、02の旧家具を実行時に作り直さない。02のノート、鉛筆、消しゴムはそれぞれ生成関数から呼び、03の部品と同じ座標系に置く。01で自作した液晶画面の湖（`src/props.js`）と絨毯の配色（`src/rug.js`）だけを `node 03/tools/artwork.mjs` で事前に展開した。ローカルのChromeとplaywright-core、PythonとPillowが必要。文字や描画の細部はOSやChromeのフォントに依存し得るため、配布物には同じ画素の可逆WebPを入れている。絨毯は680 × 584本分の色指定で、毛足・形状・陰影は別に計算する。

|ローカル、各5回|組み立て ms|初回表示マーク ms|復号後の応答本体合計 MB|
|---|---:|---:|---:|
|旧家具を置き換える方式|1723|3406|24.73|
|直接生成|1257|2922|26.19|

Apple M4、Chromeヘッドレス、1000 × 625、各回新規コンテキスト、基準19サンプルの暫定光。`performance.mark` の `modellingReady−materialsReady` と `previewReady−boot` の中央値。初回表示はGPU完了時刻やPages上の転送時間ではない。WebPを2枚足したため応答本体の合計は増えた。同じ238万2617頂点・452万1934三角形で、照明計算に渡すデータは完全一致。PNGのRGB比較で、全景・机・机上・鉛筆・花瓶・床・カップ・麦（8枚、計500万画素）のうち差があったのは全景の (567,507) のみ、最大1階調。
