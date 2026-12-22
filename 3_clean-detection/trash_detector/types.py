from __future__ import annotations

from dataclasses import dataclass
from typing import Literal


@dataclass(frozen=True)
class CleanupLabel:
    id: str
    label_ja: str
    prompt: str
    level: Literal[1, 2, 3, 4]


@dataclass(frozen=True)
class BoundingBox:
    xmin: float
    ymin: float
    xmax: float
    ymax: float


@dataclass(frozen=True)
class CandidateDetection:
    raw_label: str
    label_ja: str | None
    level: Literal[1, 2, 3, 4] | None
    confidence: float      # 0.0 〜 1.0
    change_score: float    # 枠内の平均変化確率 0.0 〜 1.0
    box: BoundingBox
    status: Literal["PASSED", "LOW_SCORE", "LOW_DIFF", "LABEL_MISMATCH"]
    crop_path: str | None


@dataclass(frozen=True)
class DetectionReport:
    change_rate: float
    border_match_rate: float
    raw_total_count: int
    passed: list[CandidateDetection]
    candidates: list[CandidateDetection]
    heatmap_path: str
    annotated_before_path: str