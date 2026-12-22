from __future__ import annotations

from dataclasses import dataclass

import numpy as np
from PIL import Image
from scipy import ndimage


@dataclass(frozen=True)
class RoiRegion:
    rect: tuple[int, int, int, int]
    mask: np.ndarray


def extract_change_rois(
    prob_map: np.ndarray,
    img_w: int,
    img_h: int,
    prob_threshold: float = 0.10,
    morph_iterations: int = 1,
    min_blob_pixels: int = 50,
    padding_ratio: float = 0.10,
    mask_dilate_iterations: int = 1,
) -> tuple[list[RoiRegion], np.ndarray]:
    """prob_map を二値化・モルフォロジー変換し、ROI リストと保持マスクを返す。"""
    map_h, map_w = prob_map.shape
    mask = prob_map >= prob_threshold

    struct = np.ones((3, 3), dtype=bool)
    if morph_iterations > 0:
        # オープニングで小さな孤立ノイズや細い繋がりを先に落とし、クロージングで内部の穴を埋める
        mask = ndimage.binary_opening(mask, structure=struct, iterations=morph_iterations)
        mask = ndimage.binary_closing(mask, structure=struct, iterations=morph_iterations)

    labeled, _ = ndimage.label(mask)
    slices = ndimage.find_objects(labeled)

    kept_mask = np.zeros_like(mask, dtype=bool)
    rois: list[RoiRegion] = []
    for label_id, sl in enumerate(slices, start=1):
        if sl is None:
            continue
        blob_mask = labeled == label_id
        if int(blob_mask.sum()) < min_blob_pixels:
            continue

        kept_mask |= blob_mask

        if mask_dilate_iterations > 0:
            dilated_mask = ndimage.binary_dilation(
                blob_mask, structure=struct, iterations=mask_dilate_iterations
            )
        else:
            dilated_mask = blob_mask

        ys, xs = np.where(dilated_mask)
        bx0 = int(xs.min()) / map_w * img_w
        bx1 = (int(xs.max()) + 1) / map_w * img_w
        by0 = int(ys.min()) / map_h * img_h
        by1 = (int(ys.max()) + 1) / map_h * img_h

        pad = max(bx1 - bx0, by1 - by0) * padding_ratio
        rx0 = max(0, int(np.floor(bx0 - pad)))
        ry0 = max(0, int(np.floor(by0 - pad)))
        rx1 = min(img_w, int(np.ceil(bx1 + pad)))
        ry1 = min(img_h, int(np.ceil(by1 + pad)))
        if rx1 > rx0 and ry1 > ry0:
            rois.append(RoiRegion(rect=(rx0, ry0, rx1, ry1), mask=dilated_mask))

    return rois, kept_mask


def build_roi_image(
    before_img: Image.Image,
    roi: RoiRegion,
    mask_outside_roi: bool = True,
    mask_fill_color: tuple[int, int, int] = (128, 128, 128),
) -> Image.Image:
    """ROI を切り出し、必要に応じて blob マスクの外側を単色で塗りつぶす。"""
    rx0, ry0, rx1, ry1 = roi.rect
    roi_img = before_img.crop((rx0, ry0, rx1, ry1))
    if not mask_outside_roi:
        return roi_img

    full_mask_img = Image.fromarray(roi.mask.astype(np.uint8) * 255).resize(
        before_img.size, Image.Resampling.BILINEAR
    )
    roi_mask = full_mask_img.crop((rx0, ry0, rx1, ry1))
    fill_bg = Image.new("RGB", roi_img.size, mask_fill_color)
    return Image.composite(roi_img, fill_bg, roi_mask)