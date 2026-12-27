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
