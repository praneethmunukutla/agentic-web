# IntegrationMedic

From the repository root, regenerate the seven synthetic files with Python 3.10+ (standard library only). This overwrites the generated files under integrationmedic/data. Run tests before starting the local server.

    python3 integrationmedic/generator/generate_data.py
    node --test integrationmedic/*.test.mjs

    python3 -m http.server 8080 --bind 127.0.0.1 --directory integrationmedic


Open http://127.0.0.1:8080 and select **Investigate orders**. Two orders already exist. Three are missing ($1,900 total). SO-4105 has a $100 discrepancy. Approve replay and verify five matches with one exception. Reset to repeat.

This is a deterministic, in-memory simulator. The approval button is a demo control. No real credentials, SAP connections or model calls are involved. Next, expose the read-only investigation to the challenge browser runtime and keep replay behind explicit approval.

Use the incident selector to inspect the other four scenarios. Expired credentials, missing payload fields and throttling need remediation before retry. Duplicate SAP rows need investigation. The simulator holds all four for manual review. Switching preserves session state. Reset restores only the selected incident.

The seed contains 50 resolved historical incidents and five open incidents. Only open incidents appear in the console. See [the data contract](DATA_MODEL.md) and [operator requirements](REQUIREMENTS.md).
