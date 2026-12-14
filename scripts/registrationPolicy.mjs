/** User-supplied OAuth client registration. Values never belong in the catalog. */

const redirectHosts = new Set(['127.0.0.1', 'localhost'])
const redirectPaths = new Set(['/mcp/callback', '/', '/oauth/callback'])
const policyKeys = new Set(['issuer', 'tokenEndpoint', 'redirect', 'inputs'])
const inputKeys = new Set(['id', 'type', 'sensitive', 'required', 'title', 'help', 'stage', 'role'])
const slug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]*$/.test(value)

function substitution(value) {
  return /\$\{[^}]*\}/.test(value) || /\$[A-Za-z_]/.test(value)
}

function text(value, max) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !substitution(value)
}

function exactHttps(value) {
  if (typeof value !== 'string' || value.length > 300 || substitution(value)) return ''
  try {
    const url = new URL(value)
    if (url.protocol !== 'https:' || url.username || url.password || url.hash || url.search) return ''
    return url.href
  } catch { return '' }
}

export function registrationPinsMatch(policy, issuer, tokenEndpoint) {
  if (!validRegistrationPolicy(policy)) return false
  const pinnedIssuer = exactHttps(policy.issuer)
  const pinnedToken = exactHttps(policy.tokenEndpoint)
  return Boolean(pinnedIssuer && pinnedToken && exactHttps(issuer) === pinnedIssuer && exactHttps(tokenEndpoint) === pinnedToken)
}

export function validRegistrationPolicy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const policy = value
  const keys = Object.keys(policy)
  if (keys.length !== policyKeys.size || keys.some(key => !policyKeys.has(key))) return false
  if (!exactHttps(policy.issuer)) return false
  const token = exactHttps(policy.tokenEndpoint)
  if (!token || new URL(token).pathname === '/') return false
  if ('clientSecret' in policy || 'client_secret' in policy || 'clientId' in policy || 'header' in policy || 'value' in policy) return false
  const redirect = policy.redirect
  if (!redirect || typeof redirect !== 'object' || Array.isArray(redirect) || Object.keys(redirect).length !== 3) return false
  if (!redirectHosts.has(redirect.hostname) || !redirectPaths.has(redirect.pathname)) return false
  if (!Number.isInteger(redirect.port) || redirect.port < 1 || redirect.port > 65535) return false
  if (!Array.isArray(policy.inputs) || policy.inputs.length < 2 || policy.inputs.length > 4) return false
  const roles = []
  for (const input of policy.inputs) {
    if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== inputKeys.size) return false
    if (Object.keys(input).some(key => !inputKeys.has(key))) return false
    if (!slug(input.id) || input.type !== 'string' || typeof input.sensitive !== 'boolean' || typeof input.required !== 'boolean') return false
    if (input.stage !== 'register' || !text(input.title, 80) || !text(input.help, 400)) return false
    if (input.role === 'client_id') {
      if (input.sensitive !== false || input.required !== true) return false
    } else if (input.role === 'client_secret') {
      if (input.sensitive !== true || input.required !== true) return false
    } else if (input.role === 'stored') {
      if (input.sensitive !== true && input.sensitive !== false) return false
    } else return false
    roles.push(input.role)
  }
  if (new Set(policy.inputs.map(input => input.id)).size !== policy.inputs.length) return false
  const count = role => roles.filter(item => item === role).length
  return count('client_id') === 1 && count('client_secret') === 1 && count('stored') <= 1
}

export function registrationRedirectUri(policy) {
  return `http://${policy.redirect.hostname}:${policy.redirect.port}${policy.redirect.pathname}`
}

function secretAccepted(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 4096 && !/[\u0000-\u001f\u007f]/.test(value) && !substitution(value)
}

function clientIdAccepted(value) {
  return typeof value === 'string' && /^[A-Za-z0-9._~+/=-]{1,200}$/.test(value) && !substitution(value)
}

/** Both connector credentials are required together. A stored input may be optional and is not transmitted. */
export function acceptRegistrationFields(policy, value) {
  if (!validRegistrationPolicy(policy)) throw new Error('Enter the client ID and client secret together.')
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Enter the client ID and client secret together.')
  const allowed = new Set(policy.inputs.map(input => input.id))
  if (Object.keys(value).some(key => !allowed.has(key))) throw new Error('Enter the client ID and client secret together.')
  const fields = {}
  for (const input of policy.inputs) {
    const raw = value[input.id]
    if (raw === undefined || raw === '') {
      if (input.required) throw new Error('Enter the client ID and client secret together.')
      continue
    }
    const accepted = input.role === 'client_id' ? clientIdAccepted(raw)
      : input.role === 'client_secret' ? secretAccepted(raw)
      : typeof raw === 'string' && raw.length <= 200 && !/[\u0000-\u001f\u007f]/.test(raw) && !substitution(raw)
    if (!accepted) throw new Error('Enter the client ID and client secret together.')
    fields[input.id] = raw
  }
  return fields
}

export function validUnavailablePolicy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value) || Object.keys(value).length !== 1) return false
  return text(value.help, 700)
}
