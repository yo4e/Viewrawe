# 視界に合わせて書斎を描く

[4der の研究課題 第4節](https://github.com/yo4e/4der/blob/main/docs/RESEARCH-AGENDA.md) が掲げる、近くの布の繊維と窓の遠景を同じ空間で扱う実験。Viewrawe では、カメラから見える形、画面の中で見分けられる細部、画面の外から届く光を別々に扱う。

## ズームで増える情報

同じ机でも、部屋の入口から眺めるときと、鉛筆の先にズームしたときでは必要な精度が変わる。画面中央でカメラに正対する長さ `s` の線分は、奥行き `z`、垂直画角 `θ`、描画高さ `H` のとき、透視投影でおよそ `H × s / (2 × z × tan(θ/2))` 画素を占める。立ち位置が同じでも、画角を狭めれば線を描く画素が増える。

- **輪郭を作る形。** ブランケットの垂れ方、房、革の縫い目は[立体で作る](../src/seats.js)。細かな編み目は生成した色と法線で表す。光沢を左右するさらに小さな凹凸は、微小面の向きの分布で近似できる。[PBRT の微小面モデル](https://pbr-book.org/4ed/Reflection_Models/Roughness_Using_Microfacet_Theory) を踏まえ、[材質](../src/surface.js)には金属度と粗さを扱う [MeshStandardMaterial](https://threejs.org/docs/pages/MeshStandardMaterial.html) を採用した。法線だけで描く糸は、真横から見ても輪郭には現れない。
- **輪郭を越える毛羽。** ブランケットに近づき、長さ 0.5 mm の繊維が一画素ほどになると、[面ごとの立体の毛羽](../src/fibre.js)を生成し始める。毛羽は先細りの曲がった短い帯で、毛の向きと長さにばらつきを持たせる。根元の色と光は編み地から取り、投影サイズに応じて本数を変える。毛羽同士の影は省き、接触部の陰には下地の深度を使う。
- **画素に収まる模様。** 遠くで一画素に多くの編み目が入ると、細かい模様が縞やちらつきに化ける。縮小画像の段階を選ぶミップマップを使い、斜めに見る天板のように一画素が細長い範囲を覆う場合は、対応環境で異方性フィルタを使う。[PBRT の画像フィルタ比較](https://pbr-book.org/4ed/Textures_and_Materials/Image_Texture) が示す、向きによって必要な精度が違う問題への対処である。ズームでは新しい画角で再描画する。元のテクスチャが持つ細部には上限がある。

## 画面外の物体が残す光

カップを拡大して窓枠が画面から消えても、机には窓枠の影が落ち、釉薬には窓の光が映る。このため、処理ごとに違う範囲を参照する。

| 処理 | 書斎で使う範囲と限界 |
| --- | --- |
| 主カメラ | [材質と位置でまとめた形状](../src/cluster.js)の外接箱を[視錐台と照合](https://threejs.org/docs/pages/Frustum.html)し、視野から完全に外れるまとまりを除く。さらに大きな形状の中では、三角形を指すインデックスを小さな領域ごとにまとめ、領域単位で再判定する。視野内で机に隠れる物体はこの判定を通り得る。 |
| 直射光の影 | [光源からの深度比較と PCF](https://developer.nvidia.com/gpugems/gpugems/part-ii-lighting-and-shadows/chapter-11-shadow-map-antialiasing)で影の境界を滑らかにする。太陽と机上灯には光源ごとのシャドウマップを作り、光と物が静止している間は再利用する。 |
| 鏡面反射 | [公開前](../src/probe.js)に室内の一点から全周を描き、[粗さ別にぼかした環境マップ](https://threejs.org/docs/pages/PMREMGenerator.html)を作る。室内を箱に見立てて反射方向を補正する。近くの小物の映り込みや斜天井の位置にはずれが残り得る。 |
| 拡散光 | [事前計算](../tools/bake.cpp)で室内の三角形を[階層化した外接箱](https://pbr-book.org/4ed/Primitives_and_Intersection_Acceleration/Bounding_Volume_Hierarchies)に収め、窓まで光が通るかを調べる。各頂点から半球上に光線を飛ばし、最初に当たる面からの一回反射を見積もる。多重反射の一部は補助光で近似する。 |

[Sloan らの事前計算放射輝度伝達](https://www.microsoft.com/en-us/research/publication/precomputed-radiance-transfer-real-time-rendering-dynamic-low-frequency-lighting-environments/)は照明の変化に対する応答を保存する。書斎は照明を固定し、結果の RGB を頂点ごとに保存する。家具を動かす場合は、影と反射を更新し、間接光の再計算も必要になる。動的な大域照明は今後の課題である。

## 動かすときと、止まって見るとき

操作中は[動的解像度](https://dev.epicgames.com/documentation/en-us/unreal-engine/dynamic-resolution-in-unreal-engine)の考え方を取り入れ、フレーム間隔に応じて描画解像度を調整する。ブラウザのフレーム間隔には描画以外の待ち時間も含まれる。

静止時は[Halton 列](https://pbr-book.org/4ed/Sampling_and_Reconstruction/Halton_Sampler)で画素内の標本位置を少しずつずらし、同じ構図の描画を平均する。視点や画角が変われば積算をやり直す。細い輪郭のぎざつきを減らす処理で、光の反射回数は増えない。鉛筆と紙の接点などの陰は[画面空間の遮蔽](https://www.casual-effects.com/research/McGuire2011AlchemyAO/VV11AlchemyAO.pdf)を参考に、周辺の深度から補う。この補正が参照できるのは画面に現れた面に限られる。

## 実験03で試したこと

- [机や本の奥を省く](../03/tools/README.md#stage-66)。Wonka と Schmalstieg の遮蔽領域を参考に、家具の内部に収まる板を使う。反射や屈折の視点には主画面の省略結果を流用しない。
- [明るいシェードを見落とさない](../03/tools/README.md#stage-59)。間接光を調べる方向の一部をランプの開口へ向け、通常の余弦重み付きの方向と組み合わせた。複数の確率分布から標本を取る場合の重み付けと、特に明るい点を再計算する効果を個別に調べた。
- [近景の糸](../03/tools/README.md#stage-10)と[窓の遠景](../03/tools/README.md#stage-82)。糸の重なりは近づいたときの立体で、遠い山の細部は拡大された方向の画像区画で補う。タッチ設定では転送に失敗した場合の表示も試験した。
- [操作中の輪郭](../03/tools/README.md#stage-70)と[静止した直後の像](../03/tools/README.md#stage-68)。前の表示をどこまで使うかと、新しく反射を計算する回数を別々に比較した。各項目から手法の出典と比較条件をたどれる。

## 次に比べること

- **形状の詳細度と遮蔽。** 01では毛羽の密度を変え、椅子や房の基本形状は固定した。[Hoppe の視点依存 LOD](https://hhoppe.com/proj/vdrpm/)に沿って、房の簡略化による輪郭のずれを画素単位で測る。家具の陰に隠れた物体の描画を省く場合は、[遮蔽判定の発行負荷と応答待ち](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-6-hardware-occlusion-queries-made-useful)も比較に含める。
- **情景の切り替え。** 01と02では起動時に素材を読み込む。03で試した窓の区画読み込みを室内の素材へも広げたい。[テクスチャストリーミング](https://dev.epicgames.com/documentation/unreal-engine/texture-streaming-overview-for-unreal-engine?lang=en-US)を導入するなら、見える面の投影サイズとメモリ予算から読み込む解像度を決め、急な振り向きで粗い画像が残る時間も測る。
- **視線に応じた描画。** [Guenter ら](https://www.microsoft.com/en-us/research/publication/foveated-3d-graphics/)は視線を追跡し、注視点から離れるほど標本を減らした。書斎に視線追跡はない。将来の VR では、両眼それぞれの視野、視線移動から高精細表示までの遅れ、周辺視野のちらつきを実機で評価したい。
