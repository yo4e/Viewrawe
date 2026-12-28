# 03　屋根裏の光のソース案内

[体験する](https://yo4e.github.io/Viewrawe/)　·　[研究案内](../docs/README.md)　·　[構成と追試](../docs/ENGINE-03.md)　·　[開発記録](tools/README.md)

## 表示までの流れ

1. [入口](index.html) が [main.js](main.js) を読み込みます。[engine.js](engine.js) が GPU、材質、シーン、事前計算した光を組み合わせます。
2. [scene.js](scene.js) が [室内の部品](objects/) を並べます。寸法は主に mm で記述し、ワールド座標には m を使います。紙と鉛筆は [実験02](../02/) のモデルを引き継ぎます。
3. [形状の集約](../src/cluster.js) で、材質と位置ごとに頂点をまとめます。[計算済みの光](light/) は頂点の順序にも依存します。モデルの移動でも照明や反射を見直します。
4. [可視性](screening.js)、[窓外の画像](horizon.js)、[平面反射](mirrors.js)、[材質のシェーダー](shaders/) を使って描きます。[film.js](film.js) が標本を積算して表示します。

| 変更したいもの | 主なファイル |
| --- | --- |
| 視点と操作 | [視点表](views.js)・[視点一覧](atlas.js)・[移動とズーム](navigation.js)・[方向設定と案内](guide.js) |
| 入口と案内の見た目 | [HTML](index.html)・[案内](guide.css)・[視点一覧](atlas.css)・[計測欄](readings.css) |
| FPS・通信量 | [値の集計](instruments.js)・[表示](readings.js)・[照合](tools/benchmark.mjs) |
| 版ごとの比較 | [ページ](compare.html)・[操作](compare.js)・[19視点と画像の版](plates.js) |
| 造形、採光、反射 | [部品](objects/)・[材質](materials.js)・[計算器](tools/light.cpp)・[反射の収録](tools/probe.mjs) |
| 更新範囲の絞り込み | [眼鏡と鉢の復元](tools/RECOVERY.md)・[額縁と壁](tools/README.md#stage-95) |

## 入口と公開

編集するプレイヤーの正本は `03/index.html` です。ルートの `index.html` と `03-preview/index.html` は [edition.py](tools/edition.py) が生成します。ルートだけ `base` が異なり、3D資産は3つの入口で同じ URL を使います。旧版は [01](../01/index.html) と [02](../02/index.html) にあります。01 のソース、共用ライブラリと素材は [src](../src/)、[vendor](../vendor/)、[assets](../assets/) に残しています。

リポジトリのルートで作業します。新規のモジュールは先に Git の管理対象に追加します。版の更新にはプレビューのコミットを含む履歴が必要です。試遊には必要ありません。

```sh
python3 -B 03/tools/edition.py --write
python3 -B 03/tools/edition.py
npm test
node 03/tools/frames.mjs
node 03/tools/hanging.mjs
node 03/tools/compare.mjs
```

### ブラウザでの確認

Chrome と `playwright-core` が解決できる開発環境で、次を一つずつ実行します。テスト側でローカル配信用サーバーを起動します。`--live` を付けると GitHub Pages が対象です。`--touch` は Chrome でのタッチ模擬です。

```sh
node 03/tools/controls.mjs
node 03/tools/entrances.mjs
node 03/tools/entrances.mjs --touch
node 03/tools/journey.mjs --home
node 03/tools/journey.mjs --home --touch
node 03/tools/folded_entry.mjs --home
```

- [controls](tools/controls.mjs) は方向別の入力、投影された目印、反転の保存、カーソル、ズーム中心を検査します。
- [entrances](tools/entrances.mjs) は「？」から過去の実験を訪れ、戻る操作と比較ページからの再入室を調べます。
- [journey](tools/journey.mjs) は一般の試遊画面で視点一覧、歩行、ピント、回り込み、拡大、計測欄をたどります。
- [folded_entry](tools/folded_entry.mjs) は眼鏡への共有リンクで、表示されたデータ量とブラウザ側の集計を照合します。
