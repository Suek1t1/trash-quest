from __future__ import annotations

from dataclasses import dataclass
import json
from pathlib import Path
from typing import Any

from PIL import Image
from transformers import pipeline

from .roi import RoiRegion
from .types import BoundingBox, CleanupLabel


@dataclass(frozen=True)
class RawPrediction:
    raw_label: str
    score: float
    box: BoundingBox


def detect_in_rois(
    roi_images: list[Image.Image],
    rois: list[RoiRegion],
    img_size: tuple[int, int],
    labels: list[CleanupLabel],
    detector_pipe: Any,
    raw_threshold: float = 0.05,
) -> tuple[list[RawPrediction], int]:
    """各 ROI 画像に OWLv2 を適用し、Before 全体座標へ戻した生検出結果を返す。"""
    candidate_prompts = [lbl.prompt for lbl in labels]
    if not rois or not candidate_prompts:
        return [], 0

    img_w, img_h = img_size
    preds: list[RawPrediction] = []
    raw_total_count = 0

    for roi_img, roi in zip(roi_images, rois, strict=True):
        rx0, ry0, _, _ = roi.rect
        raw_preds = detector_pipe(
            roi_img,
            candidate_labels=candidate_prompts,
            threshold=raw_threshold,
        )
        raw_total_count += len(raw_preds)

        for pred in raw_preds:
            b = pred["box"]
            box = BoundingBox(
                xmin=max(0.0, float(b["xmin"]) + rx0),
                ymin=max(0.0, float(b["ymin"]) + ry0),
                xmax=min(float(img_w), float(b["xmax"]) + rx0),
                ymax=min(float(img_h), float(b["ymax"]) + ry0),
            )
            preds.append(
                RawPrediction(
                    raw_label=str(pred["label"]),
                    score=float(pred["score"]),
                    box=box,
                )
            )

    return preds, raw_total_count


def load_labels(labels_path: str | Path) -> list[CleanupLabel]:
    raw = json.loads(Path(labels_path).read_text(encoding="utf-8"))
    return [
        CleanupLabel(
            id=item["id"],
            label_ja=item["label_ja"],
            prompt=item["prompt"],
            level=item["level"],
        )
        for item in raw
    ]


def create_detector_pipeline(
    model_id: str = "google/owlv2-base-patch16-ensemble",
) -> Any:
    return pipeline("zero-shot-object-detection", model=model_id)