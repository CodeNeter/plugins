/** Reviewed public-client policy. mcp.json stays closed; this object lives in the catalog index. */

const redirectHosts = new Set(['127.0.0.1', 'localhost'])
const redirectPaths = new Set(['/mcp/callback', '/', '/oauth/callback'])
const policyKeys = new Set(['clientId', 'scopes', 'redirect', 'scopeDelimiter', 'sendResource', 'hostedCallback'])

function scopeToken(value) {
  return typeof value === 'string' && value.length > 0 && value.length <= 160 && !/[\s,\u0000-\u001f\u007f]/.test(value)
}

export function validPublicOAuthPolicy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const policy = value
  const keys = Object.keys(policy)
  if (keys.length === 0 || keys.some(key => !policyKeys.has(key))) return false
  if (!keys.includes('clientId') || !keys.includes('redirect')) return false
  if ('clientSecret' in policy || 'client_secret' in policy || 'registration' in policy) return false
  if (typeof policy.clientId !== 'string' || !/^[A-Za-z0-9._~+-]{1,200}$/.test(policy.clientId)) return false
  const redirect = policy.redirect
  if (!redirect || typeof redirect !== 'object' || Array.isArray(redirect) || Object.keys(redirect).length !== 3) return false
  if (!redirectHosts.has(redirect.hostname) || !redirectPaths.has(redirect.pathname)) return false
  if (!Number.isInteger(redirect.port) || redirect.port < 1 || redirect.port > 65535) return false
  if (policy.hostedCallback !== undefined && (policy.hostedCallback !== 'codeneter-https-v1' || redirect.hostname !== '127.0.0.1' || redirect.port !== 8731 || redirect.pathname !== '/oauth/callback')) return false
  if (policy.scopes !== undefined) {
    if (!Array.isArray(policy.scopes) || policy.scopes.length < 1 || policy.scopes.length > 64) return false
    if (new Set(policy.scopes).size !== policy.scopes.length || policy.scopes.some(scope => !scopeToken(scope))) return false
  }
  if (policy.scopeDelimiter !== undefined && policy.scopeDelimiter !== ' ' && policy.scopeDelimiter !== ',') return false
  if (policy.sendResource !== undefined && typeof policy.sendResource !== 'boolean') return false
  return true
}

export function publicRedirectUri(policy) {
  if (policy.hostedCallback) return 'https://codeneter.com/mcp/oauth/callback'
  return `http://${policy.redirect.hostname}:${policy.redirect.port}${policy.redirect.pathname}`
}

export function publicScopeValue(policy) {
  if (!policy.scopes) return
  return policy.scopes.join(policy.scopeDelimiter ?? ' ')
}
