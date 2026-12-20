import {readFile} from 'node:fs/promises'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {loadSnapshot} from './snapshot.mjs'
import {investigate, approveReplay, classify} from './incident.mjs'

const read = async name => JSON.parse(await readFile(new URL('./data/'+name+'.json',import.meta.url)))
test('only active timeouts permit replay', async () => {
  const cases = await loadSnapshot(read)
  assert.equal(cases.length,5)
  for (const s of cases) investigate(s)
  const [s,...held] = cases
  assert.equal(s.orders.reduce((n,o)=>n+o.cents,0),623500)
  assert.equal(s.plan.reduce((n,o)=>n+o.cents,0),190000)
  approveReplay(s)
  assert.equal(s.orders.filter(o=>classify(s,o)==='Matched').length,5)
  for (const item of held) {
    assert.deepEqual(item.plan,[])
    assert.throws(()=>approveReplay(item))
  }
  assert.equal(classify(held[2],held[2].orders[0]),'Duplicate')
})
test('missing or truncated SAP results block investigation', async () => {
  for (const cut of [0,1]) await assert.rejects(loadSnapshot(async name => {
    const rows = await read(name)
    return name === 'sap_orders' ? rows.slice(0,cut) : rows
  }))
})
test('two failed attempts count once', async () => {
  const [s] = await loadSnapshot(async name => {
    const rows = await read(name)
    if (name === 'failed_messages') rows.push({...rows[0],messageId:'M-NEW',logId:'L-END'})
    if (name === 'integration_logs') {
      const first = rows.find(r=>r.ref==='SO-4101')
      rows.push({...first,attempt:2,logId:'L-START',at:'2026-12-19T08:33:00Z'},
        {...first,attempt:2,logId:'L-END',event:'TIMEOUT',at:'2026-12-19T08:33:30Z'})
    }
    return rows
  })
  assert.equal(s.orders.length,6)
})
