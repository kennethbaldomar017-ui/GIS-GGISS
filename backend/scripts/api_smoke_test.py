"""Read-only API smoke checks for GIS-HMS.

Run with:
    python backend/scripts/api_smoke_test.py
    python backend/scripts/api_smoke_test.py --base-url http://localhost:8000
The checks issue GET requests only. They do not create, edit, or resolve records.
The JSON report contains status summaries and record counts, not record details.
"""

from __future__ import annotations

import argparse
import json
import sys
import time
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.request import Request, urlopen


def get_json(url: str, timeout: float) -> tuple[int, object]:
    request = Request(url, headers={"Accept": "application/json"}, method="GET")
    with urlopen(request, timeout=timeout) as response:
        raw = response.read().decode("utf-8")
        return response.status, json.loads(raw) if raw else None


def main() -> int:
    parser = argparse.ArgumentParser(description="Run read-only GIS-HMS API smoke checks")
    parser.add_argument("--base-url", default="http://127.0.0.1:8000", help="API root URL")
    parser.add_argument("--timeout", type=float, default=10.0, help="Per-request timeout in seconds")
    parser.add_argument("--output", type=Path, help="Optional JSON report destination")
    args = parser.parse_args()
    base_url = args.base_url.rstrip("/")
    results: list[dict[str, object]] = []

    def check(name: str, fn) -> object | None:
        started = time.perf_counter()
        try:
            details = fn()
            results.append({"name": name, "status": "PASS", "duration_ms": round((time.perf_counter() - started) * 1000, 1), "details": details})
            return details
        except Exception as exc:  # Preserve all check failures in the report.
            results.append({"name": name, "status": "FAIL", "duration_ms": round((time.perf_counter() - started) * 1000, 1), "details": str(exc)})
            return None

    def health_check():
        status, data = get_json(f"{base_url}/api/health", args.timeout)
        assert status == 200, f"expected HTTP 200, received {status}"
        assert isinstance(data, dict) and data.get("status") == "ok", "health payload did not report status=ok"
        return {"http_status": status, "health": data.get("status")}

    def openapi_check():
        status, data = get_json(f"{base_url}/openapi.json", args.timeout)
        assert status == 200, f"expected HTTP 200, received {status}"
        paths = data.get("paths", {}) if isinstance(data, dict) else {}
        required = ["/api/health", "/api/puroks", "/api/maps/heatmap-points", "/api/alerts", "/api/measurements"]
        missing = [path for path in required if path not in paths]
        assert not missing, f"OpenAPI schema missing expected paths: {', '.join(missing)}"
        return {"http_status": status, "documented_path_count": len(paths), "required_paths_present": len(required)}

    def puroks_check():
        status, data = get_json(f"{base_url}/api/puroks", args.timeout)
        assert status == 200, f"expected HTTP 200, received {status}"
        assert isinstance(data, list), "purok response must be a JSON array"
        if data:
            assert all(isinstance(row, dict) and row.get("id") and row.get("name") for row in data), "one or more Purok rows lack id/name"
        return {"http_status": status, "record_count": len(data), "response_shape": "array of records"}

    def survey_template_check():
        status, data = get_json(f"{base_url}/api/tam/survey-template", args.timeout)
        assert status == 200, f"expected HTTP 200, received {status}"
        assert isinstance(data, dict) and "PU" in data and "PEOU" in data, "TAM template lacks expected constructs"
        return {"http_status": status, "construct_count": len(data), "response_shape": "questionnaire template"}

    def acceptance_criteria_check():
        status, data = get_json(f"{base_url}/api/tam/acceptance-criteria", args.timeout)
        assert status == 200, f"expected HTTP 200, received {status}"
        assert isinstance(data, dict) and data.get("acceptance_threshold") is not None, "acceptance criteria missing threshold"
        return {"http_status": status, "threshold_present": True}

    check("Health endpoint", health_check)
    check("OpenAPI schema and required paths", openapi_check)
    purok_info = check("Purok list endpoint", puroks_check)
    if purok_info and purok_info.get("record_count", 0) > 0:
        def purok_detail_check():
            _, rows = get_json(f"{base_url}/api/puroks", args.timeout)
            first_id = rows[0]["id"]
            status, data = get_json(f"{base_url}/api/puroks/{first_id}", args.timeout)
            assert status == 200, f"expected HTTP 200, received {status}"
            assert isinstance(data, dict) and data.get("name") and data.get("barangay_name"), "detail response lacks expected fields"
            return {"http_status": status, "name_present": True, "barangay_name_present": True}
        check("Purok detail endpoint", purok_detail_check)
    else:
        results.append({"name": "Purok detail endpoint", "status": "SKIP", "duration_ms": 0, "details": "No Purok rows available for a read-only detail check."})
    check("TAM survey template endpoint", survey_template_check)
    check("TAM acceptance criteria endpoint", acceptance_criteria_check)

    passed = sum(result["status"] == "PASS" for result in results)
    failed = sum(result["status"] == "FAIL" for result in results)
    skipped = sum(result["status"] == "SKIP" for result in results)
    report = {
        "suite": "GIS-HMS read-only API smoke checks",
        "timestamp_utc": datetime.now(timezone.utc).isoformat(),
        "base_url": base_url,
        "safety": "GET requests only; no records created, modified, or resolved",
        "summary": {"passed": passed, "failed": failed, "skipped": skipped, "total": len(results)},
        "results": results,
    }
    for result in results:
        print(f"{result['status']:<4} {result['name']:<40} {result['duration_ms']:>7} ms  {result['details']}")
    print(f"\nRESULT: {passed} passed, {failed} failed, {skipped} skipped")

    if args.output:
        destination = args.output.resolve()
        destination.parent.mkdir(parents=True, exist_ok=True)
        destination.write_text(json.dumps(report, indent=2), encoding="utf-8")
        print(f"Report: {destination}")
    return 1 if failed else 0


if __name__ == "__main__":
    try:
        raise SystemExit(main())
    except (HTTPError, URLError, TimeoutError, OSError) as exc:
        print(f"API connection failed: {exc}", file=sys.stderr)
        raise SystemExit(2)
