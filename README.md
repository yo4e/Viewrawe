# Viewrawe　屋根裏の光

**[書斎に入る](https://yo4e.github.io/Viewrawe/)**　·　[19か所を見比べる](https://yo4e.github.io/Viewrawe/03/compare.html)　·　[スナップショット](docs/SNAPSHOTS.md)　·　[AI用リファレンス](docs/reference-03/)　·　[研究案内](docs/README.md)

[![三角屋根の下、窓辺の机に鉛筆とノート、右手に毛布を掛けた椅子](docs/plates-03/03/attic.webp)](https://yo4e.github.io/Viewrawe/)

Viewrawe（ビューロー）は、部屋の入口から紙一枚の厚みまで、同じ3D空間の中で観察できる描画実験です。ブラウザで書斎を歩き、目を止めたところにピントを合わせられます。掲載画像は実際の3D描画から撮りました。

右上の **視点一覧** に42か所の観察点があります。たとえば[コーヒー](https://yo4e.github.io/Viewrawe/?view=coffee)を開き、回転ボタンを押してカップの縁からドラッグしてみてください。液面に映る窓と、釉薬を走る光が別々に動きます。

| [折り畳んだ眼鏡](https://yo4e.github.io/Viewrawe/?view=folded) | [木を削った跡と黒鉛](https://yo4e.github.io/Viewrawe/?view=tip) |
| --- | --- |
| [![図鑑の表紙と、両側の耳当てが落とす影](docs/plates-03/stages/94-folded.webp)](https://yo4e.github.io/Viewrawe/?view=folded) | [![六角軸の削り面と芯の摩耗](docs/plates-03/03/tip.webp)](https://yo4e.github.io/Viewrawe/?view=tip) |
| [窓の映る珈琲](https://yo4e.github.io/Viewrawe/?view=coffee) | [毛布の編み目](https://yo4e.github.io/Viewrawe/?view=loops) |
| [![カップの内壁に沿って持ち上がる液面](docs/plates-03/03/coffee.webp)](https://yo4e.github.io/Viewrawe/?view=coffee) | [![重なった糸と毛羽](docs/plates-03/03/loops.webp)](https://yo4e.github.io/Viewrawe/?view=loops) |

## 実験03を手本に、別の場所をつくる

[AIに渡す依頼文](docs/reference-03/Viewrawe-03-Reference.md)の空欄に、作りたい場所を入れてください。[使い方と作例](docs/reference-03/)では、カップの持ち手やコーヒーに映る窓が実験02からどう変わったかを、同じ構図で見比べられます。

**[画像8枚と依頼文をダウンロード（ZIP・1.9 MB）](https://yo4e.github.io/Viewrawe/docs/reference-03/Viewrawe-03-Reference.zip)**

## 書斎での操作

| やりたいこと | Mac・PC | タッチ |
| --- | --- | --- |
| 見回す | 2本指スクロール、ドラッグ、矢印キー | 1本指でドラッグ |
| 歩く・高さを変える | W A S D、左 Shift でゆっくり。Q / E で上下 | 左下の丸をドラッグ |
| ピントを合わせる・近づく | クリック・ダブルクリック | タップ・ダブルタップ |
| 回り込む | 接写で Shift ＋ ドラッグ | 接写で回転ボタンを押し、対象からドラッグ |
| ズーム | ピンチ、＋ / −、Option または Alt ＋ ホイール | ピンチ、右の＋ / − |
| 視点を選ぶ | V で一覧、1〜8 で移動、Esc で全景 | 右上の一覧、画面下のボタン |
| 表示を切り替える | H で操作表示、M で計測、? で案内 | 右上の各ボタン |

**2本指の向き** を変えるには、書斎で **R** を押します。左右・上下の両方が切り替わります。片方だけなら「？」の「操作と設定」から。03の設定は、このブラウザで覚えます。マウスを止めると書斎の上のポインタも隠れます。

**[FPS と読み込み量を表示して入る](https://yo4e.github.io/Viewrawe/?meter=1)** と、移動中の速さが左上に出ます。数値を押すと、解像度、三角形数、静止後の仕上げ時間、転送量と展開後のサイズを確認できます。静止画が仕上がると描画を休みます。[測定条件と実測値](docs/MEASURE-03.md)

Apple M4 の Chrome（1280 × 800、DPR 2、自動画質）で公開トップを測ると、全景を見回して 25.2 FPS、鉛筆に回り込んで 45.5 FPS。初回の転送は 25.11 MB でした。[7視点の計測データ](docs/metrics-03/home/)

## 三つの実験

サイトの「？」から **実験と研究** を開くと、以前の書斎、画像比較、研究記録、GitHub に移れます。トップは実験03です。共有済みの [03](https://yo4e.github.io/Viewrawe/03/) と [03-preview](https://yo4e.github.io/Viewrawe/03-preview/) も引き続き使えます。

| 体験 | 見どころ | 画像比較 | 記録 |
| --- | --- | --- | --- |
| [03　屋根裏の光](https://yo4e.github.io/Viewrawe/) | 眼鏡、陶器、布、窓辺まで接写できる室内 | [02 と 03](https://yo4e.github.io/Viewrawe/03/compare.html) | [結果](docs/REPORT-03.md)・[設計](docs/ENGINE-03.md) |
| [02　紙と鉛筆](https://yo4e.github.io/Viewrawe/02/) | 糸綴じのノートと、芯の真下の細い影 | [01 と 02](https://yo4e.github.io/Viewrawe/02/compare.html) | [結果](docs/REPORT-02.md)・[設計](docs/ENGINE-02.md) |
| [01　屋根裏の書斎](https://yo4e.github.io/Viewrawe/01/) | 視界に入る範囲と、距離で変わる毛布の毛羽 | [描画条件](https://yo4e.github.io/Viewrawe/compare.html) | [結果](docs/REPORT.md)・[設計](docs/ENGINE.md) |

[左の額が窓台に食い込んで見えた理由](03/tools/README.md#stage-95)も検証しました。実際には離れている二つの物が、入口からは接して見えることがあります。配置を変え、壁に落ちる影と映り込みを計算し直しました。

## 次に調べたいこと

VRゴーグルをつけて、現実の書斎にいるように感じられるか。頭を動かすとカップの向こうが見え、カップを持つと影も動く。机に向かって書いたり読んだりして、翌日も同じ場所で続きを始められる。そんな書斎を目指す[研究計画](docs/RESEARCH-AGENDA.md)と[先行研究](docs/RELATED.md#next)をまとめました。実験03の画質を保った[軽量化](docs/RESEARCH-AGENDA.md#cost)は別に検証します。

## 4der との関係

[4der](https://github.com/yo4e/4der) は、自分の周りに必要な情景を呼び出せる、小さなバーチャル創作空間の構想です。Viewrawe はそこにつながる独立した描画研究です。いまは一つの書斎を観察できます。情景の入れ替え、ノートへの筆記やPCへの入力、VR実機での表示は今後の課題です。

[4der の原則と研究の位置づけ](docs/4DER.md)　·　[先行研究と参考文献](docs/RELATED.md)　·　[4der の研究課題](https://github.com/yo4e/4der/blob/main/docs/RESEARCH-AGENDA.md)　·　[関連研究索引](https://github.com/yo4e/4der/blob/main/docs/RESEARCH.md)

## 描画の仕組み

JavaScript と Three.js で立体を組み、WebGL 2 と GLSL で描きます。窓や卓上灯から届く光は、C++ で光線を追って事前に計算しています。画面外の物も影や反射には残し、視点ごとに描く形状を選びます。立ち止まると複数の標本を重ねて、ピントから外れた部分のぼけや細い輪郭を仕上げます。

[ソースの読み方](03/README.md)　·　[比較実験と検証](03/tools/README.md)　·　[照明の計算と復元](03/tools/RECOVERY.md)

## ローカルで動かす

WebGL 2 対応ブラウザと Python 3 があれば、リポジトリのルートで次を実行して [書斎を開けます](http://127.0.0.1:8017/)。実行用ライブラリと計算済みの光を同梱しているので、ビルドは不要です。

```sh
python3 -m http.server 8017 --bind 127.0.0.1
```

Node.js 22 で `npm test`。公開経路や視点を変更する場合は [開発と検証の手順](03/README.md) も参照してください。

## 権利と素材

独自コード、モデル、画像、文書は閲覧・評価用に公開しています。[権利表記](LICENSE)　·　[第三者の素材とライセンス](SOURCES.md)
