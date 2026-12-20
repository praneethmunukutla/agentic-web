# IntegrationMedic | Synthetic data model

This is the proposed contract for the generator. Each of the seven files contains a JSON array of objects. All listed fields are required unless marked optional. IDs and references are strings, timestamps are ISO 8601 UTC strings ending in Z, and amounts are positive integer USD cents. Use synthetic identifiers only.

## Records and relationships

| File | Unique key | Other fields |
| --- | --- | --- |
| salesforce_orders.json | ref | customerId, cents, createdAt |
| sap_orders.json | sapId | ref, cents, createdAt |
| integration_config.json | flowId | source, middleware, destination, timeoutMs (positive integer), runbookId |
| integration_logs.json | logId | correlationId, ref, flowId, attempt (positive integer), event, at |
| failed_messages.json | messageId | incidentId, logId, status |
| incidents.json | incidentId | flowId, openedAt, phase, closedAt (optional) |
| runbooks.json | runbookId | title, steps (ordered array of strings) |

- Salesforce owns the order reference. SAP stores it as an external reference. Multiple SAP IDs may share a reference so the simulator can represent existing duplicates.
- A flow links a Salesforce source, MuleSoft middleware and SAP destination to one runbook. Runbook text describes actions and grants no permission to execute them.
- A correlation ID follows one order through one flow across retries. Increment attempt for each send. Each attempt has a SENT event followed by TIMEOUT or ACK. A timeout describes the observed response and says nothing about SAP commit status.
- Each failed message links one unique TIMEOUT log to one incident on the same flow. Join through the log to obtain the order reference. Group by reference before calculating impact or planning writes.
- Message status is pending, reconciled or held. Incident phase is open, review, manual review or resolved. Only resolved incidents have closedAt. Historical incidents use the same schema.
- Derive classifications from current data using the [decision table](REQUIREMENTS.md). Keep expected answers outside the agent inputs.

## Seed fixture for INC-1042

Use flow O2C-01 and runbook RB-01. Generate one timed-out attempt and one pending message per row. The dash represents an absent SAP row.

| ref | Salesforce cents | SAP cents | Expected initial classification |
| --- | ---: | ---: | --- |
| SO-4101 | 125000 | 125000 | Matched |
| SO-4102 | 83000 | — | Missing |
| SO-4103 | 217500 | 217500 | Matched |
| SO-4104 | 42000 | — | Missing |
| SO-4105 | 91000 | 81000 | Conflict |
| SO-4106 | 65000 | — | Missing |

Example linked records for SO-4102, shown together for readability. The generator writes each array to its corresponding file.

```json
{
  "salesforce_orders": [{"ref":"SO-4102","customerId":"C-02","cents":83000,"createdAt":"2026-12-19T08:31:00Z"}],
  "sap_orders": [],
  "integration_config": [{"flowId":"O2C-01","source":"Salesforce","middleware":"MuleSoft","destination":"SAP","timeoutMs":30000,"runbookId":"RB-01"}],
  "integration_logs": [
    {"logId":"L-21","correlationId":"COR-02","ref":"SO-4102","flowId":"O2C-01","attempt":1,"event":"SENT","at":"2026-12-19T08:32:00Z"},
    {"logId":"L-22","correlationId":"COR-02","ref":"SO-4102","flowId":"O2C-01","attempt":1,"event":"TIMEOUT","at":"2026-12-19T08:32:30Z"}
  ],
  "failed_messages": [{"messageId":"M-02","incidentId":"INC-1042","logId":"L-22","status":"pending"}],
  "incidents": [{"incidentId":"INC-1042","flowId":"O2C-01","openedAt":"2026-12-19T08:33:00Z","phase":"open"}],
  "runbooks": [{"runbookId":"RB-01","title":"Order creation timeout","steps":["Check SAP","Review missing orders","Request approval","Recheck and replay","Reconcile"]}]
}
```

## Generation and validation

1. Use a fixed seed and clock. Identical inputs must produce identical files, including ordering and timestamps.
2. Reject broken references, duplicate primary keys, invalid cents and inconsistent event order. Preserve duplicate SAP external references as incident evidence.
3. Load the affected Salesforce rows into orders and the SAP rows into sap in the current simulator. Preserve ref and cents. A failed file load must never become an empty SAP result.
4. Keep the original fixture immutable. Replay updates a session copy, adds a new SAP ID for each creation and records the attempt. Mark all messages for each verified reference reconciled and hold unresolved exceptions.
5. Add separate test cases for repeated timeouts, delayed commits, duplicate SAP records and unavailable lookups. Confirm the [baseline acceptance scenario](REQUIREMENTS.md) still passes.

## Day 2 implementation updates

The generated snapshot extends the baseline above. Each flow has a region and a default timeout runbook. Each incident selects its own runbookId. Runbook titles match the terminal failure event. Failed messages may reference TIMEOUT, AUTH_401, SCHEMA_422, DUPLICATE_409 or RATE_429. Each SAP row also produces a SAP_CREATED log for validating lookup completeness. SENT and the terminal event still delimit each attempt.

The browser loads all seven arrays, validates their links and groups open messages by incident and reference. Only TIMEOUT supports replay. The other event codes simulate failure responses and the runbooks suggest follow-up checks. They do not model real authentication, schema validation or throttling services. Replay changes session SAP rows and incident history. Updating individual queue records and appending structured replay logs remain planned work.
