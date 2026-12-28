# 実験03の計測データ

[研究案内](../README.md)　·　[実験の概要](../REPORT-03.md)　·　[測定条件](../MEASURE-03.md)　·　[追試](../ENGINE-03.md)

このフォルダには異なる開発段階の記録があります。ブラウザの転送量、描画に渡した形状、光の推定誤差の単位はそれぞれ異なります。

| 対象 | ファイル | 読み方 |
| --- | --- | --- |
| 新しいトップの自動画質 | [7 視点の集計](home/summary.csv)・[1,008 フレーム](home/frames.csv)・[通信](home/totals.csv) | [791b1a0](https://github.com/yo4e/Viewrawe/tree/791b1a0dae99b8c59468ce61ccbc4f97cd532719) を全景から測定。眼鏡への [直接入室](home/entry.json) は別試行 |
| 入口、紙、カップなどの比較画像 | [comparison.csv](comparison.csv) | 02 と 03 の19組。視点、画角、ピント、画素数、画像の SHA-256 |
| 窓の左右にある植物画 | [局所の更新](hanging-residual.csv)・[反射](hanging-reflections.csv)・[手元](hanging-local.json) と [公開トップ](hanging-pages.json) の形状照合 | [掛け直し](../../03/tools/README.md#stage-95) の各反復で、照明値が前回からどれだけ変わったか |
| 移動中の FPS と解像度 | [横](desktop/)・[縦模擬](portrait/)・[計測表示なし](hidden/)・[接写](objects/) | [測定時のプレイヤー](https://github.com/yo4e/Viewrawe/tree/bbb234002daa4bb1d8a27f7bf32edd2fb51bd76e)。各回の `frames.csv` は描画時刻、`requests.csv` は初回・拡大後・再読込を分けた累計 |
| 画面外の形状と描画回数 | [横](occlusion.csv)・[縦](occlusion-touch.csv)・[WebGL との照合](draws.csv) | [可視性と精度](../REPORT-03.md) の条件で撮った記録 |
| 描画と記憶領域 | [確保要求](footprint.csv) | API に要求したサイズ。OS が報告するアプリ全体のメモリと区別する |
| 眼鏡と鉢の照明 | [領域の境界](boundary.csv)・[反復](residual.csv)・[表紙](cover.csv)・[鉢土](bed.csv) | [局所の計算条件](../../03/tools/RECOVERY.md)。室内全体を再計算した場合との差は未測定 |
| 過去の照明の復元 | [22区画](heldout.csv)・[ブラウザ照合](alignment-pages.json) | [計算時と表示時の照合](../ENGINE-03.md) は額の移動前の記録 |
| レンズの中の反射 | [横](paths.csv)・[縦](paths-touch.csv)・[8ビットでの再試験](ldr.csv) | [レンズの接写](../../03/tools/README.md#stage-94) で検査した光路 |

## 以前の測定を検算する

同じ書斎でも HTML、画像やコードが変わればファイルサイズは変わります。以下はリポジトリのルートで実行し、当時のファイルサイズを Git 履歴から読み取る方法です。追加の作業ツリーは不要です。

```sh
python3 -B 03/tools/check_trials.py docs/metrics-03/home
python3 -B 03/tools/check_traffic.py docs/metrics-03/home --revision 791b1a0dae99b8c59468ce61ccbc4f97cd532719
for name in desktop portrait hidden objects
do
  python3 -B 03/tools/check_trials.py "docs/metrics-03/$name"
  python3 -B 03/tools/check_traffic.py "docs/metrics-03/$name" --revision bbb234002daa4bb1d8a27f7bf32edd2fb51bd76e
done
```

`check_trials.py` は記録単体で検算できます。`check_traffic.py` に `--revision` を指定しない場合は現在のファイルを参照します。
