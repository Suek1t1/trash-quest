from __future__ import annotations

import argparse
from collections import Counter
import json
import time
import unicodedata

from PIL import Image

from .main import run_detection
from .serializers import to_frontend_payload


def main() -> None:
    parser = argparse.ArgumentParser(description="Local zero-shot trash detector")
    parser.add_argument("--before", required=True, help="Path to BEFORE image")
    parser.add_argument("--after", required=True, help="Path to AFTER image")
    parser.add_argument("--labels", default="labels.json", help="Path to labels.json")
    parser.add_argument("--out", default="outputs", help="Output directory")
    parser.add_argument("--raw-threshold", type=float, default=0.05)
    parser.add_argument("--min-score", type=float, default=0.15)
    parser.add_argument("--min-change-score", type=float, default=0.08)
    parser.add_argument("--roi-prob-threshold", type=float, default=0.10)
    parser.add_argument("--min-blob-pixels", type=int, default=50)
    parser.add_argument("--roi-padding-ratio", type=float, default=0.10)
    parser.add_argument("--mask-dilate-iterations", type=int, default=1)
    parser.add_argument("--no-mask-outside", action="store_true", help="Disable gray background masking")
    parser.add_argument("--nms-iou-threshold", type=float, default=0.45)
    parser.add_argument("--nms-containment-threshold", type=float, default=0.80)
    parser.add_argument("--save-rejected-crops", action="store_true")
    parser.add_argument("--format", choices=("table", "json"), default="table")
    parser.add_argument("--crop-url-prefix", default=None, help="URL prefix for crop_url in JSON output")
    args = parser.parse_args()

    start = time.perf_counter()
    report = run_detection(
        before_path=args.before,
        after_path=args.after,
        labels_path=args.labels,
        output_dir=args.out,
        raw_threshold=args.raw_threshold,
        min_score=args.min_score,
        min_change_score=args.min_change_score,
        roi_prob_threshold=args.roi_prob_threshold,
        min_blob_pixels=args.min_blob_pixels,
        roi_padding_ratio=args.roi_padding_ratio,
        mask_outside_roi=not args.no_mask_outside,
        mask_dilate_iterations=args.mask_dilate_iterations,
        nms_iou_threshold=args.nms_iou_threshold,
        nms_containment_threshold=args.nms_containment_threshold,
        save_rejected_crops=args.save_rejected_crops,
    )
    elapsed_sec = time.perf_counter() - start

    if args.format == "json":
        with Image.open(args.before) as img:
            image_size = img.size
        payload = to_frontend_payload(
            report,
            image_size=image_size,
            crop_url_prefix=args.crop_url_prefix,
            elapsed_sec=elapsed_sec,
        )
        print(json.dumps(payload, ensure_ascii=False, indent=2))
        return

    items = [(item.label_ja or item.raw_label, item.confidence) for item in report.passed]
    _print_summary(items, elapsed_sec)


def _display_width(text: str) -> int:
    return sum(2 if unicodedata.east_asian_width(ch) in ("F", "W") else 1 for ch in text)


def _pad_right(text: str, width: int) -> str:
    return text + " " * max(0, width - _display_width(text))


def _pad_left(text: str, width: int) -> str:
    return " " * max(0, width - _display_width(text)) + text


def _print_summary(items: list[tuple[str, float]], elapsed_sec: float) -> None:
    print("=== 検出結果 ===")
    if not items:
        print("検出された物体はありませんでした。")
    else:
        idx_w = len(str(len(items)))
        name_w = max(_display_width(name) for name, _ in items)
        for idx, (name, confidence) in enumerate(items, start=1):
            print(f"{idx:>{idx_w}}. {_pad_right(name, name_w)}  confidence: {confidence * 100:.1f}%")

    print()
    print("=== 集計 ===")
    counts = Counter(name for name, _ in items)
    total = len(items)
    rows = counts.most_common() if counts else [("(なし)", 0)]

    col_name_w = max(
        _display_width("検出物"),
        _display_width("合計"),
        *(_display_width(name) for name, _ in rows),
    )
    col_count_w = max(_display_width("個数"), len(str(total)))

    print(f"| {_pad_right('検出物', col_name_w)} | {_pad_left('個数', col_count_w)} |")
    print(f"| {'-' * col_name_w} | {'-' * col_count_w} |")
    for name, count in rows:
        print(f"| {_pad_right(name, col_name_w)} | {_pad_left(str(count), col_count_w)} |")
    print(f"| {'-' * col_name_w} | {'-' * col_count_w} |")
    print(f"| {_pad_right('合計', col_name_w)} | {_pad_left(str(total), col_count_w)} |")

    print()
    print(f"実行時間: {elapsed_sec:.2f}秒")


if __name__ == "__main__":
    main()