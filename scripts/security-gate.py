import json
import sys

try:
    with open(sys.argv[1]) as f:
        report = json.load(f)

    results = report["Results"]

    if not results:
        raise ValueError("No scan results found")

    findings = [
        v for r in results
        for v in (r.get("Vulnerabilities") or [])
    ]

    critical = [
        v for v in findings
        if v["Severity"] == "CRITICAL"
    ]

    fixable = [
        v for v in findings
        if v["Severity"] == "HIGH"
        and v.get("FixedVersion")
    ]

    unfixed = [
        v for v in findings
        if v["Severity"] == "HIGH"
        and not v.get("FixedVersion")
    ]

    print("=== Security Policy Report ===")
    print("Total findings:", len(findings))
    print("CRITICAL:", len(critical))
    print("Fixable HIGH:", len(fixable))
    print("Unfixed HIGH:", len(unfixed))

    if len(findings) != len(critical) + len(fixable) + len(unfixed):
        raise ValueError("Unexpected severity in report")

    if critical or fixable:
        print("DECISION: BLOCKED")
        sys.exit(1)

    if unfixed:
        print("DECISION: MANUAL RISK REVIEW REQUIRED")
        sys.exit(2)

    print("DECISION: PASSED")
    sys.exit(0)

except Exception as e:
    print("DECISION: REPORT ERROR:", e)
    sys.exit(3)
