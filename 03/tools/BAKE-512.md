# 実験03　静的照明 512-A の再現条件

[マニフェスト](bake-512.json) ・ [シーンの照合](scene_id.py) ・ [計算結果の照合](check_bake.py) ・ [実験ノート](README.md)

**CPU 計算は分離できる設計。別の OS や VM で実行した実績はまだない。** 以下は最初の高密度計算の途中を記録したもの。現行の公開版や最新のモデルに流用する手順ではない。

後日、保存済みのデータを基に [512-R で残り 2 面だけを再計算する方法](RECOVERY.md) を追加した。以下は 512-A の保存記録として残す。

## 保存できた範囲

2026-12-27 23:33:07 UTC に作業領域から `bash work/v3/final.sh 512` で開始。元の `W` は `work/v3` の絶対パス、`O` は `$W/hi`。実際の計算ディレクトリはリポジトリのルート。優先度を下げる `nice` は開始時に失敗している。処理は通常の優先度で始まった。下表の秒数は `light` 開始からの累積経過時間で、フレーム描画時間や個々の処理時間とは異なる。

| 確認した最後の行までの処理順 | 累積秒 | 出力 |
| --- | ---: | --- |
| 空間分割 → 窓と器具 → 反射 1 回 → 反射 2 回 → 頂点 | 2,106.27 | `hi/vertices.bin` と `hi/sun.bin` |
| 床板 | 3,851.67 | `boards.rgba` |
| ラグ | 5,927.26 | `rug.rgba` |
| 机の近景 | 6,098.18 | `desk.rgba` |
| 紙 | 6,303.39 | `book.rgba` |
| 鉛筆の接点 | 6,924.96 | `point.rgba` |
| 天板全体 | 8,017.33 | `wide.rgba` |
| 本の表紙 | 8,315.32 | `cover.rgba` |
| 引き出し → キーボードと封筒 | 完了記録なし | `cabinet.rgba` と `deck.rgba` は以前の試作を除外 |

停止時点でログに完了行があるのは頂点と受光面 9 枚中 7 枚。コード上は次に引き出しを計算する。内部のどの画素に達したかは不明。後段の梱包、細い溝の計算、断面と距離の計算は未確認。既存の `03/light/` は試作段階の別のデータ。

**プロセス停止はディスクへの保存ではない。** [light.cpp](light.cpp) は浮動小数点の照明場 `field` をそのまま受光面へ渡す。`vertices.bin` は表示用に量子化されている。別のマシンで 8 枚目から同じ精度で続きを実行できる仕組みはない。移す場合は別の空の作業場所で最初から計算する。元の計算を再開できる場合は二重起動しない。新規の計算を始めるまで、元のシーン、実行ファイル、出力先を上書きしない。

## 入力の固定

- 計算用には JSON の `sources` にある追跡済み 15 ファイルと、作業領域から **`work/v3/scene.dat` 1 個** が必要。`03/tools/alps.bin` は窓の光に使うので相対パスを保持する。照合ツールと JSON も同じ階層に置く。元のバイナリ、ログ、その他の中間画像、ブラウザ、GPU、アカウント情報はいらない。
- Git の記録から書き出し直前のコミットは `3b6eeda`、停止時点は `c64cbe3`。未コミットの差がなかった保証はない。入力は下の実ファイルと JSON の SHA-256 で判定する。
- 別案として、書き出し時の版の独立した作業ツリーで `node 03/tools/export.mjs /別の空の場所/scene.dat` を使える。`03/loom.bin` と `03/warp.bin` を含むモデルの全依存ファイルが必要。新しく書き出したものは **両方のハッシュが一致した場合だけ** 512-A と呼ぶ。追加予定の鉢土など形状を変更したら別の計算番号にする。
- CPU はリトルエンディアン、32 ビット整数、IEEE 754 の単精度、`sizeof(V) == 12` を想定。C++17 とスレッド、Python 3 と WebP 対応の Pillow を使う。異なる処理系の標準ライブラリ、積和演算、数学関数の差は未検証。コンパイラ、オプション、CPU、スレッド上限とログを実行ごとに保存する。

| シーンの項目 | 512-A |
| --- | --- |
| バイト数 | 150,483,944 |
| まとまり / 頂点 / 三角形 | 536 / 3,188,406 / 6,162,329 |
| 遮蔽計算に残った三角形 | 6,126,450 |
| ファイル全体の SHA-256 | `93a0f8f0184489ba90a4f66faa2d77a9cfe9c3015ce13693d3d90af43cb8d65d` |
| 順序を含めた形状の SHA-256 | `b2705379649c52640d9ba116aea339501622ec6097f862d29607706a0f28aafb` |

形状のハッシュは、グループ数に続いて各グループの頂点数・三角形数・材質タグ、位置列・法線列・三角形のインデックス列を**ファイル順のまま**読む。全体のハッシュにはさらに反射率、引き出し 16 面とキーボード等 6 面の配置表が入る。頂点数だけ同じ別の配列に照明を当てると別の場所の影が出る。表示直前に葉の縁を細分する場合も、照明を渡す前の列と比較する。

## 別環境で再計算する場合の手順

再開を決めた後、入力のコピーだけが入った隔離先を `W` に指定する。下の `mkdir` は前回出力のある場所なら失敗させる。元の作業フォルダでは実行しない。

```sh
set -eu
: "${W:?set W to an isolated absolute directory containing only scene.dat}"
O="$W/hi"
mkdir "$O"
python3 -B 03/tools/check_bake.py
python3 -B 03/tools/scene_id.py "$W/scene.dat" --expect 03/tools/bake-512.json --mib 10

clang++ -O3 -std=c++17 -pthread 03/tools/light.cpp -o "$W/light"
"$W/light" "$W/scene.dat" "$O/vertices.bin" 512 \
  "$W/desk.rgba" "$W/book.rgba" "$W/point.rgba" "$W/wide.rgba" \
  "$W/cover.rgba" "$W/deck.rgba" "$W/cabinet.rgba" "$W/boards.rgba" "$W/rug.rgba" \
  >"$W/light.log" 2>&1

python3 -B 03/tools/check_bake.py --raw "$W" --lighting "$O" --log "$W/light.log"
python3 03/tools/fields.py "$W" "$O"
clang++ -O3 -std=c++17 -pthread 03/tools/slots.cpp -o "$W/slots"
"$W/slots" "$W/scene.dat" "$O/vertices.bin" "$W/slots.ppm" 1536 check
python3 - "$W/slots.ppm" "$O/slots.webp" <<'PY'
import sys
from PIL import Image
with Image.open(sys.argv[1]) as image:
    image.save(sys.argv[2], lossless=True, method=6)
PY
clang++ -O3 -std=c++17 -pthread 03/tools/envelope.cpp -o "$W/layers"
clang++ -O3 -std=c++17 -pthread 03/tools/distance.cpp -o "$W/distance"
"$W/layers" "$W/scene.dat" "$W/envelope.rgba" 2
"$W/distance" "$W/envelope.rgba" "$W/volume.rgba"
python3 03/tools/section.py "$W/volume.rgba" "$O/envelope.webp"
python3 -B 03/tools/check_bake.py --raw "$W" --lighting "$O" --packed
```

`light`、`slots`、`layers` の並列区間は `min(4, max(1, hardware_concurrency()))` ワーカー。`distance` は 4。マシンのコア数を増やしても、この版では同時に使うワーカーは増えない。基本値 512 はすべての画素で同じ本数の光線を投げる意味ではない。頂点の直接光には材質に応じて 512 または 1,024、反射は 512 と 256 を割り当てる。受光面では二分した推定の差を調べ、鉛筆の接点付近に 1,024、選び直した一部に 1,536 を使う。細い溝は 1,536、断面の倍率は 2。

## 採用前の判定

1. **入力**　両方の SHA-256、頂点の内訳、配置表が合うこと。`scene_id.py` は 128 KiB ずつ読み、BVH の構築もレンダリングも行わない。
2. **未圧縮値**　`check_bake.py` は元の 15 ファイル、指定時は完了済みの 7 枚と頂点・太陽の 2 ファイルを照合する。机の 3 点、天板の 3 点、鉛筆の 2 点を原点から行優先の RGBA8 で確認する。例として机 `(38,49)` は `53 52 52 128`、`(470,400)` は `121 119 117 213`。窓の方位は `sun.bin` の回転 −2.808351 rad、方向 (−0.423172, 0.670165, −0.609758)、強度 (0.656324, 0.609415, 0.536207)、半径 0.032 rad。いずれも表示用に色変換する前の値。
3. **異なる場合**　同じファイルサイズや数点の一致だけで採用しない。処理系の違いでもハッシュが変わりうる。入力が合うことを先に確認し、異なる出力は別に保管して差の場所と各チャンネルの誤差分布を調べる。未完の引き出しとキーボードはまだ完全一致の照合先がない。`--packed` が検査するのは 11 枚の WebP の形式と寸法まで。`--log` は 9 面の再計算の完了行・順序・寸法・サンプル予算を調べ、途中のログを拒む。元画像との画素照合も必要。
4. **表示**　別の検証用ツリーで 13 個の CPU 出力を一組で扱う。`node 03/tools/sunlight.mjs` と `node 03/tools/keylight.mjs "$W/deck.rgba"` を実行し、別工程の WebGL 反射プローブ 13 地点も揃える。描画側のコードと露出、画面寸法、カメラ、サンプル数を固定して `?view=bureau` で天板・紙と接点、`?view=window` で桟と窓台の半影・外の方角、`?view=tip` で芯の接地を比較する。机と窓の撮影位置・注視点・縦画角は JSON に収録。これらの比較画像はまだ 512-A の確定記録ではない。
5. **窓光の独立検算**　必要に応じて [radiometry.cpp](radiometry.cpp) を同じオプションで別途コンパイルし、引数 `"$W/scene.dat" 2048 23 sill afternoon` と `"$W/scene.dat" 2048 23 desktop afternoon` で窓台と机を調べる。各 59 × 37 点で面積サンプリングの参照値に対する平均・RMSE・最大誤差を比べる。この検算の 23 サンプルは 512-A 本体の予算とは別。
