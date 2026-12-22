# clean-detection (`trash_detector`)

Before / After の2枚の画像から「片付けられた物体」を推定する、ローカル完結型のゼロショット物体検出パイプライン（OWLv2 + 差分 ROI 抽出）。

## ディレクトリ構成

- `trash_detector/main.py`: 全体の処理フロー（`run_detection`）
- `trash_detector/image_diff.py`: Before / After の輝度・色差から変化確率マップとヒートマップを生成
- `trash_detector/roi.py`: 二値化・モルフォロジー変換（Opening → Closing）による ROI 抽出と背景グレーマスク合成
- `trash_detector/detector.py`: ラベル読込、OWLv2（`google/owlv2-base-patch16-ensemble`）による ROI 単位推論、元画像座標への復元
- `trash_detector/postprocess.py`: `change_score` 算出、ステータス分類、クラス横断 NMS（IoU + 包含率）、切り抜き画像保存
- `trash_detector/visualizer.py`: `annotated_before.png` への枠線・キャプション描画
- `trash_detector/serializers.py`: `DetectionReport` をフロントエンド向け JSON（座標・幅高さ・ラベル・集計）へ変換
- `trash_detector/cli.py`: CLI エントリポイント（`table` / `json` 出力切り替え）
- `trash_detector/types.py`: 共通データ型定義
- `trash_detector/inspect_prob_map.py`: OWLv2 を実行せずに `prob_map` の値を可視化する検証ツール

## 実行方法

### CLI（表形式）

```bash
rm -rf outputs/
python -m trash_detector.cli \
  --before samples/before.jpg \
  --after samples/after.jpg
```

### フロント向け JSON 出力の確認

```bash
rm -rf outputs/
python -m trash_detector.cli \
  --before samples/before.jpg \
  --after samples/after.jpg \
  --format json \
  --crop-url-prefix /outputs/crops
```

### 差分マップのみ確認（OWLv2 未実行）

```bash
python -m trash_detector.inspect_prob_map \
  --before samples/before.jpg \
  --after samples/after.jpg
```

## 主な出力物

- `outputs/heatmap.png`: 変化確率ヒートマップ
- `outputs/cleaned_mask.png`: ノイズ除去・面積フィルタ後の保持マスク
- `outputs/rois/roi_XX.png`: 背景マスク済みの ROI 入力画像
- `outputs/annotated_before.png`: ROI（水色）・通過（緑）・NMS 抑制（紫）・除外（灰/橙/赤）枠の重畳画像
- `outputs/crops/`: 通過候補の切り抜き画像（`01_<id>_passed.png` の連番が結果順位と対応）

## バックエンド組み込み時の呼び出し例

```python
from trash_detector.detector import create_detector_pipeline
from trash_detector.main import run_detection
from trash_detector.serializers import to_frontend_payload

# サーバー起動時に1回だけロードして使い回す
pipe = create_detector_pipeline()

report = run_detection(
    before_path="samples/before.jpg",
    after_path="samples/after.jpg",
    labels_path="labels.json",
    detector_pipe=pipe,
)
payload = to_frontend_payload(report, crop_url_prefix="/outputs/crops")
```