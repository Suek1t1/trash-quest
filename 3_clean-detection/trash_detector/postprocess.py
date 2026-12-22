from __future__ import annotations

from dataclasses import replace
from pathlib import Path
import re

import numpy as np
from PIL import Image

from .detector import RawPrediction
from .types import BoundingBox, CandidateDetection, CleanupLabel


def evaluate_candidates(
    raw_preds: list[RawPrediction],
    labels: list[CleanupLabel],
    prob_map: np.ndarray,
    img_size: tuple[int, int],
    min_score: float = 0.15,
    min_change_score: float = 0.08,
    nms_iou_threshold: float | None = 0.45,
    nms_containment_threshold: float | None = 0.80,
) -> tuple[list[CandidateDetection], list[CandidateDetection], list[CandidateDetection]]:
    """生検出結果をフィルタ・NMS 処理し、(passed, nms_suppressed, rejected) を返す。"""
    img_w, img_h = img_size
    by_prompt = {lbl.prompt: lbl for lbl in labels}
    by_norm = {lbl.prompt.strip().lower(): lbl for lbl in labels}

    passed_raw: list[CandidateDetection] = []
    rejected: list[CandidateDetection] = []

    for pred in raw_preds:
        meta = _lookup_meta(pred.raw_label, by_prompt, by_norm)
        change_score = _box_change_score(pred.box, img_w, img_h, prob_map)

        if meta is None:
            status = "LABEL_MISMATCH"
        elif pred.score < min_score:
            status = "LOW_SCORE"
        elif change_score < min_change_score:
            status = "LOW_DIFF"
        else:
            status = "PASSED"

        item = CandidateDetection(
            raw_label=pred.raw_label,
            label_ja=meta.label_ja if meta else None,
            level=meta.level if meta else None,
            confidence=pred.score,
            change_score=change_score,
            box=pred.box,
            status=status,
            crop_path=None,
        )
        if status == "PASSED":
            passed_raw.append(item)
        else:
            rejected.append(item)

    if nms_iou_threshold is not None or nms_containment_threshold is not None:
        passed_kept, nms_suppressed = _apply_nms(
            passed_raw,
            iou_threshold=nms_iou_threshold,
            containment_threshold=nms_containment_threshold,
        )
    else:
        passed_kept, nms_suppressed = list(passed_raw), []

    passed_kept.sort(key=lambda c: c.change_score * c.confidence, reverse=True)
    return passed_kept, nms_suppressed, rejected


def assign_crops(
    before_img: Image.Image,
    passed: list[CandidateDetection],
    nms_suppressed: list[CandidateDetection],
    rejected: list[CandidateDetection],
    labels: list[CleanupLabel],
    crops_dir: Path,
    save_rejected_crops: bool = False,
) -> tuple[list[CandidateDetection], list[CandidateDetection], list[CandidateDetection]]:
    """検出枠の切り抜き画像を保存し、crop_path を埋めた各リストを返す。"""
    by_prompt = {lbl.prompt: lbl for lbl in labels}
    by_norm = {lbl.prompt.strip().lower(): lbl for lbl in labels}

    passed_out: list[CandidateDetection] = []
    for rank, item in enumerate(passed, start=1):
        meta = _lookup_meta(item.raw_label, by_prompt, by_norm)
        slug = _safe_slug(meta.id if meta else item.raw_label)
        crop_path = _save_crop(before_img, item.box, crops_dir / f"{rank:02d}_{slug}_passed.png")
        passed_out.append(replace(item, crop_path=crop_path))

    nms_out: list[CandidateDetection] = []
    for idx, item in enumerate(nms_suppressed):
        crop_path = (
            _save_crop(before_img, item.box, crops_dir / f"nms_{idx:02d}.png")
            if save_rejected_crops
            else None
        )
        nms_out.append(replace(item, crop_path=crop_path))

    rejected_out: list[CandidateDetection] = []
    for idx, item in enumerate(rejected):
        crop_path = (
            _save_crop(before_img, item.box, crops_dir / f"rej_{idx:02d}_{item.status.lower()}.png")
            if save_rejected_crops
            else None
        )
        rejected_out.append(replace(item, crop_path=crop_path))

    return passed_out, nms_out, rejected_out


def _lookup_meta(
    raw_label: str,
    by_prompt: dict[str, CleanupLabel],
    by_norm: dict[str, CleanupLabel],
) -> CleanupLabel | None:
    return by_prompt.get(raw_label) or by_norm.get(raw_label.strip().lower())


def _box_change_score(box: BoundingBox, img_w: int, img_h: int, prob_map: np.ndarray) -> float:
    map_h, map_w = prob_map.shape
    x0 = max(0, int(box.xmin / max(img_w, 1) * map_w))
    y0 = max(0, int(box.ymin / max(img_h, 1) * map_h))
    x1 = min(map_w, max(x0 + 1, int(np.ceil(box.xmax / max(img_w, 1) * map_w))))
    y1 = min(map_h, max(y0 + 1, int(np.ceil(box.ymax / max(img_h, 1) * map_h))))
    region = prob_map[y0:y1, x0:x1]
    return float(region.mean()) if region.size > 0 else 0.0


def _box_iou(a: BoundingBox, b: BoundingBox) -> float:
    inter = _intersection_area(a, b)
    if inter <= 0.0:
        return 0.0
    denom = _box_area(a) + _box_area(b) - inter
    return inter / denom if denom > 0.0 else 0.0


def _box_containment(a: BoundingBox, b: BoundingBox) -> float:
    inter = _intersection_area(a, b)
    if inter <= 0.0:
        return 0.0
    min_area = min(_box_area(a), _box_area(b))
    return inter / min_area if min_area > 0.0 else 0.0


def _box_area(box: BoundingBox) -> float:
    return max(0.0, box.xmax - box.xmin) * max(0.0, box.ymax - box.ymin)


def _intersection_area(a: BoundingBox, b: BoundingBox) -> float:
    ix0 = max(a.xmin, b.xmin)
    iy0 = max(a.ymin, b.ymin)
    ix1 = min(a.xmax, b.xmax)
    iy1 = min(a.ymax, b.ymax)
    return max(0.0, ix1 - ix0) * max(0.0, iy1 - iy0)


def _apply_nms(
    items: list[CandidateDetection],
    iou_threshold: float | None,
    containment_threshold: float | None,
) -> tuple[list[CandidateDetection], list[CandidateDetection]]:
    ordered = sorted(items, key=lambda c: c.confidence, reverse=True)
    kept: list[CandidateDetection] = []
    suppressed: list[CandidateDetection] = []
    for item in ordered:
        duplicated = any(
            (iou_threshold is not None and _box_iou(item.box, k.box) >= iou_threshold)
            or (
                containment_threshold is not None
                and _box_containment(item.box, k.box) >= containment_threshold
            )
            for k in kept
        )
        if duplicated:
            suppressed.append(item)
        else:
            kept.append(item)
    return kept, suppressed


def _save_crop(
    before_img: Image.Image,
    box: BoundingBox,
    out_path: Path,
    padding_ratio: float = 0.1,
) -> str:
    w, h = before_img.size
    bw = box.xmax - box.xmin
    bh = box.ymax - box.ymin
    x0 = max(0, int(box.xmin - bw * padding_ratio))
    y0 = max(0, int(box.ymin - bh * padding_ratio))
    x1 = min(w, int(box.xmax + bw * padding_ratio))
    y1 = min(h, int(box.ymax + bh * padding_ratio))
    crop = before_img.crop((x0, y0, max(x0 + 1, x1), max(y0 + 1, y1)))
    crop.save(out_path)
    return str(out_path)


def _safe_slug(text: str) -> str:
    return re.sub(r"[^a-zA-Z0-9_-]+", "_", text).strip("_") or "unknown"