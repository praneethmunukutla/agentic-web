import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {Engine, AgentNetwork, validateNetwork, parseHocon} from './runtime/index.js'
import {selectIncident, registerActions, evidence} from './site-actions.mjs'
import {loadSnapshot} from './snapshot.mjs'
import {investigate, approveReplay} from './incident.mjs'

const read = path => readFile(new URL(path, import.meta.url),'utf8')
const cases = await loadSnapshot(async name => JSON.parse(await read('data/'+name+'.json')))

test('runtime routes a scripted diagnostic turn through all five local actions', async () => {
  const manifest = JSON.parse(await read('agent-manifest.json'))
  const entry = manifest.networks[0]
  const network = new AgentNetwork(parseHocon(await read(entry.hocon)),entry.name)
  assert.deepEqual(validateNetwork(network).errors,[])
  const base = 'https://example.invalid'
  const engine = new Engine({originUrl:base})
  const scope = {base,network:entry.name}
  registerActions({register: action => engine.actions.register(scope,action)})
  const catalog = engine.actions.catalog(scope)
  assert.equal(catalog.length,5)
  assert.ok(catalog.every(action => action.effect==='read'))
  const s = structuredClone(cases[0])
  selectIncident(s)
  const names = manifest.actions.agentTools.map(name=>'website_'+name)
  const replies = []
  const llm = {async chat({tools,messages}) {
    if (messages.at(-1).role === 'tool') replies.push(messages.at(-1).content)
    const name = names[replies.length]
    if (!name) return {content:'Done',toolCalls:[],finishReason:'stop'}
    const args = {incidentId:s.id}
    if (name.endsWith('transaction_history')) args.ref = 'SO-4105'
    return {content:'',finishReason:'tool_calls',toolCalls:[{id:name,type:'function',
      function:{name,arguments:JSON.stringify(args)}}]}
  }}
  engine.top = {base,network,manifest,llm}
  await engine.run('Diagnose INC-1042')
  for (const [i,word] of ['TIMEOUT','81000','190000','Conflict','RB-01'].entries())
    assert.ok(replies[i]?.includes(word), String(replies[i]).slice(0,250))
  assert.deepEqual(s,cases[0])
})

test('scope, eligibility and refreshed SAP state match the operator console', () => {
  for (const s of structuredClone(cases)) {
    selectIncident(s)
    assert.throws(()=>evidence('search_logs','INC-0000'))
    assert.throws(()=>evidence('get_transaction_history',s.id,'SO-9999'))
    const impact = () => evidence('calculate_business_impact',s.id).result
    investigate(s)
    assert.deepEqual(impact().replayRefs,s.plan.map(o=>o.ref))
    if (s.plan.length) {
      approveReplay(s)
      assert.equal(impact().replayCents,0)
      assert.equal(evidence('get_transaction_history',s.id,'SO-4102').result.status,'Matched')
    }
  }
})
