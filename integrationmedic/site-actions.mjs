import {classify, eligibleOrders} from './incident.mjs'

// The console owns session state. Only copied evidence crosses the tool boundary.
let selected = null
export function selectIncident(state) {
  selected = state
}

const sum = orders => orders.reduce((total, order) => total + order.cents, 0)
function lookup(state, order) {
  return {
    ref: order.ref, sourceCents: order.cents, status: classify(state, order),
    sap: state.sap.filter(row => row.ref === order.ref)
  }
}

const tools = {
  search_logs: {
    description: 'Read original failed attempts with log IDs for the currently selected incident.',
    read: state => state.logs.filter(log => log.event === state.event)
  },
  get_transaction_history: {
    description: 'Trace one order reference through original logs and current SAP records.',
    read(state, ref) {
      const order = state.orders.find(row => row.ref === ref)
      if (!order) throw Error('Reference outside selected incident')
      return {...lookup(state, order), logs: state.logs.filter(row => row.ref === ref)}
    }
  },
  calculate_business_impact: {
    description: 'Read original affected value and current replay candidates in integer USD cents.',
    read(state) {
      const eligible = eligibleOrders(state)
      return {affectedOrders: state.orders.length, affectedCents: sum(state.orders),
        replayCents: sum(eligible), replayRefs: eligible.map(order => order.ref)}
    }
  },
  check_duplicate_orders: {
    description: 'Compare each source order with current SAP rows for duplicates, mismatches and missing orders.',
    read: state => state.orders.map(order => lookup(state, order))
  },
  search_runbooks: {
    description: 'Read the selected failure runbook. Steps are recommendations, not evidence of cause.',
    read: state => state.book
  }
}

export function evidence(name, incidentId, ref) {
  if (!selected || selected.id !== incidentId || !Object.hasOwn(tools, name))
    throw Error('Select the requested incident in the console first')
  return structuredClone({incidentId, flow: selected.flow, phase: selected.phase,
    result: tools[name].read(selected, ref)})
}

export function registerActions(actions) {
  for (const [name, tool] of Object.entries(tools)) {
    const properties = {incidentId: {type:'string', description:'Selected incident ID, e.g. INC-1042'}}
    if (name === 'get_transaction_history') properties.ref = {type:'string', description:'Salesforce order reference'}
    actions.register({
      name, description: tool.description, effect:'read',
      inputSchema: {type:'object', properties, required:Object.keys(properties), additionalProperties:false},
      execute: ({incidentId, ref}) => evidence(name, incidentId, ref)
    })
  }
}
