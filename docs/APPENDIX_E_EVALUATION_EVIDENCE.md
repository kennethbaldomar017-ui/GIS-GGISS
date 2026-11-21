# Appendix E. System Evaluation and Test Evidence

> **Draft for evidence completion.** Replace bracketed fields only with information supported by the study records. The project inspection and tests described below were performed for this appendix draft; they do not establish that a prior 23-person UAT took place.

## Appendix E.1. User Acceptance Testing (UAT) Sessions

The study draft describes a UAT session at the Cabadbaran City Health Office with Barangay Nutrition Scholars (BNS), Barangay Health Workers (BHW), and City Health Office (CHO) staff. The repository contains a Technology Acceptance Model (TAM) survey template and analysis endpoints, but it does not contain attendance records, completed questionnaires, consent records, or evidence confirming the reported total of 23 respondents. The claimed session details must be checked against the researchers' original records before publication.

**Session record (complete from original records):**

- Date and time: [enter verified date/time]
- Venue: [enter verified venue]
- Facilitator(s): [enter names/roles as approved for publication]
- Participants: [enter verified counts by role; confirm total against attendance record]
- Demonstration and tasks: [describe what participants actually did]
- Instruments administered: [identify exact ISO/IEC 25010 and TAM questionnaire versions, item counts, and response scale]
- Consent and data handling: [describe approved consent and anonymization process]
- Findings: [summarize from completed questionnaires; attach calculations or analysis output]

**Evidence to insert:** an anonymized photograph of the actual session, a redacted attendance summary, and the instruments or their relevant pages. Do not use a generated mock session image or fabricate participant counts or questionnaire results.

**Figure E.1.** [Insert an authorized photograph of the actual UAT session, with caption/date verified from the study records.]

**Repository check:** a TAM survey template and TAM analysis endpoints are present. No ISO/IEC 25010-specific questionnaire or completed UAT dataset was found in the project files reviewed for this draft. The existence of the TAM API does not demonstrate that participants completed the survey.

## Appendix E.2. Unit, Integration, and API Test Results

The following checks were run against the local GIS-HMS project on 13 November 2026. The API smoke suite uses GET requests only and does not create, edit, or resolve records.

| Test group | Result | Scope and limitation |
|---|---:|---|
| Backend Python unit tests | 7 passed previously | Existing tests cover map-location and map-statistics logic. They do not cover growth classification or alert-generation rules. |
| Frontend heatmap renderer tests | 18 passed, 2 skipped | Existing Node test suite. The skipped checks require a live heatmap audit data file. |
| API read-only smoke checks | 6 passed | Health, OpenAPI schema, Purok list/detail, TAM survey template, and TAM acceptance criteria. |
| Previous WHO LMS reference audit | **Failed before the e-OPT change** | The former main endpoint returned WAZ 3.43 and HAZ 4.42 for a six-month male reference-median check. That WHO LMS path has since been replaced for the main measurement endpoint by the supplied workbook's categorical lookups. |
| e-OPT preview API boundary checks | 13 passed, 0 failed | Exercises the authenticated, non-persisting `POST /api/measurements/preview` route with synthetic values at WAZ, HAZ, and weight-for-length status boundaries. It also confirms numeric Z-score fields are null. It does not test alerts, database writes, or actual child records. |
| Full API integration suite | Not present | The targeted e-OPT preview API checks are not a system-wide endpoint integration suite. |

The previous LMS audit is reproducible with:

```powershell
.\.venv\Scripts\python.exe backend\scripts\audit_who_zscore.py
```

It uses synthetic reference measurements only and does not read child records or change the database. The audit documents the defect in the former WHO LMS calculation path. The main measurement endpoint now classifies status using the reference thresholds from the supplied January 2025 e-OPT Plus workbook, stored in [backend/data/eopt_plus_2025.json](../backend/data/eopt_plus_2025.json) and applied by [backend/app/services/eopt_plus_lookup.py](../backend/app/services/eopt_plus_lookup.py). The workbook supplies categorical thresholds, not continuous LMS parameters, so this implementation intentionally returns null WAZ/HAZ/WHZ numeric fields. The e-OPT API checks validate boundary mapping; they do not constitute clinical validation or establish that the workbook was endorsed for this system's intended population.

The separate OPT Plus route remains a distinct implementation and was not changed by this endpoint update. Do not describe its sparse LMS estimates as the source of the main measurement classifications.

The API smoke-test runner is [backend/scripts/api_smoke_test.py](../backend/scripts/api_smoke_test.py). To reproduce the run while the backend is running on port 8000:

```powershell
.\.venv\Scripts\python.exe backend\scripts\api_smoke_test.py `
  --base-url http://127.0.0.1:8000 `
  --output .run-logs\api-smoke-results.json
```

The recorded machine-readable result is [docs/api_smoke_test_report.json](api_smoke_test_report.json). These API checks are smoke checks, not tests of every endpoint or of write behavior.

The e-OPT preview API boundary check is reproducible with:

```powershell
.venv\Scripts\python.exe backend\scripts\eopt_api_test.py
```

The check calls the FastAPI application in-process, overrides authentication for the synthetic test client, and does not connect to or write to the database. To show each indicator separately, run:

```powershell
.venv\Scripts\python.exe backend\scripts\eopt_api_test.py --group waz
.venv\Scripts\python.exe backend\scripts\eopt_api_test.py --group haz
.venv\Scripts\python.exe backend\scripts\eopt_api_test.py --group wfl
```

The group results were 4/4 WAZ, 4/4 HAZ, and 5/5 WFL/H boundary checks passed. Open the corresponding standalone result pages to capture one screenshot per group: [WAZ report](eopt_api_test_waz.html), [HAZ report](eopt_api_test_haz.html), and [WFL/H report](eopt_api_test_wfl.html). The machine-readable reports are [WAZ JSON](eopt_api_test_report_waz.json), [HAZ JSON](eopt_api_test_report_haz.json), and [WFL/H JSON](eopt_api_test_report_wfl.json). **Figures E.2a–E.2c.** Insert one screenshot from each standalone page.

**Figure E.2.** [Insert a screenshot of the command and passing API smoke-test summary.]

**Additional test evidence:**

- Backend unit tests: run from the workspace with `PYTHONPATH=backend .venv/Scripts/python.exe -m unittest discover -s backend/tests -v` (PowerShell: set `$env:PYTHONPATH='backend'` first).
- Frontend heatmap tests: run `node --test scripts/heatmap-renderer.test.cjs` from the `frontend` folder.
- The 13 passing e-OPT checks substantiate only the tested categorical boundary mappings. They do not establish a 100% pass rate for system-wide API, database, alert-generation, or clinical validation.

## Appendix E.3. System Output and Dashboard Validation

The local system was opened on 13 November 2026. The dashboard displayed **0 children** and **0 active alerts** for the selected 2025 year. The GIS Map page loaded with the Cabadbaran City basemap, map layers, nutritional-status legend, and heatmap controls. Because the dashboard had no child records and no active alerts, this run does not demonstrate active alerts or data-driven heatmap output during UAT.

**Figure E.3a.** [Insert a screenshot of the actual dashboard; retain the selected year and displayed counts in frame.]

**Figure E.3b.** [Insert a screenshot of the actual GIS Map page with the heatmap layer enabled only if real, authorized evaluation data are loaded. State the date and data source in the caption.]

The Alerts page showed category totals of 28 critical, 36 high, 42 medium, 15 low, and 121 total while the dashboard showed zero active alerts. Inspection found that the Alerts page uses those values as fallback display totals when the API returns empty counts. **Do not use those fallback figures as measured evaluation results.** The database or API-backed alert records should be verified before presenting an alerts screenshot as real system output.

Use anonymized or synthetic test records only in a clearly labeled test database. Never include identifiable child health records, household locations, credentials, or access tokens in submitted screenshots.
