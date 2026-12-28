# Viewrawe　屋根裏の書斎

**[実験03　屋根裏の書斎に入る](https://yo4e.github.io/Viewrawe/03-preview/)**　·　[眼鏡のつるとFPSを見る](https://yo4e.github.io/Viewrawe/03-preview/?view=folded&meter=1)　·　[02と03を見比べる](https://yo4e.github.io/Viewrawe/03/compare.html)　·　[実測と追試](docs/MEASURE-03.md)

[![実験03の書斎。三角屋根の窓から机に入る光](docs/plates-03/03/attic.webp)](https://yo4e.github.io/Viewrawe/03-preview/)

右上の **視点一覧** から42か所を選べます。まずはコーヒーの縁を押してピントを合わせ、回転ボタンを押して少し回り込んでみてください。窓の反射が器の内側に沿って動きます。**FPS** または **M** で移動中の描画速度と転送量を表示し、左上の数値を押すと詳しい内訳が開きます。

**[実験02　紙と鉛筆を手元で見る](https://yo4e.github.io/Viewrawe/02/)　·　[実験01　書斎に入る](https://yo4e.github.io/Viewrawe/)　·　[01と02を見比べる](https://yo4e.github.io/Viewrawe/02/compare.html)**

三角屋根の下にある小さな書斎。部屋の入口から机に近づき、紙の上の鉛筆を横からのぞき込めます。Viewrawe（ビューロー）は、遠くの景色から手元の紙の繊維まで、見ている範囲に合わせて描き分けるための独立した3D描画実験です。

[![実験02の実際の3D描画。糸綴じノートに置いた六角軸の鉛筆](docs/plates-02/pages.webp)](https://yo4e.github.io/Viewrawe/02/)

このページの画像はすべてChromeで実際の3D空間を描いたスナップショットです。制作時の参考用に生成した画像は含みません。**[スナップショット集を開く](docs/SNAPSHOTS.md)**

## 4der と Viewrawe

[4der](https://github.com/yo4e/4der) は、自分の周りに必要な情景を呼び出せる、小さなバーチャル創作空間の構想です。書き始めるときに机と窓のある部屋が現れ、休むときには手元のノートを残して窓の外が変わる。そんな空間で、手を伸ばした先のものをどこまで本物らしく描けるでしょうか。

Viewrawe はこの問いを、4der 本体から独立したリポジトリで研究しています。現在は一つの書斎で、視点・画角・ピントを変えながら観察できます。情景の入れ替え、PCへの入力、ノートへの筆記・保存は今後の課題です。

[4der の考え方とこの実験の位置づけ](docs/4DER.md)　·　[4der の研究課題](https://github.com/yo4e/4der/blob/main/docs/RESEARCH-AGENDA.md)　·　[関連研究の索引](https://github.com/yo4e/4der/blob/main/docs/RESEARCH.md)

## 実験03　机の上から屋根裏全体へ

| [読書用の眼鏡](https://yo4e.github.io/Viewrawe/03-preview/?view=folded) | [カップの縁と液面](https://yo4e.github.io/Viewrawe/03-preview/?view=coffee) |
| --- | --- |
| ![図鑑の上に折り畳んだ眼鏡](docs/plates-03/stages/94-folded.webp) | ![縁に沿って持ち上がった珈琲](docs/plates-03/03/coffee.webp) |
| [指先で磨かれたキー](https://yo4e.github.io/Viewrawe/03-preview/?view=keys) | [毛布の編み目](https://yo4e.github.io/Viewrawe/03-preview/?view=loops) |
| ![キーの表面の艶](docs/plates-03/03/keys.webp) | ![重なり合う糸と毛羽](docs/plates-03/03/loops.webp) |

画面下の「眼鏡」で[レンズを接写](https://yo4e.github.io/Viewrawe/03-preview/?view=eye)、右上の「？」から「眼鏡のつる」で[左右の耳当て](https://yo4e.github.io/Viewrawe/03-preview/?view=folded)を見られます。[開いた形の側面図](docs/plates-03/stages/89-temples.svg) は、3Dモデルを蝶番の軸で回して確かめたものです。[修正前後の画像と影の比較](docs/REPORT-03.md) も残しています。

紙と鉛筆で試した、手に取れる距離からの観察を家具や窓辺へ広げました。光の通り道を形状から事前に計算し、視点を変えるたびに必要な表面と映り込みを WebGL 2 で描きます。カメラが止まると、ピントから外れた場所のぼけや細い輪郭を少しずつ仕上げます。

[19地点の比較](https://yo4e.github.io/Viewrawe/03/compare.html)　·　[研究結果](docs/REPORT-03.md)　·　[描画の流れ](docs/ENGINE-03.md)　·　[制作記録](03/tools/README.md)　·　[旧プレビューのソース](https://github.com/yo4e/Viewrawe/tree/1819b4b7041385c4ff14266868a350a8915f2b5b)

## 実験02　紙と鉛筆

**[鉛筆の先](https://yo4e.github.io/Viewrawe/02/?view=tip)　·　[軸と箔](https://yo4e.github.io/Viewrawe/02/?view=cedar)　·　[糸綴じ](https://yo4e.github.io/Viewrawe/02/?view=seam)　·　[小口](https://yo4e.github.io/Viewrawe/02/?view=edge)　·　[接点を横から](https://yo4e.github.io/Viewrawe/02/?view=side)**

| 刃の通った木と、摩耗した黒鉛 | 持ち上がった紙の端と布張りの表紙 |
| --- | --- |
| [![鉛筆の接写](docs/plates-02/tip.webp)](https://yo4e.github.io/Viewrawe/02/?view=tip) | [![ノートの角](docs/plates-02/edge.webp)](https://yo4e.github.io/Viewrawe/02/?view=edge) |

軸が紙に触れる位置を合わせても、影の計算が粗いと鉛筆が浮いて見えました。そこで、紙面のうち鉛筆の下を特に細かく調べました。[比較ページ](https://yo4e.github.io/Viewrawe/02/compare.html)の「接地」では、同じ立体のまま光の計算密度を切り替えて見比べられます。

画面を一度押すと、押した場所にピントが合います。接写中に右上の回転ボタンを押してドラッグすると、紙の上へ回り込めます。

[実験結果と実測](docs/REPORT-02.md)　·　[設計と追試](docs/ENGINE-02.md)　·　[コード](02/)

## 実験01　屋根裏の書斎

[![窓際のライティングビューロー、曲げ木の椅子、毛布を掛けた一人掛けソファ](docs/plates/attic.webp)](https://yo4e.github.io/Viewrawe/)

最初の舞台は約3.84 × 4.10 mの書斎です。[机上](https://yo4e.github.io/Viewrawe/?view=bureau)では木目と日差し、[珈琲](https://yo4e.github.io/Viewrawe/?view=cup)では釉薬に映る窓、[編み地](https://yo4e.github.io/Viewrawe/?view=wool)では輪郭から突き出る毛羽を観察できます。家具や小道具は立体で、窓の外の山には遠景用のパノラマを使いました。PCの画面と時計は静止した意匠です。

| 木材の導管 | 毛布の毛羽と編み目 |
| --- | --- |
| ![机の木目](docs/plates/wood.webp) | ![ブランケットの毛羽](docs/plates/fibre.webp) |

[01の画像比較](https://yo4e.github.io/Viewrawe/compare.html)　·　[実験結果と実測](docs/REPORT.md)　·　[設計と追試](docs/ENGINE.md)　·　[01の確定コミット](https://github.com/yo4e/Viewrawe/tree/e2fb81bce242ec7784fe7cb68530d365c21170ed)

## 操作方法

| 操作 | Mac・PC | タッチ |
| --- | --- | --- |
| 見回す | 2本指で上下左右にスクロール、ドラッグ、矢印キー | 1本指でドラッグ |
| 歩く | W A S D。左 Shift でゆっくり移動 | 左下の丸をドラッグ |
| 高さを変える | Q で下へ、E で上へ | 観察位置を切り替え |
| 近づく | 見たいところをダブルクリック | ダブルタップ |
| ズーム | ピンチ、右の＋と−、Option または Alt とホイール | ピンチ、右の＋と− |
| 視点を戻す | Esc で全景。01は1〜6、02と03は1〜8で各視点 | 下の全景ボタン |
| 計測（03） | M または右上の FPS | 右上の FPS |
| 表示・画質 | H で表示切替、? で設定 | 右上の各ボタン |

接写から歩くと通路に戻ります。02と03の2本指スクロールは01と両軸とも逆向きです。右上の「？」で左右・上下を個別に01と同じ向きに戻せます。静止すると複数の標本を重ね、描画が終わると次の操作まで休止します。

WebGL 2 が必要です。03の全景に初めて入ったときの転送量は約25.11 MB。Apple M4 の Chrome（ヘッドレス、1280 × 800、DPR 2）で自動画質のまま動かしたとき、各3回の中央値は全景24.5 FPS、眼鏡全体34.4 FPS、レンズの接写32.8 FPSでした。[静止後の処理やデータ量の内訳](docs/MEASURE-03.md)も読めます。01の初期データは約11.8 MB。負荷が高い場合は「？」から軽量を選べます。実機iPhone、両眼VR、実写と見分けられないかどうかは未検証です。

## 何が分かったか

画角を絞るほど、主カメラに送る三角形を減らせました。画面の外の物体も、影や映り込みには寄与します。比較時には影と反射の条件を揃え、視野判定の有無だけを変えました。

| Apple M4・Chromeでの試験 | 全景で省いた割合 | 鉛筆の接写で省いた割合 | 除外前後のRGB差 |
| --- | ---: | ---: | --- |
| [01](docs/REPORT.md) | 12.7% | 95.5% | 4構図とも全画素一致 |
| [02](docs/REPORT-02.md) | 8.6% | 86.9% | 3構図とも全画素一致 |

各版でモデルや画角、解像度が違います。割合は各版内の全送信時からの削減率です。毛布のように、近づくほど新しい形状が必要になるものもあります。描画時間や消費メモリは別に測る必要があります。

## 関連研究と参考文献

- [先行研究と描画手法の選択](docs/RELATED.md) に、視錐台判定、画面外からの光、微小面の反射、サンプリング、将来の視線追跡をまとめています。
- [Physically Based Rendering, 4th ed.](https://pbr-book.org/4ed/Light_Sources/Area_Lights) の面光源と[レンズのモデル](https://pbr-book.org/4ed/Cameras_and_Film/Projective_Camera_Models)を、02の窓光と合焦の参考にしました。
- [Hoppe の視点依存LOD](https://hhoppe.com/proj/vdrpm/) と [Guenter らの視線追跡を使う描画](https://www.microsoft.com/en-us/research/publication/foveated-3d-graphics/) は、次にどの細部へ計算量を配分するかを考えるための比較対象です。

## ローカルで動かす

クローンしたディレクトリで次を実行し、[実験03](http://127.0.0.1:8017/03-preview/)、[実験02](http://127.0.0.1:8017/02/) または [実験01](http://127.0.0.1:8017/) を開きます。実行用ライブラリは同梱しており、ビルドは不要です。

```sh
python3 -m http.server 8017 --bind 127.0.0.1
```

形状と可視性のテストは Node.js 22 で `npm test`。02の継ぎ目と接触の検査は `node 02/tools/shapes.mjs` と `node 02/tools/contact.mjs`。光の再計算手順は [01](docs/ENGINE.md)、[02](docs/ENGINE-02.md)、[03](docs/ENGINE-03.md) にあります。

## 権利と素材

Viewrawe の独自コード、モデル、画像、文書は閲覧・評価用に公開しています。[権利表記](LICENSE) と [第三者の素材・出典](SOURCES.md) をご確認ください。

名前は View と raw、そして書き机を意味する bureau の響きから。
