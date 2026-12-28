# Viewrawe の素材とライセンス

## 配布物

- 描画基盤は [Three.js r180](https://github.com/mrdoob/three.js/tree/r180)。npm の three@0.180.0 から three.module.min.js を three.module.js に改名し、three.core.min.js と同梱。examples/jsm/geometries/RoundedBoxGeometry.js の import だけを相対パスにした。[MIT の許諾文と著作権表示](vendor/THREE-LICENSE.txt)を同梱している。
- 表面と遠景の元画像は下表の [Poly Haven の CC0 アセット](https://polyhaven.com/license)。各行のリンクで作品・作者・CC0 表示を確認できる。[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/) の範囲で加工・再配布。ウェブサイトのサムネイルや紹介文は同梱しない。
- 室内の全モデル、ノート PC の壁紙、絨毯、植物画、紙面、陶器、装丁、編み地などは本作のコードから生成した。文字には描画時の環境のシステム書体を使用し、フォントファイルを配布していない。音声、音楽、動画素材、実在の私物のスキャンは使用していない。
- 測定用の Playwright Core、Chrome、NumPy、Pillow、コンパイラは開発環境で使う。ウェブ配信物には含まれない。

| 元アセット | 作者 | 用途・出力 |
| --- | --- | --- |
| [American Walnut Veneer](https://polyhaven.com/a/american_walnut_veneer) | Jenelle van Heerden | 家具・建具の木目。grain |
| [Old Wooden Floor 01](https://polyhaven.com/a/old_wooden_floor_01) | Charlotte Baglioni、Dario Barresi | 床板。boards |
| [Wood Table](https://polyhaven.com/a/wood_table) | Dimitrios Savva | 古材の梁。timber |
| [Plastered Wall 02](https://polyhaven.com/a/plastered_wall_02) | Charlotte Baglioni | 壁と天井の漆喰。lime |
| [Alps Field](https://polyhaven.com/a/alps_field) | Andreas Mischok | 窓の外の遠景。現像済みの正距円筒図を縮小し alps.webp に収録。実験03は同じ撮影の [2K Radiance HDR](https://dl.polyhaven.org/file/ph-assets/HDRIs/hdr/2k/alps_field_2k.hdr) から照明計算用の角度別の光量と太陽を 03/tools/alps.bin に集約 |

## 変換と再現

通常の実行に変換は不要。各素材ページで 2K（漆喰のみ 1K）の JPG を選び、Diffuse、nor_gl、Rough を作業用フォルダに保存する。ファイル名は素材 ID と種類をハイフンで結ぶ。たとえば american_walnut_veneer-Diffuse.jpg。Alps Field は Tonemapped JPG を alps_field.jpg とする。対応は https://api.polyhaven.com/files/ に各素材 ID を続けて確認できる。

実験03で追加した照明データは [environment.py](03/tools/environment.py) で再生成できる。配布元の2K HDRファイルと照合する。実際に空が撮影された場所の室内照度の再現を意図していない。薄雲による散乱と透過率は創作上の設定。[計算過程と実測](03/tools/README.md) に記録する。

元画像のフォルダから [tools/pack.py](tools/pack.py) を Python 3、NumPy と Pillow で実行。色の平均とコントラストを調整し、木材を再着色できるようにした。末尾が -nr のファイルは法線 XY と粗さを RGB に格納している。cloth、velvet、paper、leather はこのスクリプトで数値的に生成した。assets/indirect.bin は光の数値、assets/reflection.webp は上記の素材を配置した室内から計算した反射用のアトラス。docs/plates の画像はブラウザで描いた本作の比較記録。

## 実験02

実験01の部屋、ライブラリ、素材を継承した。紙の繊維、綴じ糸、鉛筆の刻印・塗膜・削り跡、消しゴム、木材の導管を [02](02/) のコードで作成。文字にはブラウザから利用できるシステム書体を使う。追加のフォントファイルは同梱していない。[光のデータ](02/light/)はこの立体から計算し、比較画像にはブラウザの描画結果を使用した。制作時に内蔵画像生成で作った独立した参考画像は、色と構図を検討するための資料で、配信データと比較画像には含まれない。元の素材のライセンスと本リポジトリの [権利表記](LICENSE) を継続する。

## 実験03

机、金具、陶器、眼鏡、書籍、家屋、草木、布などの追加立体は本作のコードから構成した。植物画、装丁、画面上の山湖、織りや土の細部も自作。外の山は上表の Alps Field、室内の表面は上表の素材と独自の手続き的な模様を使う。実験写真はこの3D空間のブラウザ出力である。

- 窓ガラスの屈折率と減衰に M. Rubin (1985), [Optical properties of soda lime silica glasses](https://doi.org/10.1016/0165-1633(85)90052-8) の透明ガラスの値を使用。[refractiveindex.info のデータ](https://github.com/polyanskiy/refractiveindex.info-database/blob/master/database/data/glass/misc/soda-lime/nk/Rubin-clear.yml)（[CC0 1.0](https://creativecommons.org/publicdomain/zero/1.0/)）から3波長を選び、計算した係数と照合用の値のみを記録した。
- 手法の参照先と制作上の仮定を [実験記録](03/tools/README.md) に記した。既存の素材のクレジットと [プロジェクトの権利表記](LICENSE) は実験03にも適用する。

[03/valley/](03/valley/) は上表と同一の [Alps Field の現像済み原版](https://dl.polyhaven.org/file/ph-assets/HDRIs/extra/Tonemapped%20JPG/alps_field.jpg)（Andreas Mischok、Poly Haven、CC0）から、遠景の一部を [valley.py](03/tools/valley.py) で区画に分けて WebP に変換した。配布元の画像のメタデータは引き継がない。室内のモデルや窓の反射には使用していない。
