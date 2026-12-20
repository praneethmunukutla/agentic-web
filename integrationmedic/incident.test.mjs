import test from 'node:test'
import assert from 'node:assert/strict'
import {createIncident, investigate, approveReplay, classify} from './incident.mjs'

test('requires review, preserves conflicts and prevents repeat execution', () => {
  const s = createIncident()
  assert.throws(() => approveReplay(s))
  investigate(s)
  assert.equal(s.sap.length, 3)
  assert.deepEqual(s.plan.map(o => o.ref), ['SO-4102','SO-4104','SO-4106'])
  approveReplay(s)
  assert.equal(s.phase, 'manual review')
  assert.equal(classify(s,s.orders[4]), 'Conflict')
  assert.equal(s.sap.length, 6)
  assert.throws(() => approveReplay(s))
})
test('late commit is skipped, corrected mismatch permits resolution', () => {
  const s = createIncident()
  investigate(s)
  s.sap.push({...s.orders[1]})
  s.sap[2].cents = s.orders[4].cents
  approveReplay(s)
  assert.equal(s.phase, 'resolved')
  assert.equal(s.sap.length, 6)
})
test('existing duplicates are flagged even when amounts match', () => {
  const s = createIncident()
  s.sap.push({...s.orders[0]})
  investigate(s)
  approveReplay(s)
  assert.equal(classify(s,s.orders[0]), 'Duplicate')
  assert.equal(s.sap.length, 7)
})
