from __future__ import annotations

import argparse
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFont
from scipy import ndimage

from .image_diff import DiffConfig, compute_prob_diff


def main() -> None:
    parser = argparse.ArgumentParser(description="Inspect prob_map values without running OWLv2")
    parser.add_argument("--before", required=True, help="Path to BEFORE image")
    parser.add_argument("--after", required=True, help="Path to AFTER image")
    parser.add_argument("--out", default="outputs/prob_debug", help="Output directory")
    parser.add_argument("--low-threshold", type=float, default=0.05, help="Blob extraction threshold")
    parser.add_argument("--min-pixels", type=int, default=5, help="Minimum blob area in map pixels")
    parser.add_argument("--cell-size", type=int, default=10, help="Grid cell size on prob_map")
    args = parser.parse_args()

    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    before_img = Image.open(args.before).convert("RGB")
    after_img = Image.open(args.after).convert("RGB")
    diff = compute_prob_diff(before_img, after_img, DiffConfig())
    prob_map = diff.prob_map

    _save_grayscale(prob_map, out_dir / "prob_gray.png", scale=4)
    _save_grid_overlay(before_img, prob_map, out_dir / "prob_grid.png", cell=max(1, args.cell_size), scale=5)
    _save_threshold_compare(
        prob_map,
        out_dir / "mask_compare.png",
        thresholds=(0.10, 0.15, 0.20, 0.35),
        scale=2,
    )

    blobs = _analyze_blobs(
        prob_map,
        low_threshold=args.low_threshold,
        min_pixels=max(1, args.min_pixels),
    )
    _save_blobs_overlay(before_img, prob_map, blobs, args.low_threshold, out_dir / "prob_blobs.png", scale=4)

    _print_stats(prob_map, diff.change_rate, diff.border_match_rate, blobs, args.low_threshold)
    print()
    print(f"保存先: {out_dir}/ (prob_gray.png, prob_grid.png, prob_blobs.png, mask_compare.png)")


def _load_font(size: int) -> ImageFont.ImageFont | ImageFont.FreeTypeFont:
    try:
        return ImageFont.load_default(size=size)
    except TypeError:
        return ImageFont.load_default()


def _value_color(v: float) -> str:
    if v >= 0.35:
        return "#fb923c"  # 現行しきい値以上 (オレンジ)
    if v >= 0.25:
        return "#facc15"  # 黄
    if v >= 0.15:
        return "#38bdf8"  # 水色
    return "#cbd5e1"      # 薄灰


def _save_grayscale(prob_map: np.ndarray, path: Path, scale: int = 4) -> None:
    gray = np.clip(prob_map * 255.0, 0, 255).astype(np.uint8)
    img = Image.fromarray(gray)
    img = img.resize((prob_map.shape[1] * scale, prob_map.shape[0] * scale), Image.Resampling.NEAREST)
    img.save(path)


def _save_grid_overlay(
    before_img: Image.Image,
    prob_map: np.ndarray,
    path: Path,
    cell: int = 10,
    scale: int = 5,
) -> None:
    map_h, map_w = prob_map.shape
    out_w, out_h = map_w * scale, map_h * scale
    base = np.asarray(before_img.resize((out_w, out_h), Image.Resampling.BILINEAR), dtype=np.float32) * 0.45
    canvas = Image.fromarray(np.clip(base, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(canvas)
    font = _load_font(max(10, int(cell * scale * 0.32)))

    for gy in range(0, map_h, cell):
        for gx in range(0, map_w, cell):
            x0, y0 = gx * scale, gy * scale
            x1, y1 = min(map_w, gx + cell) * scale, min(map_h, gy + cell) * scale
            draw.rectangle([x0, y0, x1 - 1, y1 - 1], outline="#334155", width=1)

            vmax = float(prob_map[gy : gy + cell, gx : gx + cell].max())
            val_pct = int(round(vmax * 100))
            if val_pct < 1:
                continue

            text = str(val_pct)
            bbox = draw.textbbox((0, 0), text, font=font)
            tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
            tx = x0 + (x1 - x0 - tw) / 2 - bbox[0]
            ty = y0 + (y1 - y0 - th) / 2 - bbox[1]
            draw.text((tx, ty), text, fill=_value_color(vmax), font=font)

    canvas.save(path)


def _save_threshold_compare(
    prob_map: np.ndarray,
    path: Path,
    thresholds: tuple[float, float, float, float] = (0.10, 0.15, 0.20, 0.35),
    scale: int = 2,
) -> None:
    map_h, map_w = prob_map.shape
    tw, th = map_w * scale, map_h * scale
    sheet = Image.new("RGB", (tw * 2, th * 2), (0, 0, 0))
    draw = ImageDraw.Draw(sheet)
    font = _load_font(16)

    for idx, threshold in enumerate(thresholds):
        mask = prob_map >= threshold
        px_count = int(mask.sum())
        tile = Image.fromarray((mask.astype(np.uint8) * 255)).convert("RGB")
        tile = tile.resize((tw, th), Image.Resampling.NEAREST)

        ox = (idx % 2) * tw
        oy = (idx // 2) * th
        sheet.paste(tile, (ox, oy))

        label = f"th >= {threshold:.2f}  ({px_count} px)"
        bbox = draw.textbbox((0, 0), label, font=font)
        lw, lh = bbox[2] - bbox[0], bbox[3] - bbox[1]
        draw.rectangle([ox + 4, oy + 4, ox + 16 + lw, oy + 12 + lh], fill="#0f172a")
        draw.text((ox + 10 - bbox[0], oy + 8 - bbox[1]), label, fill="#38bdf8", font=font)
        draw.rectangle([ox, oy, ox + tw - 1, oy + th - 1], outline="#475569", width=1)

    sheet.save(path)


def _analyze_blobs(
    prob_map: np.ndarray,
    low_threshold: float,
    min_pixels: int,
) -> list[dict[str, object]]:
    map_h, map_w = prob_map.shape
    raw_mask = prob_map >= low_threshold
    struct = np.ones((3, 3), dtype=bool)
    labeled, _ = ndimage.label(raw_mask, structure=struct)
    slices = ndimage.find_objects(labeled)

    blobs: list[dict[str, object]] = []
    for label_id, sl in enumerate(slices, start=1):
        if sl is None:
            continue
        vals = prob_map[sl][labeled[sl] == label_id]
        area = int(vals.size)
        if area < min_pixels:
            continue

        sy, sx = sl
        blobs.append(
            {
                "area": area,
                "x0": sx.start,
                "y0": sy.start,
                "x1": sx.stop,
                "y1": sy.stop,
                "cx_pct": ((sx.start + sx.stop) / 2.0) / map_w * 100.0,
                "cy_pct": ((sy.start + sy.stop) / 2.0) / map_h * 100.0,
                "mean": float(vals.mean()),
                "p90": float(np.percentile(vals, 90)),
                "max": float(vals.max()),
                "ge_035": int((vals >= 0.35).sum()),
            }
        )

    blobs.sort(key=lambda b: int(b["area"]), reverse=True)
    for idx, blob in enumerate(blobs, start=1):
        blob["id"] = idx
    return blobs


def _save_blobs_overlay(
    before_img: Image.Image,
    prob_map: np.ndarray,
    blobs: list[dict[str, object]],
    low_threshold: float,
    path: Path,
    scale: int = 4,
) -> None:
    map_h, map_w = prob_map.shape
    out_w, out_h = map_w * scale, map_h * scale
    base = np.asarray(before_img.resize((out_w, out_h), Image.Resampling.BILINEAR), dtype=np.float32) * 0.55

    mask_up = (
        Image.fromarray(((prob_map >= low_threshold).astype(np.uint8) * 255))
        .resize((out_w, out_h), Image.Resampling.NEAREST)
    )
    mask_arr = (np.asarray(mask_up) > 0)[..., None]
    cyan = np.array([56.0, 189.0, 248.0], dtype=np.float32)
    blended = np.where(mask_arr, base * 0.45 + cyan * 0.55, base)

    canvas = Image.fromarray(np.clip(blended, 0, 255).astype(np.uint8))
    draw = ImageDraw.Draw(canvas)
    font = _load_font(13)

    for b in blobs:
        x0, y0 = int(b["x0"]) * scale, int(b["y0"]) * scale
        x1, y1 = int(b["x1"]) * scale, int(b["y1"]) * scale
        color = _value_color(float(b["max"]))
        draw.rectangle([x0, y0, x1 - 1, y1 - 1], outline=color, width=2)

        tag = f"#{b['id']} max:{float(b['max']):.2f}"
        bbox = draw.textbbox((0, 0), tag, font=font)
        tw, th = bbox[2] - bbox[0], bbox[3] - bbox[1]
        tx = min(x0, max(0, out_w - tw - 7))
        ty = max(0, y0 - th - 5)
        draw.rectangle([tx, ty, tx + tw + 6, ty + th + 4], fill="#0f172a")
        draw.text((tx + 3 - bbox[0], ty + 2 - bbox[1]), tag, fill=color, font=font)

    canvas.save(path)


def _print_stats(
    prob_map: np.ndarray,
    change_rate: float,
    border_match_rate: float,
    blobs: list[dict[str, object]],
    low_threshold: float,
) -> None:
    total = prob_map.size
    print(f"=== prob_map 統計 ({prob_map.shape[1]}x{prob_map.shape[0]} = {total} px) ===")
    print(f"全体変化率: {change_rate}% / 背景一致率: {border_match_rate}%")
    print(f"最小: {prob_map.min():.3f} / 平均: {prob_map.mean():.3f} / 最大: {prob_map.max():.3f}")
    print()

    print("=== 確率レンジ別ピクセル数 ===")
    bins = [
        ("0.01 - 0.05", (prob_map >= 0.01) & (prob_map < 0.05)),
        ("0.05 - 0.10", (prob_map >= 0.05) & (prob_map < 0.10)),
        ("0.10 - 0.15", (prob_map >= 0.10) & (prob_map < 0.15)),
        ("0.15 - 0.20", (prob_map >= 0.15) & (prob_map < 0.20)),
        ("0.20 - 0.25", (prob_map >= 0.20) & (prob_map < 0.25)),
        ("0.25 - 0.35", (prob_map >= 0.25) & (prob_map < 0.35)),
        ("0.35 - 0.50", (prob_map >= 0.35) & (prob_map < 0.50)),
        ("0.50 - 1.00", prob_map >= 0.50),
    ]
    for label, cond in bins:
        cnt = int(cond.sum())
        print(f"  {label}: {cnt:6d} px ({cnt / total * 100:5.2f}%)")
    print()

    print(f"=== 連結成分一覧 (prob >= {low_threshold:.2f}, {len(blobs)}件, モルフォロジー前) ===")
    if not blobs:
        print("  該当なし（--low-threshold を下げて試してください）")
        return

    print("ID  |  面積  | 範囲(x,y) / 中心(%)          | 平均  |  p90  | 最大  | >=0.35")
    print("----+--------+------------------------------+-------+-------+-------+-------")
    for b in blobs:
        pos = f"x:{b['x0']}-{b['x1']} y:{b['y0']}-{b['y1']} ({b['cx_pct']:.0f}%,{b['cy_pct']:.0f}%)"
        print(
            f"#{b['id']:<2d} | {b['area']:>4d}px | {pos:<28s} | "
            f"{b['mean']:.3f} | {b['p90']:.3f} | {b['max']:.3f} | {b['ge_035']:>4d}px"
        )


if __name__ == "__main__":
    main()