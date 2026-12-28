# Viewrawe　研究案内

[書斎に入る](https://yo4e.github.io/Viewrawe/)　·　[スナップショット](SNAPSHOTS.md)　·　[実験03のリファレンスパック](reference-03/)　·　[リポジトリの入口](../README.md)

## 何を調べているのか

[4der と Viewrawe](4DER.md) では、必要な情景を身の回りに呼び出す構想と、この書斎で検証できる範囲を分けています。[先行研究と参考文献](RELATED.md)から、現在の描画手法と次に比較したい研究をたどれます。

## これからの研究

[将来課題](RESEARCH-AGENDA.md)では、VRで現実の書斎にいると感じられるかを、見る、動かす、使うという三つの段階で調べます。以下は計画中の項目です。

| 問い | 実験案 | 関連する資料 |
| --- | --- | --- |
| どこで実写と見分けられるか | [実物のカップと同じ机を描く](RESEARCH-AGENDA.md#reality) | [パストレーシング、実測材質、室内の再構成](RELATED.md#transport) |
| 頭を動かしたときも自然か | [PCでの左右の画像とVR実機の検証](RESEARCH-AGENDA.md#stereo) | [立体視](RELATED.md#perception)・[遅れと快適さ](RELATED.md#timing) |
| 物を動かして、翌日も使えるか | [鉛筆、カップ、眼鏡、本、椅子](RESEARCH-AGENDA.md#objects)・[書く、読む](RESEARCH-AGENDA.md#writing) | [把持と衝突](RELATED.md#handling)・[03の固定照明](ENGINE-03.md) |
| 今の画質を保ってどこまで軽くできるか | [画質と負荷の比較](RESEARCH-AGENDA.md#cost) | [03の7視点の実測](MEASURE-03.md) |

## 実験01〜03で確かめたこと

| 観察したいこと | 3Dで見る | 調べ方・結果 |
| --- | --- | --- |
| 窓台と左の額が接して見えた理由 | [入口](https://yo4e.github.io/Viewrawe/) | [立体と投影像の両方を検査](../03/tools/README.md#stage-95) |
| 折り畳んだ眼鏡の左右の曲げ | [図鑑の上](https://yo4e.github.io/Viewrawe/?view=folded) | [軸を開いたときの検査](../03/tools/README.md#stage-89)・[レンズの反射](../03/tools/README.md#stage-94) |
| 陶器やコーヒーに映る光 | [カップの内側](https://yo4e.github.io/Viewrawe/?view=coffee) | [液面](../03/tools/README.md#stage-39)・[釉薬](../03/tools/README.md#stage-41) |
| 鉛筆が紙から浮いて見える原因 | [接点を横から](https://yo4e.github.io/Viewrawe/02/?view=side) | [紙と鉛筆](REPORT-02.md)・[光の密度を切り替える](https://yo4e.github.io/Viewrawe/02/compare.html) |
| 近づくと本数が増える毛羽 | [最初の毛布](https://yo4e.github.io/Viewrawe/01/?view=wool) | [視野と距離の実測](REPORT.md)・[新しい編み目](../03/tools/README.md#stage-10) |
| 動かしている間と止まった後の負荷 | [計測欄付きの書斎](https://yo4e.github.io/Viewrawe/?meter=1) | [FPS、積算、転送量、描画メモリ](MEASURE-03.md) |

## 過去の画像・数値を読む

| 実験 | 結果 | 設計・追試 | 画像 | 計測データ |
| --- | --- | --- | --- | --- |
| 03　屋根裏の光 | [比較と課題](REPORT-03.md) | [構成](ENGINE-03.md) | [同じ19視点](https://yo4e.github.io/Viewrawe/03/compare.html)・[開発中の画像](plates-03/stages/) | [指標別の案内](metrics-03/README.md) |
| 02　紙と鉛筆 | [比較と課題](REPORT-02.md) | [構成](ENGINE-02.md) | [11組の比較](https://yo4e.github.io/Viewrawe/02/compare.html)・[記録](plates-02/) | [JSON](trials-02.json) |
| 01　屋根裏の書斎 | [比較と課題](REPORT.md) | [構成](ENGINE.md) | [条件の比較](https://yo4e.github.io/Viewrawe/compare.html)・[記録](plates/) | [JSON](trials.json) |

たとえば、主カメラに送る三角形を視野で選ぶと、全送信時から減った割合は 01 の全景で 12.7%、鉛筆の接写で 95.5% でした。02 では全景で 8.6%、鉛筆の接写で 86.9%。01 の 4 構図、02 の 3 構図でそれぞれ視野判定を切り替え、RGB が全画素一致することを確認しました。両版でモデル、画角、解像度が違います。描画時間やメモリの削減率はこの表からは分かりません。

画像は各実験で撮った 3D 描画です。制作段階の画像や形状検査図は、その段階の記録と一緒に掲載しています。過去の性能値は測定した版・機器ごとに読み分けてください。

## 実装と履歴

- [03 のソース案内](../03/README.md) と [制作・検証の記録](../03/tools/README.md)
- [01 の確定版](https://github.com/yo4e/Viewrawe/tree/e2fb81bce242ec7784fe7cb68530d365c21170ed)・[03 の初回プレビュー](https://github.com/yo4e/Viewrawe/tree/1819b4b7041385c4ff14266868a350a8915f2b5b)・[入口を切り替える前の版](https://github.com/yo4e/Viewrawe/tree/b27630b49b330644a5dee081a0885e569cf8a189)
- [権利表記](../LICENSE) と [ライブラリ・素材の出典](../SOURCES.md)
