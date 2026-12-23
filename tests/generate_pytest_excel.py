import xml.etree.ElementTree as ET
from pathlib import Path
import sys

try:
    from openpyxl import Workbook
    from openpyxl.styles import Font, PatternFill
except ImportError:
    Workbook = None


def main():
    junit_path = Path(sys.argv[1]) if len(sys.argv) > 1 else Path("Test Results/Pytest/junit-results.xml")
    out_xlsx = junit_path.parent / "AgroGuard_Backend_ML_Test_Report.xlsx"
    if not junit_path.exists():
        raise FileNotFoundError(f"Missing JUnit XML: {junit_path}")

    tree = ET.parse(junit_path)
    root = tree.getroot()
    cases = []
    for idx, tc in enumerate(root.findall(".//testcase"), start=1):
        name = tc.attrib.get("name", f"case_{idx}")
        classname = tc.attrib.get("classname", "backend_ml")
        time_ms = round(float(tc.attrib.get("time", "0")) * 1000, 2)
        fail_el = tc.find("failure")
        err_el = tc.find("error")
        skip_el = tc.find("skipped")
        if fail_el is not None or err_el is not None:
            status = "FAIL"
            detail = (fail_el or err_el).attrib.get("message", "Assertion failed")
        elif skip_el is not None:
            status = "SKIP"
            detail = skip_el.attrib.get("message", "Skipped")
        else:
            status = "PASS"
            detail = "Passed pytest assertion"
        cases.append((f"PY-{idx:03d}", classname, name, status, time_ms, detail))

    passed = sum(1 for c in cases if c[3] == "PASS")
    failed = sum(1 for c in cases if c[3] == "FAIL")

    if Workbook is not None:
        wb = Workbook()
        ws_sum = wb.active
        ws_sum.title = "Summary"
        ws_sum["A1"] = "AgroGuard AI — Backend API & ML Pytest Report"
        ws_sum["A1"].font = Font(bold=True, size=14, color="FFFFFF")
        ws_sum["A1"].fill = PatternFill("solid", fgColor="2E7D32")
        ws_sum.append(["Total Test Cases", len(cases)])
        ws_sum.append(["Passed", passed])
        ws_sum.append(["Failed", failed])
        ws_sum.append(["Pass Rate (%)", round((passed / max(1, len(cases))) * 100, 2)])
        ws_sum.column_dimensions["A"].width = 28
        ws_sum.column_dimensions["B"].width = 22

        ws_det = wb.create_sheet("Test Case Details")
        headers = ["Test Case ID", "Module / Class", "Test Name", "Status", "Duration (ms)", "Details"]
        ws_det.append(headers)
        for cell in ws_det[1]:
            cell.font = Font(bold=True, color="FFFFFF")
            cell.fill = PatternFill("solid", fgColor="2E7D32")
        for row in cases:
            ws_det.append(list(row))
        for col, w in zip(["A", "B", "C", "D", "E", "F"], [14, 30, 48, 12, 16, 44]):
            ws_det.column_dimensions[col].width = w
        wb.save(out_xlsx)
        print(f"Generated {out_xlsx} ({len(cases)} cases: {passed} PASS, {failed} FAIL)")
    else:
        print(f"Parsed {len(cases)} cases ({passed} PASS, {failed} FAIL); openpyxl not installed locally")


if __name__ == "__main__":
    main()
