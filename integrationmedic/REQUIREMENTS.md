# IntegrationMedic | First release requirements

## Operator goal

An L1 support engineer sees six Salesforce orders time out in MuleSoft. SAP may have committed an order before the response was lost. The engineer needs to identify missing orders, explain the evidence to an L2 operator and recover eligible orders without creating duplicates. The L2 operator approves the proposed changes and owns unresolved exceptions.

This slice covers order creation only, using synthetic USD orders and a simulated ServiceNow incident. Fulfillment, billing, real enterprise access and unattended retries are outside the demo.

## What exists today

The [simulator](incident.mjs) compares six in-memory orders, previews a replay, checks SAP again before writing and reports exceptions. One person can play both roles. Reset clears all changes and history. The console loads generated data and offers a read-only diagnostic assistant. Separate operator roles and the ERP peer remain planned work.

## Operator workflow and acceptance criteria

| ID | Requirement | How to verify |
| --- | --- | --- |
| R1 | Group timeout messages by incident and trace each attempt through MuleSoft to its Salesforce order. | A second timeout for the same reference adds evidence without increasing order count or value. |
| R2 | Show the Salesforce amount, SAP evidence and recommended action per order. | Apply the decision table below. A timeout alone never authorizes replay. |
| R3 | Report affected order value and proposed replay value separately. | Sum integer cents once per Salesforce reference. Describe both as order values, never lost revenue. |
| R4 | Preview the exact references and amounts before a write. Allow the operator to decline. | Investigation and decline leave SAP unchanged. A changed source amount requires fresh review. |
| R5 | Recheck the source and SAP immediately before each approved write. | A late SAP commit skips that order. Repeating approval creates no extra orders. |
| R6 | Reconcile every affected reference after replay. | Resolve only if every reference has exactly one matching SAP record. Otherwise show manual review with reasons and remaining references. |
| R7 | Keep a session history of evidence, proposed actions, operator decisions, skips, writes and verification. | An operator can explain why each order was replayed or held. Reset restores the original fixture. |

## Decision table

Use the first applicable row. The simulator assumes a complete, authoritative SAP lookup and serial execution. A real connector would also need destination-enforced idempotency to handle concurrent writes.

| Evidence | Decision | Action |
| --- | --- | --- |
| Source invalid, lookup failed or result incomplete | Unknown | Hold for investigation |
| Multiple SAP rows for one reference | Duplicate | Escalate without writing |
| One SAP row with different amount | Conflict | Hold for manual review |
| One SAP row with equal amount | Matched | Skip creation |
| No SAP row after successful lookup | Missing | Propose one replay per reference |

## Baseline acceptance scenario

Run the [local demo](README.md) and investigate INC-1042. Six timed-out orders total **$6,235**. SO-4101 and SO-4103 already match. SO-4105 shows $910 in Salesforce and $810 in SAP. Approve only SO-4102, SO-4104 and SO-4106 for **$1,900** combined. Expect five matches, zero new duplicates and SO-4105 still in manual review. Never overwrite its SAP amount.

## Agent milestone

Use the [challenge MVP specification](../docs/worldwide_agentic_web_mvp_spec.md) for browser execution and public network artifacts. Publish an incident coordinator and a separate ERP peer. With consent, the coordinator asks the peer for order evidence. If consent is declined and evidence is unavailable, hold the affected orders. Keep model credentials out of peer context.

The agent must cite log IDs and SAP lookup results, distinguish an observed timeout from an unproven cause and explain the proposed plan. Application code computes totals, checks eligibility and enforces approval. Test the same fixture with and without the agent and require identical replay eligibility.

## Next implementation milestone

Verify live provider responses against [the baseline](DATA_MODEL.md), then introduce the independent ERP peer. Run `node --test integrationmedic/*.test.mjs` from the repository root.
