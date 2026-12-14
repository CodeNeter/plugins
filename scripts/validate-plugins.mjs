import { createHash } from 'node:crypto'
import { lstat, readFile, readdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { validPublicOAuthPolicy } from './publicOAuthPolicy.mjs'
import { validRegistrationPolicy, validUnavailablePolicy } from './registrationPolicy.mjs'
import { validChildEnvPolicy } from './childEnvPolicy.mjs'

// The Google endpoints and scopes Desktop accepts (desktop/src/main/mcp/googleWorkspaceOAuth.ts).
// Desktop drops a listing outside this map, so the catalog must not publish one.
const googleAuth = 'https://www.googleapis.com/auth/'
const googleResourceScopes = {
  'https://sheetsmcp.googleapis.com/mcp/v1': [`${googleAuth}spreadsheets.readonly`, `${googleAuth}spreadsheets`],
  'https://docsmcp.googleapis.com/mcp/v1': [`${googleAuth}documents`],
  'https://slidesmcp.googleapis.com/mcp/v1': [`${googleAuth}presentations`],
  'https://calendarmcp.googleapis.com/mcp/v1': [`${googleAuth}calendar.events`],
  'https://drivemcp.googleapis.com/mcp/v1': [`${googleAuth}drive.file`],
  'https://gmailmcp.googleapis.com/mcp/v1': [`${googleAuth}gmail.modify`]
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const failures = []
const fail = message => failures.push(message)

function objectHash(type, bytes) {
  return createHash('sha1').update(`${type} ${bytes.length}\0`).update(bytes).digest()
}
// Desktop copies a package only within these limits (desktop/src/main/pluginMarketplace.ts),
// so a package outside them must fail here instead of at install.
async function treeHash(dir, budget = { count: 0, total: 0 }) {
  const nodes = []
  for (const name of await readdir(dir)) {
    if (!/^[\w-][\w.-]*$/.test(name) || ++budget.count > 1500) throw new Error(`${path.join(dir, name)} is not an allowed package entry`)
    const file = path.join(dir, name)
    const stat = await lstat(file)
    const folder = stat.isDirectory()
    if (!folder && !stat.isFile()) throw new Error(`${file} is not a regular file`)
    if (!folder && stat.mode & 0o111) throw new Error(`${file} is executable`)
    if (!folder && (stat.size > 4 * 1024 * 1024 || (budget.total += stat.size) > 32 * 1024 * 1024)) throw new Error(`${file} is too large`)
    const hash = folder ? await treeHash(file, budget) : objectHash('blob', await readFile(file))
    nodes.push({ key: name + (folder ? '/' : ''), bytes: Buffer.concat([Buffer.from(`${folder ? '40000' : '100644'} ${name}\0`), hash]) })
  }
  return objectHash('tree', Buffer.concat(nodes.sort((a, b) => a.key < b.key ? -1 : 1).map(node => node.bytes)))
}

const slackScopes = [
  'canvases:read', 'canvases:write',
  'channels:history', 'channels:read', 'channels:write',
  'chat:write',
  'emoji:read',
  'files:read', 'files:write',
  'groups:history', 'groups:read', 'groups:write',
  'im:history', 'im:read', 'im:write',
  'lists:read', 'lists:write',
  'mpim:history', 'mpim:read', 'mpim:write',
  'reactions:read', 'reactions:write',
  'search:read.files', 'search:read.im', 'search:read.mpim', 'search:read.private', 'search:read.public', 'search:read.users',
  'users:read', 'users:read.email'
]

const index = JSON.parse(await readFile(path.join(root, '.codeneter-plugin/marketplace.json'), 'utf8'))
if (index.catalogVersion !== 1 || !Array.isArray(index.plugins)) fail('catalogVersion must be 1')
if (typeof index.name !== 'string' || !/^[a-z0-9][a-z0-9-]*$/.test(index.name)) fail('marketplace name must be a lowercase slug')
if (typeof index.owner?.name !== 'string' || !index.owner.name.trim()) fail('marketplace owner.name is required')
const ids = (index.plugins ?? []).map(plugin => plugin.id)
if (new Set(ids).size !== ids.length) fail('plugin ids must be unique')

// Desktop leaves out a listing that breaks these rules (validEntry in desktop/src/main/pluginMarketplace.ts),
// so a pull request must not pass with one.
const slug = value => typeof value === 'string' && /^[a-z0-9][a-z0-9_-]*(?:\.[a-z0-9_-]+)*$/.test(value)
const sha = value => typeof value === 'string' && /^[0-9a-f]{40}$/.test(value)
const isObject = value => !!value && typeof value === 'object' && !Array.isArray(value)
for (const plugin of index.plugins ?? []) {
  if (!slug(plugin.id)) fail(`${plugin.id}: id must be a lowercase slug`)
  for (const key of ['name', 'publisher', 'version', 'description']) if (typeof plugin[key] !== 'string' || !plugin[key]) fail(`${plugin.id}: ${key} is required`)
  if (plugin.channel !== 'preview') fail(`${plugin.id}: channel must be preview`)
  if (!sha(plugin.revision) || !sha(plugin.tree)) fail(`${plugin.id}: revision and tree must be full hashes, never a branch or tag`)
  if (!/^(?:https:\/\/github\.com\/[\w.-]+\/[\w.-]+|catalog:plugins\/[a-z0-9][a-z0-9_-]*)$/.test(plugin.source ?? '')) fail(`${plugin.id}: source is not a catalog folder or a GitHub repository`)
  if (!Array.isArray(plugin.skills) || !plugin.skills.every(slug)) fail(`${plugin.id}: skills must be a list of slugs`)
  if (!isObject(plugin.servers)) { fail(`${plugin.id}: servers must be an object`); plugin.servers = {} }
  for (const [name, url] of Object.entries(plugin.servers)) if (!slug(name) || typeof url !== 'string' || !URL.canParse(url) || new URL(url).protocol !== 'https:') fail(`${plugin.id}: server ${name} needs an https URL`)
  for (const [name, policy] of Object.entries(plugin.bearer ?? {})) {
    const input = policy?.input
    if (!Object.hasOwn(plugin.servers, name)) fail(`${plugin.id}: bearer ${name} has no server`)
    if (plugin.oauth?.[name]) fail(`${plugin.id}: bearer ${name} shares a server with another auth mode`)
    const text = (value, max) => typeof value === 'string' && value.length > 0 && value.length <= max && value === value.trim() && !/\$\{[^}]*\}|\$[A-Za-z_]/.test(value)
    if (!isObject(policy) || Object.keys(policy).length !== 3 || policy.header !== 'Authorization' || !slug(input?.id) || policy.value !== `Bearer \${input:${input.id}}`) fail(`${plugin.id}: bearer ${name} must send "Bearer \${input:<id>}" in Authorization and nothing else`)
    if (!isObject(input) || Object.keys(input).length !== 6 || input.type !== 'string' || input.required !== true || input.sensitive !== true || !text(input.title, 80) || !text(input.help, 400)) fail(`${plugin.id}: bearer ${name} input needs id, type, title, help, and must be required and sensitive`)
  }
}

// Display fields for the Desktop plugin pages. All are optional; Desktop rejects the same bad shapes.
const categories = new Set(['Communication', 'Design', 'Developer tools', 'Productivity', 'Sales'])
const linkKeys = new Set(['website', 'docs', 'privacy', 'terms'])
const plainText = (value, max) => typeof value === 'string' && value.trim() === value && value.length > 0 && value.length <= max && !/\$\{|[\u0000-\u001f]/.test(value)
const httpsUrl = value => { try { const url = new URL(value); return url.protocol === 'https:' && url.href === value && !url.username && !url.password } catch { return false } }
for (const plugin of index.plugins ?? []) {
  if (plugin.category !== undefined && !categories.has(plugin.category)) fail(`${plugin.id}: category must be one of ${[...categories].join(', ')}`)
  if (plugin.longDescription !== undefined && !plainText(plugin.longDescription, 600)) fail(`${plugin.id}: longDescription must be plain text up to 600 characters`)
  if (plugin.links !== undefined && (!plugin.links || typeof plugin.links !== 'object' || Array.isArray(plugin.links) || Object.entries(plugin.links).some(([key, url]) => !linkKeys.has(key) || !httpsUrl(url)))) fail(`${plugin.id}: links may hold website, docs, privacy and terms as exact https URLs`)
  // Like Cursor's and Codex's plugins, the icon lives inside the package, so an installed copy keeps it.
  if (plugin.icon !== undefined && (typeof plugin.icon !== 'string' || !/^assets\/[a-z0-9][a-z0-9._-]*\.(svg|png)$/.test(plugin.icon))) fail(`${plugin.id}: icon must be assets/<name>.svg or .png inside the package`)
  // A publisher's package lives in its own repository, so its icon is kept in this catalog's assets/ instead.
  if (typeof plugin.icon === 'string') {
    const base = plugin.source?.startsWith('catalog:plugins/') ? path.join(root, plugin.source.slice('catalog:'.length)) : root
    const stat = await lstat(path.join(base, plugin.icon)).catch(() => null)
    if (!stat?.isFile() || stat.size > 64 * 1024) fail(`${plugin.id}: icon ${plugin.icon} must be a file of at most 64 KB in the package, or in assets/ for a publisher's package`)
  }
}

// signInHosts: exact extra HTTPS hosts a browser sign-in server's authorize, registration and token endpoints
// may use when they sit on another host than the issuer. Desktop applies the same rules.
const hostName = value => typeof value === 'string' && value.length <= 253 && !/^[0-9.]+$/.test(value) &&
  /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/.test(value)
for (const plugin of index.plugins ?? []) {
  if (plugin.signInHosts === undefined) continue
  const pinned = plugin.signInHosts && typeof plugin.signInHosts === 'object' && !Array.isArray(plugin.signInHosts) ? Object.entries(plugin.signInHosts) : []
  if (!pinned.length) fail(`${plugin.id}: signInHosts must name at least one server`)
  for (const [server, hosts] of pinned) {
    if (!Object.hasOwn(plugin.servers ?? {}, server)) fail(`${plugin.id}: signInHosts names unknown server ${server}`)
    if ([plugin.oauth, plugin.bearer, plugin.registration, plugin.unavailable].some(policies => policies && Object.hasOwn(policies, server))) fail(`${plugin.id}: signInHosts is only for browser sign-in servers with no other auth declaration`)
    if (!Array.isArray(hosts) || hosts.length < 1 || hosts.length > 4 || new Set(hosts).size !== hosts.length || !hosts.every(hostName)) fail(`${plugin.id}: signInHosts.${server} must list 1 to 4 exact lowercase host names`)
  }
}

for (const plugin of index.plugins ?? []) {
  if (!plugin.source?.startsWith('catalog:plugins/')) continue
  const directory = path.join(root, plugin.source.slice('catalog:'.length))
  // Desktop installs only this folder, so the license has to travel inside it.
  if (!(await lstat(path.join(directory, 'LICENSE')).catch(() => null))?.isFile()) fail(`${plugin.id}: package needs its own LICENSE file`)
  else {
    // One trademark line, about this plugin's own service. Batch 2 shipped 21 licenses that still carried Vercel's line.
    const license = await readFile(path.join(directory, 'LICENSE'), 'utf8')
    const marks = license.split('\n').filter(line => /^The .+ belongs? to /.test(line))
    const hosts = Object.values(plugin.servers ?? {}).map(url => new URL(url).host)
    const named = [...license.matchAll(/remote services? at (?:https:\/\/)?([\w.-]+)/g)].map(match => match[1])
    if (marks.length !== 1) fail(`${plugin.id}: LICENSE needs exactly one trademark line, found ${marks.length}`)
    for (const host of named) if (!hosts.some(server => server === host || server.endsWith(`.${host}`))) fail(`${plugin.id}: LICENSE names a service at ${host}, which is not this plugin's server`)
  }
  for (const skill of Array.isArray(plugin.skills) ? plugin.skills : []) {
    if (!(await lstat(path.join(directory, 'skills', skill, 'SKILL.md')).catch(() => null))?.isFile()) fail(`${plugin.id}: skill ${skill} has no SKILL.md`)
  }
  const tree = await treeHash(directory).then(hash => hash.toString('hex')).catch(error => { fail(`${plugin.id}: ${error.message}`); return '' })
  if (tree && tree !== plugin.tree) fail(`${plugin.id}: tree ${tree} does not match pin ${plugin.tree}`)
  if (plugin.revision !== plugin.tree) fail(`${plugin.id}: revision and tree differ`)
  const manifest = JSON.parse(await readFile(path.join(directory, 'plugin.json'), 'utf8'))
  if (manifest.$schema !== 'https://agent-plugins.org/schemas/1.0.0/plugin.schema.json') fail(`${plugin.id}: plugin.json schema`)
  if (manifest.version !== plugin.version) fail(`${plugin.id}: version mismatch`)
  if (manifest.license !== 'MIT') fail(`${plugin.id}: plugin.json needs "license": "MIT"`)
  const rawManifest = await readFile(path.join(directory, 'plugin.json'), 'utf8')
  if (rawManifest.includes('client_secret') || rawManifest.includes('clientSecret')) fail(`${plugin.id}: plugin.json contains a secret`)
  if (plugin.servers && Object.keys(plugin.servers).length) {
    const mcp = JSON.parse(await readFile(path.join(directory, 'mcp.json'), 'utf8'))
    const top = Object.keys(mcp)
    if (mcp.$schema !== 'https://agent-plugins.org/schemas/1.0.0/mcp.schema.json' || top.some(key => key !== '$schema' && key !== 'mcpServers')) fail(`${plugin.id}: mcp.json is not the closed schema`)
    for (const [name, url] of Object.entries(plugin.servers)) {
      const server = mcp.mcpServers?.[name]
      if (!server || server.type !== 'streamable-http' || server.url !== url || Object.keys(server).length !== 2) fail(`${plugin.id}: mcp.json server ${name} is not a closed streamable-http entry`)
    }
  }
}

// Auth declarations apply to every listing, including publisher-hosted ones (no early continue here).
for (const plugin of index.plugins ?? []) {
  for (const [name, policy] of Object.entries(plugin.oauth ?? {})) {
    if (!Object.hasOwn(plugin.servers, name)) fail(`${plugin.id}: oauth policy ${name} has no server`)
    // CodeNeter's Desktop Google app, or "user": the user's own Google app only (Gmail).
    const google = policy?.registration === 'codeneter.google.desktop' || policy?.registration === 'user'
    if (google && !(Object.keys(policy).length === 2 && Array.isArray(policy.scopes) && policy.scopes.length === 1 && googleResourceScopes[plugin.servers?.[name]]?.includes(policy.scopes[0]))) {
      fail(`${plugin.id}: Google server ${name} must be a Google MCP endpoint with one of its reviewed scopes`)
    }
    if (!google && !validPublicOAuthPolicy(policy)) fail(`${plugin.id}: oauth policy ${name} is not a reviewed public client or a Google registration`)
    if (JSON.stringify(policy).includes('client_secret')) fail(`${plugin.id}: oauth policy contains a secret`)
  }
  for (const [name, policy] of Object.entries(plugin.registration ?? {})) {
    if (!Object.hasOwn(plugin.servers, name)) fail(`${plugin.id}: registration ${name} has no server`)
    if (!validRegistrationPolicy(policy)) fail(`${plugin.id}: registration ${name} is not a reviewed connector policy`)
    if (plugin.bearer?.[name] || plugin.oauth?.[name]) fail(`${plugin.id}: registration ${name} shares a server with another auth mode`)
    if ((policy.inputs ?? []).some(input => `${input.title}\n${input.help}`.includes('client_secret'))) fail(`${plugin.id}: registration help names a secret field`)
  }
  for (const [name, policy] of Object.entries(plugin.childEnv ?? {})) {
    if (Object.hasOwn(plugin.servers ?? {}, name)) fail(`${plugin.id}: local server ${name} also has a remote URL`)
    if (!validChildEnvPolicy(policy)) fail(`${plugin.id}: local server ${name} is not a reviewed child binding`)
    if (plugin.bearer?.[name] || plugin.oauth?.[name] || plugin.registration?.[name] || plugin.unavailable?.[name]) fail(`${plugin.id}: local server ${name} also declares auth`)
    if (`${policy.input?.title}\n${policy.input?.help}`.includes(policy.package)) fail(`${plugin.id}: local server help names the package`)
  }
  for (const [name, policy] of Object.entries(plugin.unavailable ?? {})) {
    if (!Object.hasOwn(plugin.servers, name)) fail(`${plugin.id}: unavailable ${name} has no server`)
    if (!validUnavailablePolicy(policy)) fail(`${plugin.id}: unavailable ${name} has no setup help`)
    if (plugin.bearer?.[name] || plugin.oauth?.[name] || plugin.registration?.[name]) fail(`${plugin.id}: unavailable ${name} also declares auth`)
  }
}

const github = index.plugins.find(plugin => plugin.id === 'codeneter.github')
const bearer = github?.bearer?.github
if (github?.servers?.github !== 'https://api.githubcopilot.com/mcp/' || bearer?.header !== 'Authorization' || bearer?.value !== 'Bearer ${input:token}' || bearer?.input?.required !== true) fail('GitHub bearer declaration changed')

const googleScopes = { sheets: 'spreadsheets', docs: 'documents', slides: 'presentations', calendar: 'calendar.events', drive: 'drive.file', gmail: 'gmail.modify' }
for (const [server, scope] of Object.entries(googleScopes)) {
  const entry = index.plugins.find(plugin => plugin.id === `codeneter.google-${server}`)
  const policy = entry?.oauth?.[server]
  // Gmail's restricted scope stays out of CodeNeter's Google app: it connects only with the user's own.
  const registration = server === 'gmail' ? 'user' : 'codeneter.google.desktop'
  if (entry?.servers?.[server] !== `https://${server}mcp.googleapis.com/mcp/v1` || policy?.registration !== registration || JSON.stringify(policy.scopes) !== JSON.stringify([`https://www.googleapis.com/auth/${scope}`])) fail(`Google ${server} endpoint, registration or scope changed`)
}

const hubspot = index.plugins.find(plugin => plugin.id === 'codeneter.hubspot')
if (hubspot?.servers?.hubspot !== 'https://mcp.hubspot.com/') fail('HubSpot server URL changed')
if (!validRegistrationPolicy(hubspot?.registration?.hubspot)) fail('HubSpot connector registration changed')
if (hubspot?.registration?.hubspot?.issuer !== 'https://mcp.hubspot.com') fail('HubSpot issuer pin changed')
if (hubspot?.registration?.hubspot?.tokenEndpoint !== 'https://mcp.hubspot.com/oauth/v3/token') fail('HubSpot token endpoint pin changed')
if (hubspot?.registration?.hubspot?.redirect?.port !== 8732) fail('HubSpot redirect changed')
if (hubspot?.bearer || hubspot?.oauth) fail('HubSpot must not use a bearer token or a public client')

const canva = index.plugins.find(plugin => plugin.id === 'codeneter.canva')
if (canva?.servers?.canva !== 'https://mcp.canva.com/mcp') fail('Canva server URL changed')
if (canva?.oauth || canva?.bearer || canva?.registration || canva?.unavailable) fail('Canva must use dynamic public registration, not a stored client or token')

const framelink = index.plugins.find(plugin => plugin.id === 'codeneter.framelink')
const framelinkPolicy = framelink?.childEnv?.framelink
if (!framelink || Object.keys(framelink.servers ?? {}).length !== 0) fail('Framelink must not point at a remote server')
if (framelinkPolicy?.package !== 'figma-developer-mcp' || framelinkPolicy?.version !== '0.13.2') fail('Framelink package pin changed')
if (framelinkPolicy?.integrity !== 'sha512-7Flx0S/3gI7dIm+9G6BCogwne0o9LdYaCxtDLappiZZUZgqoNiXws/T1kn2R2tqr1iRzFPStqlwf+bPrcscQ0Q==') fail('Framelink integrity changed')
if (framelinkPolicy?.filesHash !== 'db50e68719ded1613da4286aaa2529b905242bcb3f49a9cf99e8284fcc708ee0') fail('Framelink files hash changed')
if (JSON.stringify(framelinkPolicy?.args) !== JSON.stringify(['--stdio', '--no-telemetry', '--skip-image-downloads'])) fail('Framelink arguments changed')
if (JSON.stringify(framelinkPolicy?.env) !== JSON.stringify({ FIGMA_API_KEY: 'token' })) fail('Framelink environment binding changed')
if (framelink?.bearer || framelink?.oauth || framelink?.registration || framelink?.unavailable) fail('Framelink must use the local child binding')
if (JSON.stringify(framelinkPolicy?.args).includes('figma-api-key') || JSON.stringify(framelink).includes('mcp.figma.com')) fail('Framelink must not put a token on the command line or call the hosted server')

const slack = index.plugins.find(plugin => plugin.id === 'codeneter.slack')
const slackPolicy = slack?.oauth?.slack
if (!slack || slack.servers?.slack !== 'https://mcp.slack.com/mcp') fail('Slack server URL changed')
if (!slackPolicy || slackPolicy.clientId !== '12735469062133.12741123688082' || slackPolicy.scopeDelimiter !== ',' || slackPolicy.sendResource !== false) fail('Slack public-client policy changed')
if (slackPolicy?.hostedCallback !== 'codeneter-https-v1' || JSON.stringify(slackPolicy?.redirect) !== JSON.stringify({ hostname: '127.0.0.1', port: 8731, pathname: '/oauth/callback' })) fail('Slack redirect changed')
if (JSON.stringify(slackPolicy?.scopes) !== JSON.stringify(slackScopes)) fail('Slack scope list changed')
if (JSON.stringify(slackPolicy).includes('commands') || JSON.stringify(slackPolicy).includes('user_scope')) fail('Slack policy contains a bot scope or user_scope')

if (failures.length) {
  for (const failure of failures) console.error(failure)
  process.exit(1)
}
console.log(`validated ${index.plugins.length} catalog entries`)
