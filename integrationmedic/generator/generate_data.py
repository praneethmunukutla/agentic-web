"""Rebuild the synthetic Order-to-Cash snapshot."""
import json
import random
from datetime import datetime, timedelta, timezone
from pathlib import Path

DATA = Path(__file__).resolve().parents[1] / "data"
EVENTS = {
    "TIMEOUT": "Check SAP before replaying missing orders",
    "AUTH_401": "Check expired credential metadata and request rotation",
    "SCHEMA_422": "Quarantine payloads missing the customer field",
    "DUPLICATE_409": "Escalate duplicate SAP references for reconciliation",
    "RATE_429": "Wait for the retry window and review throughput",
}


def generate():
    rng = random.Random(1042)
    orders, sap, logs, messages, incidents = [], [], [], [], []
    books = [dict(runbookId=f"RB-0{i}", title=code,
                  steps=[step, "Obtain approval before changes", "Reconcile SAP"])
             for i, (code, step) in enumerate(EVENTS.items(), 1)]
    flows = [dict(flowId=f"O2C-0{i}", region=region, source="Salesforce",
                  middleware="MuleSoft", destination="SAP", timeoutMs=30000,
                  runbookId="RB-01")
             for i, region in enumerate(["US", "CA", "UK"], 1)]
    for i in range(10000):
        active = i < 46
        historical = 46 <= i < 546
        group = (i + 4) // 10 if i >= 6 else 0
        flow = flows[group % 3]["flowId"]
        ref = f"SO-{4101+i}"
        cents = ([125000, 83000, 217500, 42000, 91000, 65000][i]
                 if i < 6 else rng.randint(1000, 500000))
        start = datetime(2026, 12, 19, 8, 32, tzinfo=timezone.utc)
        start -= timedelta(hours=group if not active else 0, minutes=0 if active else 1)

        def at(seconds):
            return (start + timedelta(seconds=seconds)).strftime("%Y-%m-%dT%H:%M:%SZ")

        orders.append(dict(ref=ref, cents=cents, customerId=f"C-{rng.randrange(2000):04}",
                           createdAt=at(-60)))

        def log(event, seconds, attempt=1):
            key = f"L-{len(logs)+1}"
            logs.append(dict(logId=key, correlationId=f"COR-{i}", ref=ref,
                             flowId=flow, attempt=attempt, event=event, at=at(seconds)))
            return key

        log("SENT", 0)
        if active or historical:
            code = list(EVENTS)[group % 5] if active else "TIMEOUT"
            incident = f"INC-{1042+group}"
            if i == 0 or (i+4) % 10 == 0:
                row = dict(incidentId=incident, flowId=flow, openedAt=at(35),
                           phase="open" if active else "resolved",
                           runbookId=books[group % 5 if active else 0]["runbookId"])
                if historical:
                    row["closedAt"] = at(120)
                incidents.append(row)
            key = log(code, 30 if code == "TIMEOUT" else 2)
            messages.append(dict(messageId=f"M-{i}", incidentId=incident, logId=key,
                                 status="pending" if active else "reconciled"))
            if historical:
                log("SENT", 90, 2)
                log("ACK", 92, 2)
            elif i not in (0, 2, 4) and code != "DUPLICATE_409":
                continue
        else:
            log("ACK", 2)
        for copy in range(2 if active and group == 3 else 1):
            sap.append(dict(sapId=f"SAP-{i}-{copy}", ref=ref,
                            cents=81000 if i == 4 else cents,
                            createdAt=at(91 if historical else 1)))
            log("SAP_CREATED", 91 if historical else 1, 2 if historical else 1)

    logs.sort(key=lambda row: row["at"])
    return dict(salesforce_orders=orders, sap_orders=sap, integration_logs=logs,
                failed_messages=messages, integration_config=flows,
                incidents=incidents, runbooks=books)


if __name__ == "__main__":
    DATA.mkdir(exist_ok=True)
    for name, rows in generate().items():
        (DATA / f"{name}.json").write_text(json.dumps(rows, separators=(",", ":")) + "\n")
        print(name, len(rows))
