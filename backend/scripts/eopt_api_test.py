"""Exercise the non-persisting e-OPT API preview with synthetic boundary cases.

Run from the workspace root:
    .venv/Scripts/python.exe backend/scripts/eopt_api_test.py

This calls POST /api/measurements/preview in-process with authentication
overridden for the test client. It does not connect to or write to the database.
"""

from __future__ import annotations

import json
import sys
import asyncio
import argparse
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "backend"))

from app.main import app  # noqa: E402
from app.middleware.rbac import get_current_user  # noqa: E402


TABLES = json.loads((ROOT / "backend/data/eopt_plus_2025.json").read_text(encoding="utf-8"))
URL = "/api/measurements/preview"
CASES: list[tuple[str, dict, str, str]] = []


def add_case(name: str, weight: float, height: float, indicator: str, expected: str) -> None:
    CASES.append((name, {
        "sex": "male",
        "age_months": 6,
        "weight_kg": weight,
        "height_cm": height,
        "measurement_position": "lying_down",
    }, indicator, expected))


age_reference = TABLES["age"]["male"][6]
for key, expected in (
    ("severeMax", "severely_underweight"),
    ("underweightMax", "underweight"),
    ("normalMax", "normal"),
):
    add_case(f"WAZ boundary: {expected}", age_reference["waz"][key], 67.5, "waz_status", expected)
add_case("WAZ above normal boundary: overweight", age_reference["waz"]["normalMax"] + 0.1, 67.5, "waz_status", "overweight")

for key, expected in (
    ("severeMax", "severely_stunted"),
    ("stuntedMax", "stunted"),
    ("normalMax", "normal"),
):
    add_case(f"HAZ boundary: {expected}", 7.9, age_reference["haz"][key], "haz_status", expected)
add_case("HAZ above normal boundary: tall", 7.9, age_reference["haz"]["normalMax"] + 0.1, "haz_status", "tall")

wh_reference = next(
    row for row in TABLES["weightForLengthHeight"]["male"]["length"] if row["cm"] == 67.5
)
for key, expected in (
    ("severeMax", "severely_wasted"),
    ("wastedMax", "wasted"),
    ("normalMax", "normal"),
    ("overweightMax", "overweight"),
):
    add_case(f"WFL boundary: {expected}", wh_reference[key], 67.5, "whz_status", expected)
add_case("WFL above overweight boundary: obese", wh_reference["overweightMax"] + 0.1, 67.5, "whz_status", "obese")


def main() -> int:
    parser = argparse.ArgumentParser(description="Run e-OPT preview API boundary checks by indicator")
    parser.add_argument("--group", choices=("all", "waz", "haz", "wfl"), default="all")
    args = parser.parse_args()
    app.dependency_overrides[get_current_user] = lambda: object()
    outcomes = []
    async def call_api(payload: dict) -> tuple[int, dict]:
        request_body = json.dumps(payload).encode("utf-8")
        request_sent = False
        messages = []

        async def receive():
            nonlocal request_sent
            if not request_sent:
                request_sent = True
                return {"type": "http.request", "body": request_body, "more_body": False}
            return {"type": "http.disconnect"}

        async def send(message):
            messages.append(message)

        scope = {
            "type": "http", "asgi": {"version": "3.0", "spec_version": "2.3"},
            "http_version": "1.1", "method": "POST", "scheme": "http",
            "path": URL, "raw_path": URL.encode(), "query_string": b"",
            "root_path": "", "headers": [(b"content-type", b"application/json")],
            "client": ("test-client", 12345), "server": ("test-server", 80),
            "state": {},
        }
        await app(scope, receive, send)
        status = next(message["status"] for message in messages if message["type"] == "http.response.start")
        body = b"".join(message.get("body", b"") for message in messages if message["type"] == "http.response.body")
        return status, json.loads(body or b"{}")

    selected_cases = CASES if args.group == "all" else [
        case for case in CASES if case[0].lower().startswith(args.group)
    ]
    for name, payload, field, expected in selected_cases:
        status_code, data = asyncio.run(call_api(payload))
        actual = data.get(field) if status_code == 200 else None
        passed = status_code == 200 and actual == expected
        outcomes.append({
            "case": name,
            "status": "PASS" if passed else "FAIL",
            "http_status": status_code,
            "expected": expected,
            "actual": actual,
            "z_scores_null": all(data.get(key) is None for key in ("waz", "haz", "whz")) if status_code == 200 else False,
        })
    app.dependency_overrides.clear()

    passed = sum(row["status"] == "PASS" for row in outcomes)
    report = {
        "suite": "e-OPT Plus measurement preview API boundary checks",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "endpoint": URL,
        "reference": TABLES["source"],
        "data": "Synthetic values derived from the supplied reference thresholds; no child records used.",
        "persistence": "Preview endpoint; no database writes.",
        "summary": {"passed": passed, "failed": len(outcomes) - passed, "total": len(outcomes)},
        "results": outcomes,
    }
    print(report["suite"])
    for row in outcomes:
        print(f"{row['status']:<4} {row['case']:<44} expected={row['expected']:<24} actual={row['actual']}")
    print(f"\nRESULT: {passed} passed, {len(outcomes) - passed} failed, {len(outcomes)} total")
    output = ROOT / f"docs/eopt_api_test_report_{args.group}.json"
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(report, indent=2) + "\n", encoding="utf-8")
    fixture = [
        {
            "group": "waz" if name.lower().startswith("waz") else "haz" if name.lower().startswith("haz") else "wfl",
            "name": name,
            "payload": payload,
            "indicator": field,
            "expected": expected,
        }
        for name, payload, field, expected in CASES
    ]
    fixture_path = ROOT / "frontend/public/eopt_api_test_cases.json"
    fixture_path.parent.mkdir(parents=True, exist_ok=True)
    fixture_path.write_text(json.dumps({"source": TABLES["source"], "cases": fixture}, indent=2) + "\n", encoding="utf-8")
    print(f"Report: {output}")
    print(f"Browser test cases: {fixture_path}")
    return int(passed != len(outcomes))


if __name__ == "__main__":
    raise SystemExit(main())
