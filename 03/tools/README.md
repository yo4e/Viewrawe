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
