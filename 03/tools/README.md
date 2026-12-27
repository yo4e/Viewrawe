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
