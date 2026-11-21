"""Categorical growth assessment using the supplied January 2025 e-OPT Plus tables.

The workbook publishes threshold bands, not continuous LMS parameters. This service
therefore returns category statuses and leaves numeric Z-score fields unavailable.
"""

from __future__ import annotations

import json
from functools import lru_cache
from pathlib import Path
from typing import Any


TABLE_PATH = Path(__file__).resolve().parents[2] / "data" / "eopt_plus_2025.json"


@lru_cache(maxsize=1)
def _tables() -> dict[str, Any]:
    with TABLE_PATH.open(encoding="utf-8") as handle:
        return json.load(handle)


def _round_half_cm(value: float) -> float:
    return round(value * 2) / 2


def _status(
    value: float,
    row: dict[str, float],
    labels: tuple[str, ...],
    limit_keys: tuple[str, ...],
) -> str:
    """Use inclusive upper endpoints from the workbook's tenths-based bands."""
    for key, label in zip(limit_keys, labels[:-1]):
        limit = row[key]
        if value <= limit + 1e-9:
            return label
    return labels[-1]


def _lookup_by_cm(rows: list[dict[str, float]], cm: float) -> dict[str, float]:
    if not rows:
        raise ValueError("The e-OPT reference table is empty")
    target = _round_half_cm(cm)
    row = next((r for r in rows if abs(r["cm"] - target) < 1e-9), None)
    if row is None:
        raise ValueError(
            f"Adjusted measurement {target:.1f} cm is outside the e-OPT reference table "
            f"({rows[0]['cm']:.1f}–{rows[-1]['cm']:.1f} cm)."
        )
    return row


def calculate_eopt_assessment(
    sex: str,
    age_months: int,
    weight_kg: float,
    height_cm: float,
    measurement_position: str = "standing",
    has_bilateral_edema: bool = False,
) -> dict[str, Any]:
    tables = _tables()
    if sex not in {"male", "female"}:
        raise ValueError("Sex must be male or female for the e-OPT reference tables.")
    if not 0 <= age_months <= 59:
        raise ValueError("The e-OPT Plus workbook supports ages 0–59 months.")
    if measurement_position not in {"standing", "lying_down"}:
        raise ValueError("measurement_position must be 'standing' or 'lying_down'.")
    if weight_kg <= 0 or height_cm <= 0:
        raise ValueError("Weight and height must be positive values.")

    ref = tables["age"][sex][age_months]
    # The supplied tool uses one decimal place for weight and half-centimetre
    # reference rows for length/height.
    weight = round(weight_kg, 1)
    measured_height = round(height_cm, 1)
    adjusted_height = measured_height
    if age_months < 24 and measurement_position == "standing":
        adjusted_height = round(adjusted_height + 0.7, 1)
    elif age_months >= 24 and measurement_position == "lying_down":
        adjusted_height = round(adjusted_height - 0.7, 1)

    waz = _status(
        weight,
        ref["waz"],
        ("severely_underweight", "underweight", "normal", "overweight"),
        ("severeMax", "underweightMax", "normalMax"),
    )
    haz = _status(
        adjusted_height,
        ref["haz"],
        ("severely_stunted", "stunted", "normal", "tall"),
        ("severeMax", "stuntedMax", "normalMax"),
    )

    wh_kind = "length" if age_months < 24 else "height"
    wh_row = _lookup_by_cm(tables["weightForLengthHeight"][sex][wh_kind], adjusted_height)
    wh_weight = round(weight_kg, 1)
    whz = _status(
        wh_weight,
        wh_row,
        ("severely_wasted", "wasted", "normal", "overweight", "obese"),
        ("severeMax", "wastedMax", "normalMax", "overweightMax"),
    )

    if has_bilateral_edema:
        whz = "severely_wasted"

    overall = "normal"
    if whz == "severely_wasted":
        overall = "severe_acute_malnutrition"
    elif whz == "wasted" or waz in {"underweight", "severely_underweight"}:
        overall = "moderate_acute_malnutrition"
    elif whz in {"overweight", "obese"} or waz == "overweight":
        overall = "overweight"

    return {
        "waz": None,
        "haz": None,
        "whz": None,
        "waz_status": waz,
        "haz_status": haz,
        "whz_status": whz,
        "overall_status": overall,
    }
