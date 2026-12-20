# IntegrationMedic

From the repository root, regenerate the seven synthetic files with Python 3.10+ (standard library only). This overwrites the generated files under integrationmedic/data. Run tests before starting the local server.

    python3 integrationmedic/generator/generate_data.py
    node --test integrationmedic/*.test.mjs

    python3 -m http.server 8080 --bind 127.0.0.1 --directory integrationmedic


Open http://127.0.0.1:8080 and select **Investigate orders**. Two orders already exist. Three are missing ($1,900 total). SO-4105 has a $100 discrepancy. Approve replay and verify five matches with one exception. Reset to repeat.

This is a deterministic, in-memory simulator. The approval button is a demo control. No SAP credentials or real enterprise connections are involved. The simulator and evidence viewer work without an AI key.

Use the incident selector to inspect the other four scenarios. Expired credentials, missing payload fields and throttling need remediation before retry. Duplicate SAP rows need investigation. The simulator holds all four for manual review. Switching preserves session state. Reset restores only the selected incident.

The seed contains 50 resolved historical incidents and five open incidents. Only open incidents appear in the console. See [the data contract](DATA_MODEL.md) and [operator requirements](REQUIREMENTS.md).

## Diagnostic assistant

Select INC-1042. Expand **Inspect diagnostic evidence** and choose SO-4105 to check the original log IDs and current SAP amount. The evidence panel works locally without inference.

For live chat, configure a tool-capable model in **AI model settings** in the assistant. The default router follows the repository's Otari example. Choose a model available to your provider. Questions, conversation context and returned evidence can go to that provider and incur charges. Use synthetic data only. Never include credentials in chat or source files.

Try “Diagnose INC-1042. Cite the timeout logs and SAP evidence, calculate replay value and list exceptions.” Expect $1,900 eligible and SO-4105 held. After approving replay on the console, ask again with the same incident ID. Expect zero eligible value. When switching incidents include the new ID in your question. Resetting an incident does not clear the conversation.

The [manifest](agent-manifest.json) connects the [diagnostic network](integrationmedic.network.json) to five [local actions](site-actions.mjs). Each requires the selected incident ID. The transaction trace also requires a reference. Original logs remain unchanged after recovery. Current SAP results reflect session writes. Only the console can approve replay.

The runtime directory is an unchanged copy of examples/marrow_point_pizza_agentified/runtime with its Apache license. The agent test scripts the model interface and runs the actual runtime tool loop offline. It does not evaluate live model accuracy or cross-site conformance.
