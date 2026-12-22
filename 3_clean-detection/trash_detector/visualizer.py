from __future__ import annotations

from pathlib import Path

from PIL import Image, ImageDraw

from .roi import RoiRegion
from .types import CandidateDetection, CleanupLabel

_STATUS_COLORS = {
    "PASSED": "#10b981",
    "LOW_DIFF": "#f59e0b",
    "LOW_SCORE": "#64748b",
    "LABEL_MISMATCH": "#ef4444",
}
_ROI_COLOR = "#38bdf8"
_NMS_COLOR = "#a855f7"


def save_annotated_image(
    before_img: Image.Image,
    rois: list[RoiRegion],
    passed: list[CandidateDetection],
    nms_suppressed: list[CandidateDetection],
    rejected: list[CandidateDetection],
    labels: list[CleanupLabel],
    out_path: str | Path,
) -> str:
    """ROI と各ステータスのバウンディングボックスを重ねて画像保存する。"""
    by_prompt = {lbl.prompt: lbl for lbl in labels}
    by_norm = {lbl.prompt.strip().lower(): lbl for lbl in labels}

    annotated = before_img.copy()
    draw = ImageDraw.Draw(annotated)

    for roi in rois:
        rx0, ry0, rx1, ry1 = roi.rect
        draw.rectangle([rx0, ry0, rx1, ry1], outline=_ROI_COLOR, width=4)

    for item in rejected:
        meta = _lookup_meta(item.raw_label, by_prompt, by_norm)
        color = _STATUS_COLORS.get(item.status, "#64748b")
        name = meta.id if meta else item.raw_label
        caption = f"{name} {item.confidence * 100:.1f}% / d{item.change_score * 100:.0f}%"
        _draw_box(draw, item, color=color, width=2, caption=caption)

    for item in nms_suppressed:
        meta = _lookup_meta(item.raw_label, by_prompt, by_norm)
        name = meta.id if meta else item.raw_label
        caption = f"NMS {name} {item.confidence * 100:.1f}%"
        _draw_box(draw, item, color=_NMS_COLOR, width=2, caption=caption)

    for rank, item in enumerate(passed, start=1):
        meta = _lookup_meta(item.raw_label, by_prompt, by_norm)
        name = meta.id if meta else item.raw_label
        caption = f"#{rank} {name} {item.confidence * 100:.1f}% / d{item.change_score * 100:.0f}%"
        _draw_box(draw, item, color=_STATUS_COLORS["PASSED"], width=3, caption=caption)

    path = Path(out_path)
    annotated.save(path)
    return str(path)


def _lookup_meta(
    raw_label: str,
    by_prompt: dict[str, CleanupLabel],
    by_norm: dict[str, CleanupLabel],
) -> CleanupLabel | None:
    return by_prompt.get(raw_label) or by_norm.get(raw_label.strip().lower())


def _draw_box(
    draw: ImageDraw.ImageDraw,
    item: CandidateDetection,
    color: str,
    width: int,
    caption: str,
) -> None:
    box = item.box
    draw.rectangle([box.xmin, box.ymin, box.xmax, box.ymax], outline=color, width=width)
    draw.text((box.xmin + 4, max(0.0, box.ymin - 16)), caption, fill=color)