// All amounts are USD cents. Each row represents a timed-out CRM request.
export function createIncident() {
  const orders = [125000, 83000, 217500, 42000, 91000, 65000].map((cents, i) =>
    ({ref: 'SO-' + (4101 + i), cents}))
  const sap = [orders[0], orders[2], {...orders[4], cents: 81000}].map(o => ({...o}))
  return {orders, sap, phase:'open', audit:['MuleSoft reported six timeouts while creating SAP orders.']}
}

export function classify({sap}, order) {
  const matches = sap.filter(row => row.ref === order.ref)
  if (!matches.length) return 'Missing'
  if (matches.length > 1) return 'Duplicate'
  return matches[0].cents === order.cents ? 'Matched' : 'Conflict'
}

const missing = state => state.orders.filter(o => classify(state,o) === 'Missing')

export function eligibleOrders(state) {
  return state.event && state.event !== 'TIMEOUT' ? [] : missing(state)
}

export function investigate(state) {
  if (state.phase !== 'open') throw Error('Investigation already performed')
  state.plan = eligibleOrders(state).map(o => ({...o}))
  state.phase = state.plan.length ? 'review' : 'manual review'
  state.audit.push('Compared CRM references and amounts against SAP. Proposed replay of ' +
    (state.plan.map(o => o.ref).join(', ') || 'no orders') + '.')
}

export function approveReplay(state) {
  if (state.phase !== 'review') throw Error('No pending plan')
  state.audit.push('Operator approved the displayed plan.')
  for (const order of state.plan) {
    const current = state.orders.find(o => o.ref === order.ref)
    // A delayed SAP commit may have arrived during approval.
    if (current?.cents !== order.cents || classify(state, order) !== 'Missing') {
      state.audit.push('Skipped ' + order.ref + ' because records changed.')
      continue
    }
    state.sap.push({...order, sapId:'REPLAY-'+order.ref, createdAt:new Date().toISOString()})
    state.audit.push('Created SAP order for ' + order.ref + '.')
  }
  const outstanding = state.orders.filter(o => classify(state,o) !== 'Matched')
  state.phase = outstanding.length ? 'manual review' : 'resolved'
  state.audit.push('Verified ' + (state.orders.length - outstanding.length) + ' of ' + state.orders.length +
    ' orders.' + (outstanding.length ? ' Review ' + outstanding.map(o => o.ref).join(', ') + '.' : ''))
}
