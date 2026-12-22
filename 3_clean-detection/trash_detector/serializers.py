from __future__ import annotations

from collections import Counter
from pathlib import Path
from typing import Any

from .types import DetectionReport


def to_frontend_payload(
    report: DetectionReport,
    image_size: tuple[int, int] | None = None,
    crop_url_prefix: str | None = None,
    elapsed_sec: float | None = None,
) -> dict[str, Any]:
    """DetectionReport をフロントエンド描画向けの辞書（JSON 化可能）へ変換する。"""
    labels = [item.label_ja or item.raw_label for item in report.passed]
    counts = dict(Counter(labels).most_common())

    items: list[dict[str, Any]] = []
    for rank, item in enumerate(report.passed, start=1):
        box = item.box
        items.append(
            {
                "rank": rank,
                "label": item.label_ja or item.raw_label,
                "raw_label": item.raw_label,
                "level": item.level,
                "confidence": item.confidence,
                "change_score": item.change_score,
                "box": {
                    "xmin": box.xmin,
                    "ymin": box.ymin,
                    "xmax": box.xmax,
                    "ymax": box.ymax,
                    "width": max(0.0, box.xmax - box.xmin),
                    "height": max(0.0, box.ymax - box.ymin),
                },
                "crop_path": item.crop_path,
                "crop_url": _build_crop_url(item.crop_path, crop_url_prefix),
            }
        )

    payload: dict[str, Any] = {
        "summary": {
            "total": len(report.passed),
            "counts": counts,
            "change_rate": report.change_rate,
            "border_match_rate": report.border_match_rate,
            "raw_total_count": report.raw_total_count,
            "elapsed_sec": elapsed_sec,
        },
        "items": items,
        "artifacts": {
            "heatmap_path": report.heatmap_path,
            "annotated_before_path": report.annotated_before_path,
        },
    }
    if image_size is not None:
        payload["image"] = {"width": image_size[0], "height": image_size[1]}
    return payload


def _build_crop_url(crop_path: str | None, crop_url_prefix: str | None) -> str | None:
    if not crop_path or not crop_url_prefix:
        return None
    return f"{crop_url_prefix.rstrip('/')}/{Path(crop_path).name}"