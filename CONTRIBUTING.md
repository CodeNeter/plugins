# Add or change a plugin

A new listing is one index entry, a package folder under `plugins/` if you're writing an adapter, and a row in the README table. Say in the pull request what you checked and what's left. An adapter needs its `LICENSE` and `"license": "MIT"` in `plugin.json`; the validator checks both. Prefer pointing at the publisher's own package over writing an adapter. [AGENTS.md](AGENTS.md) has the full steps.

A listing that needs a client CodeNeter registers, or a connection method Desktop doesn't support yet, can't be finished here. Open the pull request anyway and say what's missing.

## Layout

```
.codeneter-plugin/
└── marketplace.json        # the index Desktop reads
assets/                     # icons for publishers' packages, which live in other repositories
plugins/<name>/
├── plugin.json             # Agent Plugins 1.0.0 manifest, with "license"
├── mcp.json                # remote MCP servers: type and URL only (optional)
├── assets/logo.svg         # the listing icon, as in Cursor's and Codex's plugins (optional)
├── skills/<name>/SKILL.md  # skills (optional)
└── LICENSE                 # MIT, plus a line naming who owns the service
scripts/validate-plugins.mjs
```

Packages follow the [Agent Plugins 1.0.0](https://agent-plugins.org/specification) format. The index is CodeNeter's own format. It lives in `.codeneter-plugin/` for the same reason Claude Code uses `.claude-plugin/` and Cursor uses `.cursor-plugin/`: Codex reads `.agents/plugins/marketplace.json`, so each host keeps its own path.

## The index

`.codeneter-plugin/marketplace.json` has a `name`, an `owner`, `catalogVersion: 1` and a `plugins` array. Each entry looks like this:

```json
{
  "id": "codeneter.github",
  "name": "GitHub",
  "publisher": "CodeNeter",
  "version": "0.1.0",
  "description": "Use GitHub's hosted MCP server with its default tools.",
  "source": "catalog:plugins/github",
  "revision": "<40-character tree hash>",
  "tree": "<40-character tree hash>",
  "skills": ["github"],
  "servers": { "github": "https://api.githubcopilot.com/mcp/" },
  "bearer": { "github": { "header": "Authorization", "value": "Bearer ${input:token}", "input": { "id": "token", "...": "..." } } },
  "channel": "preview"
}
```

Four optional fields feed the Desktop plugin pages and change nothing about what gets installed:

| Field | What it holds |
|:------|:--------------|
| `category` | One of Communication, Design, Developer tools, Productivity, Sales. The list groups by it. |
| `longDescription` | Plain text up to 600 characters for the detail page. `description` stays one short line. |
| `links` | `website`, `docs`, `privacy` and `terms`, each an exact `https` URL. |
| `icon` | `assets/<name>.svg` or `.png` inside the package, at most 64 KB, so installed copies keep it. For a publisher's package, the path is in this repository's `assets/`. Without one, Desktop shows a plain plugin icon. |

`source` is either `catalog:plugins/<dir>` for a package in this repository or `https://github.com/<owner>/<repo>` for a publisher's own package. For a package here, `revision` and `tree` are both the Git tree hash of its folder. For a publisher package, `revision` is the reviewed commit and `tree` is that commit's tree, and the whole repository is the package. A listing never follows a branch.

### How a listing connects

A server declares at most one of these. Desktop builds the connect form from the declaration, so adding a provider that fits one of them changes only this repository.

| Declaration | When to use it | Example |
|:------------|:---------------|:--------|
| none | The server's OAuth metadata has a `registration_endpoint`. Desktop registers a public client at sign-in. | Canva, Notion, Linear |
| `oauth` with `clientId` | The provider needs a preregistered public client (PKCE, no secret). | Slack |
| `oauth` with `registration` | A client the app owns. Desktop decides which URLs and scopes it may be used for. | Google |
| `bearer` | The provider takes a token the user pastes. `value` must be `Bearer ${input:<id>}`. | GitHub |
| `registration` | The user creates their own OAuth client. The issuer and token endpoint are pinned, and the secret is sent only there. | HubSpot |
| `childEnv` | A local server the app already ships. The token goes in one environment variable, never on the command line. | Framelink |
| `unavailable` | Nothing works yet. The entry carries setup help instead. | |

Desktop also requires a browser sign-in server's authorize, registration and token endpoints to be on the issuer's host. When a provider puts them on another host of its own (Vercel uses `api.vercel.com`), add `"signInHosts": { "<server>": ["api.vercel.com"] }`. Desktop then accepts exactly those hosts for that server and nothing else; the validator checks the shape, and the reviewer checks the hosts belong to the provider.

Client secrets, tokens and other credentials never go in this repository.

## How installing works

Installing copies the pinned package, or fetches that one commit from GitHub, and checks it against its tree hash. It runs no plugin code and opens no sign-in. Plugins people already installed stay as they are when the list changes.

## Validate a change

```bash
node scripts/validate-plugins.mjs
```

It checks each package in this repository against its pinned tree, the manifest and `mcp.json` shapes, and each connection declaration. If a pin is wrong, it prints the hash it computed. CI runs the same script on every pull request.

To see your change in CodeNeter Desktop before it's merged, start the app with `CODENETER_PLUGIN_REPO` set to the path of your checkout.

## License

Each adapter folder carries its own copy of the MIT license, because Desktop installs only that folder. Provider names, logos and services belong to their owners and aren't covered by it. A publisher's package keeps the publisher's license.
