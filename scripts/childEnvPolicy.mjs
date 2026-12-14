/** Reviewed local process. The secret is not part of the policy and is not a template. */

const policyKeys = new Set(['package', 'version', 'integrity', 'filesHash', 'args', 'input', 'env'])
const inputKeys = new Set(['id', 'type', 'sensitive', 'required', 'title', 'help'])
const packageName = /^(?:@[a-z0-9][a-z0-9._-]*\/)?[a-z0-9][a-z0-9._-]*$/
const argToken = /^--[a-z0-9]+(?:-[a-z0-9]+)*$/

function substitution(value) {
  return /\$\{[^}]*\}/.test(value) || /\$[A-Za-z_]/.test(value)
}

function text(value, max) {
  return typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !substitution(value)
}

export function validChildEnvPolicy(value) {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false
  const policy = value
  const keys = Object.keys(policy)
  if (keys.length !== policyKeys.size || keys.some(key => !policyKeys.has(key))) return false
  if ('command' in policy || 'cwd' in policy || 'shell' in policy || 'url' in policy || 'value' in policy) return false
  if (!packageName.test(policy.package) || !/^\d+\.\d+\.\d+$/.test(policy.version)) return false
  if (typeof policy.integrity !== 'string' || !/^sha512-[A-Za-z0-9+/]{86}==$/.test(policy.integrity)) return false
  if (typeof policy.filesHash !== 'string' || !/^[a-f0-9]{64}$/.test(policy.filesHash)) return false
  if (!Array.isArray(policy.args) || policy.args.length < 1 || policy.args.length > 4 || policy.args.some(arg => typeof arg !== 'string' || !argToken.test(arg))) return false
  const input = policy.input
  if (!input || typeof input !== 'object' || Array.isArray(input) || Object.keys(input).length !== inputKeys.size) return false
  if (Object.keys(input).some(key => !inputKeys.has(key))) return false
  if (!/^[a-z0-9][a-z0-9_-]*$/.test(input.id) || input.type !== 'string' || input.sensitive !== true || input.required !== true) return false
  if (!text(input.title, 80) || !text(input.help, 700)) return false
  const envKeys = Object.keys(policy.env ?? {})
  if (!policy.env || typeof policy.env !== 'object' || Array.isArray(policy.env) || envKeys.length !== 1) return false
  const [envName] = envKeys
  return /^[A-Z][A-Z0-9_]{0,63}$/.test(envName) && policy.env[envName] === input.id
}
