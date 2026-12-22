from __future__ import annotations

from pathlib import Path
from typing import Any

import numpy as np
from PIL import Image

from .detector import create_detector_pipeline, detect_in_rois, load_labels
from .image_diff import DiffConfig, compute_prob_diff
from .postprocess import assign_crops, evaluate_candidates
from .roi import build_roi_image, extract_change_rois
from .types import DetectionReport
from .visualizer import save_annotated_image


def run_detection(
    before_path: str | Path,
    after_path: str | Path,
    labels_path: str | Path,
    output_dir: str | Path = "outputs",
    model_id: str = "google/owlv2-base-patch16-ensemble",
    raw_threshold: float = 0.05,
    min_score: float = 0.15,
    min_change_score: float = 0.08,
    diff_config: DiffConfig = DiffConfig(),
    detector_pipe: Any | None = None,
    roi_prob_threshold: float = 0.10,
    morph_iterations: int = 1,
    min_blob_pixels: int = 50,
    roi_padding_ratio: float = 0.10,
    mask_outside_roi: bool = True,
    mask_dilate_iterations: int = 1,
    mask_fill_color: tuple[int, int, int] = (128, 128, 128),
    nms_iou_threshold: float | None = 0.45,
    nms_containment_threshold: float | None = 0.80,
    save_rejected_crops: bool = False,
) -> DetectionReport:
    """Before/After 画像から片付けられた物体を検出し、DetectionReport を返す。"""
    out_dir = Path(output_dir)
    crops_dir = out_dir / "crops"
    rois_dir = out_dir / "rois"
    crops_dir.mkdir(parents=True, exist_ok=True)
    rois_dir.mkdir(parents=True, exist_ok=True)

    before_img = Image.open(before_path).convert("RGB")
    after_img = Image.open(after_path).convert("RGB")
    img_w, img_h = before_img.size

    # 1. Before / After の差分確率マップを作成
    diff = compute_prob_diff(before_img, after_img, diff_config)
    heatmap_path = out_dir / "heatmap.png"
    diff.heatmap.save(heatmap_path)

    # 2. モルフォロジー変換で ROI を抽出し、背景をマスクした切り出し画像を生成
    rois, kept_mask = extract_change_rois(
        prob_map=diff.prob_map,
        img_w=img_w,
        img_h=img_h,
        prob_threshold=roi_prob_threshold,
        morph_iterations=morph_iterations,
        min_blob_pixels=min_blob_pixels,
        padding_ratio=roi_padding_ratio,
        mask_dilate_iterations=mask_dilate_iterations,
    )
    Image.fromarray(kept_mask.astype(np.uint8) * 255).save(out_dir / "cleaned_mask.png")

    roi_images: list[Image.Image] = []
    for roi_idx, roi in enumerate(rois):
        roi_img = build_roi_image(
            before_img=before_img,
            roi=roi,
            mask_outside_roi=mask_outside_roi,
            mask_fill_color=mask_fill_color,
        )
        roi_img.save(rois_dir / f"roi_{roi_idx:02d}.png")
        roi_images.append(roi_img)

    # 3. 各 ROI を OWLv2 で検出して元画像座標へ戻す
    labels = load_labels(labels_path)
    if rois and detector_pipe is None:
        detector_pipe = create_detector_pipeline(model_id)

    raw_preds, raw_total_count = detect_in_rois(
        roi_images=roi_images,
        rois=rois,
        img_size=(img_w, img_h),
        labels=labels,
        detector_pipe=detector_pipe,
        raw_threshold=raw_threshold,
    )

    # 4. 変化度・スコアによる判定と、クラス横断 NMS（IoU + 包含率）
    passed, nms_suppressed, rejected = evaluate_candidates(
        raw_preds=raw_preds,
        labels=labels,
        prob_map=diff.prob_map,
        img_size=(img_w, img_h),
        min_score=min_score,
        min_change_score=min_change_score,
        nms_iou_threshold=nms_iou_threshold,
        nms_containment_threshold=nms_containment_threshold,
    )

    # 5. crop 保存と結果画像の描画
    passed_out, nms_out, rejected_out = assign_crops(
        before_img=before_img,
        passed=passed,
        nms_suppressed=nms_suppressed,
        rejected=rejected,
        labels=labels,
        crops_dir=crops_dir,
        save_rejected_crops=save_rejected_crops,
    )
    annotated_path = save_annotated_image(
        before_img=before_img,
        rois=rois,
        passed=passed_out,
        nms_suppressed=nms_out,
        rejected=rejected_out,
        labels=labels,
        out_path=out_dir / "annotated_before.png",
    )

    return DetectionReport(
        change_rate=diff.change_rate,
        border_match_rate=diff.border_match_rate,
        raw_total_count=raw_total_count,
        passed=passed_out,
        candidates=[*passed_out, *nms_out, *rejected_out],
        heatmap_path=str(heatmap_path),
        annotated_before_path=annotated_path,
    )