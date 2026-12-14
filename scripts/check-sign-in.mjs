// Replays Desktop's browser sign-in rules for listings with no auth declaration. Public GET requests,
// plus one unsigned MCP initialize request per server to see whether it answers without sign-in.
// Usage: node scripts/check-sign-in.mjs [plugin-id ...]
import { readFileSync } from 'node:fs'

const ids = new Set(process.argv.slice(2))
const plugins = JSON.parse(readFileSync('.codeneter-plugin/marketplace.json', 'utf8')).plugins
  .filter(p => (!ids.size || ids.has(p.id)) && !p.bearer && !p.registration && !p.oauth && !p.childEnv && !p.unavailable && Object.keys(p.servers ?? {}).length)
const get = async url => {
  try { const r = await fetch(url, { headers: { accept: 'application/json' }, signal: AbortSignal.timeout(12000) }); return r.ok ? await r.json().catch(() => null) : null } catch { return null }
}
const initialize = JSON.stringify({ jsonrpc: '2.0', id: 1, method: 'initialize', params: { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'codeneter-check', version: '0' } } })
const answersUnsigned = async url => {
  try {
    const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream' }, body: initialize, redirect: 'manual', signal: AbortSignal.timeout(12000) })
    await r.body?.cancel().catch(() => {})
    return r.ok
  } catch { return false }
}
let notReady = 0
for (const p of plugins) for (const [server, serverUrl] of Object.entries(p.servers)) {
  const url = new URL(serverUrl)
  const path = url.pathname.replace(/\/$/, '')
  let prm = null
  for (const candidate of [`${url.origin}/.well-known/oauth-protected-resource${path}`, `${url.origin}/.well-known/oauth-protected-resource`]) { prm = await get(candidate); if (prm?.authorization_servers) break; prm = null }
  const issuer = new URL(prm?.authorization_servers?.[0] ?? url.origin)
  const issuerPath = issuer.pathname.replace(/\/$/, '')
  let as = null
  for (const candidate of [`${issuer.origin}/.well-known/oauth-authorization-server${issuerPath}`, `${issuer.origin}/.well-known/openid-configuration${issuerPath}`, `${issuer.origin}${issuerPath}/.well-known/openid-configuration`, `${issuer.origin}/.well-known/oauth-authorization-server`]) { as = await get(candidate); if (as?.token_endpoint) break; as = null }
  const pinned = new Set((p.signInHosts?.[server] ?? []).map(host => `https://${host}`))
  const problems = [], notes = []
  if (await answersUnsigned(serverUrl)) problems.push('answers without sign-in')
  if (!prm) problems.push('no protected-resource metadata')
  if (!as) problems.push('no authorization server metadata')
  else {
    if (new URL(as.issuer).href !== issuer.href) problems.push(`issuer mismatch (${as.issuer})`)
    if (!as.registration_endpoint) problems.push('no registration_endpoint')
    for (const [step, endpoint] of [['authorize', as.authorization_endpoint], ['register', as.registration_endpoint], ['token', as.token_endpoint]]) {
      if (endpoint && new URL(endpoint).origin !== issuer.origin && !pinned.has(new URL(endpoint).origin)) problems.push(`${step} on ${new URL(endpoint).host}`)
    }
    if (!(as.token_endpoint_auth_methods_supported ?? []).includes('none')) notes.push('public clients not listed')
  }
  if (problems.length) notReady++
  console.log(`${p.id}/${server}`.padEnd(36), problems.length ? 'NOT READY: ' + problems.join('; ') : 'ok' + (notes.length ? ` (${notes.join('; ')})` : ''))
}
process.exitCode = notReady ? 1 : 0
