"""Read-only audit: compare production assessment to known WHO median LMS values.

Run from the workspace root:
    .\\.venv\\Scripts\\python.exe backend\\scripts\\audit_who_zscore.py

This audit does not read child records or modify the database. It exits nonzero
when the production assessment fails the reference median checks.
"""

from __future__ import annotations

import sys
from pathlib import Path

BACKEND_DIR = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(BACKEND_DIR))

from app.services.opt_plus_calculations import HAZ_LMS_PARAMS, WAZ_LMS_PARAMS
from app.utils.who_zscore import DATA_DIR, calculate_full_assessment, calculate_zscore, load_who_tables


def main() -> int:
    age_months = 6
    sex = "male"
    waz_lms = WAZ_LMS_PARAMS[(age_months, sex)]
    haz_lms = HAZ_LMS_PARAMS[(age_months, sex)]
    weight_at_reference_median = waz_lms[1]
    height_at_reference_median = haz_lms[1]

    expected_waz = calculate_zscore(weight_at_reference_median, *waz_lms)
    expected_haz = calculate_zscore(height_at_reference_median, *haz_lms)
    production = calculate_full_assessment(sex, age_months, weight_at_reference_median, height_at_reference_median)
    tables = load_who_tables()

    print("GIS-HMS WHO Z-score reference audit (synthetic reference values; no child data)")
    print(f"Production reference directory: {DATA_DIR}")
    print(f"Reference directory exists: {DATA_DIR.exists()}")
    print(f"Reference CSV tables loaded: {len(tables)}")
    print(f"Reference case: {age_months}-month male; weight={weight_at_reference_median} kg; height={height_at_reference_median} cm")
    print(f"WAZ using embedded LMS reference: expected {expected_waz:.2f}; production assessment returned {production['waz']:.2f}")
    print(f"HAZ using embedded LMS reference: expected {expected_haz:.2f}; production assessment returned {production['haz']:.2f}")

    passed = abs(production["waz"] - expected_waz) < 0.01 and abs(production["haz"] - expected_haz) < 0.01
    print("RESULT: PASS" if passed else "RESULT: FAIL - production assessment does not match the reference median check")
    return 0 if passed else 1


if __name__ == "__main__":
    raise SystemExit(main())
