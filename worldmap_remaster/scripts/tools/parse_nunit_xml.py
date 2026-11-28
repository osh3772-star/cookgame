"""Parse Unity NUnit XML test results (Section 17.1)."""
import json
import os
import sys
import xml.etree.ElementTree as ET


def main():
    if len(sys.argv) < 2:
        print("Usage: parse_nunit_xml.py <results.xml> [out.json]")
        sys.exit(2)
    xml_path = sys.argv[1]
    out_json = sys.argv[2] if len(sys.argv) > 2 else None

    tree = ET.parse(xml_path)
    root = tree.getroot()
    total = int(root.attrib.get("total", 0))
    passed = int(root.attrib.get("passed", 0))
    failed = int(root.attrib.get("failed", 0))
    skipped = int(root.attrib.get("skipped", 0))
    inconclusive = int(root.attrib.get("inconclusive", 0))
    duration = float(root.attrib.get("duration", 0.0))

    failures = []
    for tc in root.iter("test-case"):
        res = tc.attrib.get("result", "")
        if res != "Passed" and res != "Skipped":
            msg_el = tc.find(".//failure/message")
            st_el = tc.find(".//failure/stack-trace")
            failures.append({
                "fullname": tc.attrib.get("fullname", tc.attrib.get("name")),
                "result": res,
                "message": (msg_el.text or "").strip() if msg_el is not None else "",
                "stack": (st_el.text or "").strip()[:500] if st_el is not None else "",
            })

    summary = {
        "xml": xml_path,
        "total": total,
        "passed": passed,
        "failed": failed,
        "skipped": skipped,
        "inconclusive": inconclusive,
        "duration_s": round(duration, 2),
        "failures": failures,
    }
    if out_json:
        os.makedirs(os.path.dirname(os.path.abspath(out_json)), exist_ok=True)
        with open(out_json, "w", encoding="utf-8") as f:
            json.dump(summary, f, ensure_ascii=False, indent=2)

    print(f"NUNIT {os.path.basename(xml_path)}: total={total} passed={passed} failed={failed} skipped={skipped} duration={duration:.2f}s")
    for fl in failures:
        print(f"  FAIL: {fl['fullname']} -> {fl['message'][:200]}")
    if failed > 0:
        sys.exit(1)


if __name__ == "__main__":
    main()
