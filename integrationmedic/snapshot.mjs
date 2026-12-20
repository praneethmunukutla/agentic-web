const keys = {
  salesforce_orders:'ref', sap_orders:'sapId', integration_logs:'logId',
  failed_messages:'messageId', integration_config:'flowId', incidents:'incidentId', runbooks:'runbookId'
}
function check(ok) {
  if (!ok) throw Error('Incomplete or inconsistent enterprise snapshot')
}
export async function loadSnapshot(read) {
  const tables = {}
  await Promise.all(Object.keys(keys).map(async name => {
    const rows = await read(name)
    check(Array.isArray(rows) && rows.length)
    const index = tables[name] = new Map()
    for (const row of rows) {
      const id = row[keys[name]]
      check(typeof id === 'string' && /^[A-Z0-9-]+$/.test(id) && !index.has(id))
      index.set(id,row)
    }
  }))
  const {salesforce_orders:orders, sap_orders:sap, integration_logs:logs,
    integration_config:flows, incidents, runbooks, failed_messages:messages} = tables
  const created = new Map(), sent = new Map(), outcomes = new Set()
  for (const row of [...orders.values(), ...sap.values()])
    check(orders.has(row.ref) && Number.isSafeInteger(row.cents) && row.cents > 0)
  for (const flow of flows.values()) check(runbooks.has(flow.runbookId))
  for (const log of logs.values()) {
    check(orders.has(log.ref) && flows.has(log.flowId))
    const key = log.correlationId + '/' + log.attempt
    if (log.event === 'SENT') {
      check(!sent.has(key))
      sent.set(key,log)
    } else {
      const start = sent.get(key)
      check(start && start.ref === log.ref && start.flowId === log.flowId && start.at < log.at)
      if (log.event === 'SAP_CREATED') created.set(log.ref,(created.get(log.ref) ?? 0)+1)
      else {
        check(!outcomes.has(key))
        outcomes.add(key)
      }
    }
  }
  check(sent.size === outcomes.size)
  for (const row of sap.values()) created.set(row.ref,created.get(row.ref)-1)
  check([...created.values()].every(count => count === 0))
  const groups = new Map()
  for (const incident of incidents.values()) {
    check(flows.has(incident.flowId) && runbooks.has(incident.runbookId))
    groups.set(incident.incidentId,new Map())
  }
  for (const message of messages.values()) {
    const log = logs.get(message.logId), incident = incidents.get(message.incidentId)
    check(log && incident && incident.flowId === log.flowId &&
      runbooks.get(incident.runbookId).title === log.event)
    groups.get(message.incidentId).set(log.ref,orders.get(log.ref))
  }
  return [...incidents.values()].filter(i => i.phase === 'open').map(i => {
    const refs = groups.get(i.incidentId)
    check(refs.size)
    const book = runbooks.get(i.runbookId)
    return {id:i.incidentId, flow:i.flowId, event:book.title, phase:'open',
      orders:[...refs.values()], sap:[...sap.values()].filter(r => refs.has(r.ref)),
      book, logs:[...logs.values()].filter(row => row.flowId === i.flowId && refs.has(row.ref)),
      audit:[book.steps[0]]}
  })
}
