# Viewrawe の先行研究と参考資料

[実験01からの描画](#view)　·　[実験03での検証](#tested)　·　[次の実験に向けた文献](#next)　·　[将来課題と試験方法](RESEARCH-AGENDA.md)

[4der の研究課題 第4節](https://github.com/yo4e/4der/blob/main/docs/RESEARCH-AGENDA.md) が掲げる、近くの布の繊維と窓の遠景を同じ空間で扱う実験。Viewrawe では、カメラから見える形、画面の中で見分けられる細部、画面の外から届く光を別々に扱う。

<a id="view"></a>

## ズームで増える情報

ここから「動かすときと、止まって見るとき」までは、[実験01の構成](ENGINE.md)を起点に読む。紙と鉛筆の照明は[実験02](ENGINE-02.md)で、室内の照明、反射、編み目の立体化は[実験03](ENGINE-03.md)で更新した。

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

<a id="tested"></a>

## 実験03で試したこと

- [机や本の奥を省く](../03/tools/README.md#stage-66)。Wonka と Schmalstieg の遮蔽領域を参考に、家具の内部に収まる板を使う。反射や屈折の視点には主画面の省略結果を流用しない。
- [明るいシェードを見落とさない](../03/tools/README.md#stage-59)。間接光を調べる方向の一部をランプの開口へ向け、通常の余弦重み付きの方向と組み合わせた。複数の確率分布から標本を取る場合の重み付けと、特に明るい点を再計算する効果を個別に調べた。
- [近景の糸](../03/tools/README.md#stage-10)と[窓の遠景](../03/tools/README.md#stage-82)。糸の重なりは近づいたときの立体で、遠い山の細部は拡大された方向の画像区画で補う。タッチ設定では転送に失敗した場合の表示も試験した。
- [操作中の輪郭](../03/tools/README.md#stage-70)と[静止した直後の像](../03/tools/README.md#stage-68)。前の表示をどこまで使うかと、新しく反射を計算する回数を別々に比較した。各項目から手法の出典と比較条件をたどれる。

<a id="next"></a>

## 次の実験に向けた文献

以下は研究・比較の候補。実験03に導入した方式や、手元の機材で再現した結果とは区別する。実験の順序は[将来課題](RESEARCH-AGENDA.md)にまとめた。

<a id="perception"></a>

### 現実と同じくらいに見えるか

まず読みたいのは、実物と表示した像を同じ装置で見比べた二つの実験だ。Viewrawe では、カップを正面から眺める段階、頭を動かす段階、自分で持つ段階へと条件を広げたい。

| 一次資料 | 調べたこと | 書斎での使い方と限界 |
| --- | --- | --- |
| Zhong ら（2021）[Reproducing Reality](https://www.cst.cam.ac.uk/~rkm38/pdfs/zhong2021_HDRMFS_display.pdf) | 明暗を広く表現でき、焦点距離を複数用意した立体表示装置で、実物の小物と再現像を直接比較 | 色、明暗、視差、焦点を揃える手順が参考になる。視点を固定した静物の試験なので、歩けるVR空間での識別率は別に測る |
| March ら（2026）[Quantifying reality of ultra-realistic 3-D displays](https://www.cl.cam.ac.uk/~rkm38/pdfs/march2026_vtt2.pdf) | 実物を基準に、表示の解像度とコントラストを変えて評価 | 眼鏡の細い縁が消える条件と、暗い机の下が潰れる条件を分ける。専用装置で得た画素密度を一律の合格値にしない |
| Muryy ら（2014）[Key characteristics of specular stereo](https://pmc.ncbi.nlm.nih.gov/articles/PMC4278431/) | 鏡面に映る像の両眼視差が、表面の奥行きだけでは決まらない理由を分析 | カップの輪郭は形状と照合し、映り込む窓は左右の目ごとに反射光を追って照合する |
| Hoffman ら（2008）[輻輳とピント調節の不一致](https://pmc.ncbi.nlm.nih.gov/articles/PMC2879326/) | 両目の向きが示す距離と目が焦点を合わせる距離の食い違いを実験で操作 | 手元の文字を読む試験では機器の光学系も記録する。映像のぼけだけを変えても、目が焦点を合わせる距離を制御したとはいえない |
| Luidolt ら（2020）[Gaze-Dependent Simulation of Light Perception in Virtual Reality](https://www.cg.tuwien.ac.at/research/publications/2020/luidolt-2020-lightperceptionVR/) | 視線と時間に応じた明暗への順応やまぶしさを模擬 | 窓から紙面に視線を戻す試験。視線計測がない場合は、向きを変えたカメラによる模擬と明記する |

<a id="timing"></a>

### 頭を動かしたときの遅れと快適さ

- [W3C WebXR Device API](https://www.w3.org/TR/webxr/) の各 `XRView` が持つ姿勢と投影行列を使う。`predictedDisplayTime` は表示の予測時刻で、実際の発光を観測した値ではない。[Choi ら（2018）](https://doi.org/10.3390/electronics7090171)は、回転の計測と画面の光の計測を組み合わせて遅れの時間変化を追った。機材がない段階では描画時間と実機の遅れを別の欄に記録する。
- [Wang ら（2023）のフレームレート比較](https://doi.org/10.1109/TVCG.2023.3247057)では、体験、課題の成績、酔いを調べた。[Kim ら（2018）のVRSQ](https://doi.org/10.1016/j.apergo.2017.12.016)はVR体験に伴う不快感を尋ねる尺度の候補。書斎での読書や物の移動については、自然さ、作業のしやすさ、不快感を独立に調べる。

<a id="transport"></a>

### 光をどこまで追うか

| 資料・候補 | 書斎で確かめたいこと |
| --- | --- |
| Blender の [Cycles](https://www.cycles-renderer.org/) と[光の計算方法](https://www.cycles-renderer.org/features/) | 机の一角を同じ寸法、カメラ、光源で用意し、多数の標本を積算する。紙の影や釉薬の映り込みを比べるオフラインの基準にする。実物の写真でも材質や露出のずれを確認する |
| [three-gpu-pathtracer](https://github.com/gkjohnson/three-gpu-pathtracer) | Three.js 側で比較する候補。[確認した版の説明](https://github.com/gkjohnson/three-gpu-pathtracer/blob/84b2d24e61701e1f7e6ccea3aba5afd475ca6379/README.md)では WebGPU 版は開発途上で、対応材質にも制限がある。03の独自シェーダーや視点で増える糸をそのまま渡せるとは限らない。まず共通の材質と固定した形で比べる。実装の[ライセンスはMIT](https://github.com/gkjohnson/three-gpu-pathtracer/blob/84b2d24e61701e1f7e6ccea3aba5afd475ca6379/LICENSE) |
| Ouyang ら（2021）[ReSTIR GI](https://research.nvidia.com/publication/2021-06_restir-gi-path-resampling-real-time-path-tracing)・[Eurographics 掲載版](https://diglib.eg.org/items/ae55c04f-4832-48af-b60a-95fecd62d0ce) | 多重反射した間接光の経路を、近隣の画素や過去のフレームから選び直す。鉛筆を上げた瞬間に見える紙面で、少ない標本でのノイズと古い影の残り方を測る |
| Lin ら（2022）[GRIS と ReSTIR PT](https://research.nvidia.com/labs/rtr/publication/lin2022generalized/) | 相関のある標本の再利用を扱い、拡散・鏡面反射を含む経路に広げる。レンズの縁で経路を再利用できる範囲、急に向きを変えたときのちらつき、計算の偏りを調べる |
| Majercik ら（2019）[動的な拡散間接光の計算（DDGI）](https://jcgt.org/published/0008/02/01/) | 空間の複数地点で間接光を更新し、遮蔽を考慮して補間する。椅子を引いた後の壁や床に試し、薄い本を突き抜けたような光漏れと、接触部で別に必要な精度を調べる |

ReSTIR PT の[論文第9節](https://graphics.cs.utah.edu/research/projects/gris/sig22_GRIS.pdf#page=15)の測定は GeForce RTX 3090、1920 × 1080。[実験03の測定](MEASURE-03.md)は Apple M4、Chrome、WebGL 2。WebGPU で試す場合も、同じ速度や利用可能な機能を仮定せず、同じ視点と解像度で画質、更新時間、メモリを測り直す。

### 材質を測る・実在する部屋を再構成する

- **反射の測定とモデル化**　[MERL BRDF Database](https://www.merl.com/research/downloads/BRDF) は、入射方向と観察方向による反射の変化を100種類の材質で測った資料。[Burley の Disney BRDF](https://www.disneyanimation.com/publications/physically-based-shading-at-disney/) は測定値とモデルのずれを調べながら反射特性を設計した例。木、紙、布、陶器は対象の実物も角度を変えて撮影し、光沢の幅や色を比べる。糸の重なりや紙の透けは別に評価する。
- **同じ部屋を別の角度から見る**　[Kerbl らの 3D Gaussian Splatting（2023）](https://repo-sam.inria.fr/fungraph/3d-gaussian-splatting/) は、多視点で撮影した場面を新しい視点から再現する比較候補。撮影に使わなかった位置で比べる。次に本を取り除いた跡や光源の変更を試し、視点を変える能力と、物を独立に編集できる範囲を分けて記録する。
- **光を変える・物を加える**　Lin らの [IRIS（CVPR 2025）](https://irisldr.github.io/) は、視点を変えて撮った複数の低ダイナミックレンジ画像から、形状、表面材質、場所ごとの照明、カメラの応答を推定する。[著者公開版](https://arxiv.org/abs/2401.12977)の再照明と物体挿入を参考に、光を変えても机の木目に元の影が残らないかを調べる。把持や衝突に使う形は個別に検証する。

<a id="handling"></a>

### 手でつかむ・置く

[WebXR の入力](https://www.w3.org/TR/webxr/#xrinputsource-interface)では、対応する入力源の `gripSpace` と握る操作を手がかりにできる。追跡した手と、机に当たって止まるはずの指がずれたときには、[Jacobs ら（2012）の指と物体の接触モデル](https://www.uni-weimar.de/fileadmin/user/fak/medien/professuren/Virtual_Reality/documents/publications/2012-IEEE-3DUI-God-Hand.pdf)が参考になる。[Rapier の剛体と衝突形状](https://rapier.rs/docs/user_guides/javascript/rigid_bodies/)はブラウザでの比較候補。まず同じ手の軌跡で、追従の遅れ、指のめり込み、置いた後の安定性を比べる。

### 出典と利用条件

ここで追加した論文、データ、外部実装は参照のみ。[MERL の配布版](https://zenodo.org/records/8101681)は[登録情報](https://api.datacite.org/dois/10.5281/zenodo.8101681)で [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/) と表示される。再配布時にはクレジット、ライセンスへのリンク、変更の明示、改変物を共有する場合の継承条件を確認する。今回の資料追加で[Viewrawe の権利表記](../LICENSE)や[同梱素材](../SOURCES.md)に変更はない。

## 表示負荷と情景の切り替えに関する文献

- **形状の詳細度と遮蔽。** 01では毛羽の密度を変え、椅子や房の基本形状は固定した。[Hoppe の視点依存 LOD](https://hhoppe.com/proj/vdrpm/)に沿って、房の簡略化による輪郭のずれを画素単位で測る。家具の陰に隠れた物体の描画を省く場合は、[遮蔽判定の発行負荷と応答待ち](https://developer.nvidia.com/gpugems/gpugems2/part-i-geometric-complexity/chapter-6-hardware-occlusion-queries-made-useful)も比較に含める。
- **情景の切り替え。** 01と02では起動時に素材を読み込む。03で試した窓の区画読み込みを室内の素材へも広げたい。[テクスチャストリーミング](https://dev.epicgames.com/documentation/unreal-engine/texture-streaming-overview-for-unreal-engine?lang=en-US)を導入するなら、見える面の投影サイズとメモリ予算から読み込む解像度を決め、急な振り向きで粗い画像が残る時間も測る。
- **視線に応じた描画。** [Guenter ら](https://www.microsoft.com/en-us/research/publication/foveated-3d-graphics/)は視線を追跡し、注視点から離れるほど標本を減らした。書斎に視線追跡はない。将来の VR では、両眼それぞれの視野、視線移動から高精細表示までの遅れ、周辺視野のちらつきを実機で評価したい。
