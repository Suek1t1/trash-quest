from __future__ import annotations

from dataclasses import dataclass
import numpy as np
from PIL import Image, ImageFilter


@dataclass(frozen=True)
class DiffConfig:
    analysis_width: int = 200
    analysis_height: int = 150
    blur_radius: float = 1.5
    search_radius: int = 2          # 手ブレ耐性: (2r+1)x(2r+1) 近傍探索
    normalize_brightness: bool = True
    luma_weight: float = 0.35
    chroma_weight: float = 1.6
    prob_low_threshold: float = 28.0
    prob_high_threshold: float = 85.0
    border_ratio: float = 0.15


@dataclass
class DiffResult:
    prob_map: np.ndarray            # shape: (H, W), float32 in [0.0, 1.0]
    change_rate: float              # %
    border_match_rate: float        # %
    heatmap: Image.Image


def _avg_brightness(rgb: np.ndarray) -> float:
    luma = 0.299 * rgb[..., 0] + 0.587 * rgb[..., 1] + 0.114 * rgb[..., 2]
    return float(luma.mean())


def _smoothstep_prob(diff: np.ndarray, low: float, high: float) -> np.ndarray:
    t = np.clip((diff - low) / max(high - low, 1e-6), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def compute_prob_diff(
    before_img: Image.Image,
    after_img: Image.Image,
    config: DiffConfig = DiffConfig(),
) -> DiffResult:
    size = (config.analysis_width, config.analysis_height)
    b_small = before_img.convert("RGB").resize(size, Image.Resampling.BILINEAR)
    a_small = after_img.convert("RGB").resize(size, Image.Resampling.BILINEAR)

    if config.blur_radius > 0:
        b_small = b_small.filter(ImageFilter.GaussianBlur(radius=config.blur_radius))
        a_small = a_small.filter(ImageFilter.GaussianBlur(radius=config.blur_radius))

    b_arr = np.asarray(b_small, dtype=np.float32)
    a_arr = np.asarray(a_small, dtype=np.float32)

    ratio = 1.0
    if config.normalize_brightness:
        avg_b = _avg_brightness(b_arr)
        avg_a = _avg_brightness(a_arr)
        if avg_a > 1.0:
            ratio = float(np.clip(avg_b / avg_a, 0.7, 1.4))
    a_norm = np.clip(a_arr * ratio, 0.0, 255.0)

    h, w, _ = b_arr.shape
    r = config.search_radius
    padded = np.pad(a_norm, ((r, r), (r, r), (0, 0)), mode="edge")

    min_diff = np.full((h, w), np.inf, dtype=np.float32)
    b_luma = 0.299 * b_arr[..., 0] + 0.587 * b_arr[..., 1] + 0.114 * b_arr[..., 2]
    b_chroma = b_arr - b_luma[..., None]

    for dy in range(2 * r + 1):
        for dx in range(2 * r + 1):
            patch = padded[dy : dy + h, dx : dx + w]
            p_luma = 0.299 * patch[..., 0] + 0.587 * patch[..., 1] + 0.114 * patch[..., 2]
            p_chroma = patch - p_luma[..., None]

            luma_diff = np.abs(b_luma - p_luma)
            chroma_diff = np.abs(b_chroma - p_chroma).mean(axis=-1)
            dist = luma_diff * config.luma_weight + chroma_diff * config.chroma_weight
            min_diff = np.minimum(min_diff, dist)

    prob_map = _smoothstep_prob(min_diff, config.prob_low_threshold, config.prob_high_threshold)

    bx = int(w * config.border_ratio)
    by = int(h * config.border_ratio)
    border_mask = np.zeros((h, w), dtype=bool)
    border_mask[:by, :] = True
    border_mask[-by:, :] = True
    border_mask[:, :bx] = True
    border_mask[:, -bx:] = True

    change_rate = round(float(prob_map.mean() * 100.0), 1)
    border_match_rate = round(float((1.0 - prob_map[border_mask]).mean() * 100.0), 1)

    base = np.asarray(after_img.convert("RGB").resize(size), dtype=np.float32) * 0.65
    gold = np.array([255.0, 225.0, 80.0], dtype=np.float32)
    cyan = np.array([20.0, 220.0, 255.0], dtype=np.float32)
    overlay = np.where((prob_map > 0.75)[..., None], gold, cyan)
    alpha = np.where(prob_map > 0.01, prob_map * 0.8, 0.0)[..., None]
    heat_arr = np.clip(base * (1.0 - alpha) + overlay * alpha, 0, 255).astype(np.uint8)

    return DiffResult(
        prob_map=prob_map,
        change_rate=change_rate,
        border_match_rate=border_match_rate,
        heatmap=Image.fromarray(heat_arr),
    )