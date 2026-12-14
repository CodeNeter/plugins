# Adding a plugin to this catalog

These steps are for agents and contributors adding or updating a listing. Read [README.md](README.md) for the index format first. Everything here happens in this repository: CodeNeter Desktop reads the index at runtime, so a routine listing never needs an app change or an app test.

## Steps

1. **Pick a candidate.** Start from the Codex, Cursor and Claude Code marketplaces or the MCP Registry. Treat those as leads only. Go to the provider's own repository, license and docs.
2. **Choose the source, in this order:**
   1. The publisher's own package at a reviewed commit. Set `source` to `https://github.com/<owner>/<repo>`, `revision` to the commit and `tree` to that commit's tree (`git rev-parse <commit>^{tree}`). Desktop installs the whole repository, so `plugin.json` must be at its root and every file must be a regular, non-executable file outside dot-folders. Desktop refuses anything else.
   2. Otherwise, a thin adapter in `plugins/<name>/` for the provider's hosted MCP server: `plugin.json`, one skill and an `mcp.json` containing only `type: "streamable-http"` and the URL. Set `source` to `catalog:plugins/<name>`.
   3. A local server only if Desktop already ships a runtime for it. Otherwise stop and report it as blocked.
3. **Work out how it connects.** Read the server's public metadata without signing in: `/.well-known/oauth-protected-resource` on the MCP URL, then `/.well-known/oauth-authorization-server` on the issuer it names.

   | What you find | What to write |
   |:--------------|:--------------|
   | A `registration_endpoint` | No auth declaration. Desktop registers a public client at sign-in. If the authorize, registration or token endpoint is on another host than the issuer, add `signInHosts` with exactly those hosts, and only when they belong to the same provider. |
   | The provider documents a personal access token or API key | A `bearer` entry with `"value": "Bearer ${input:token}"` and a sensitive, required `input`. |
   | Users create their own OAuth client (client ID and secret) | A `registration` entry. Pin `issuer` and `tokenEndpoint` to the metadata you read. |
   | It needs a client registered by CodeNeter | Stop. A maintainer has to register the app first. |
   | None of these | An `unavailable` entry with setup help, or leave it out. |

4. **Write the change:**
   - one entry in `.codeneter-plugin/marketplace.json` with `"channel": "preview"`, a one-line `description`, and a `category`, `longDescription` and `links.website` when you can state them from the provider's own docs;
   - the package folder, if you wrote an adapter, with `"license": "MIT"` in `plugin.json` and a `LICENSE` copied from another adapter with that adapter's trademark line replaced, not kept, by one naming the new provider and server URL (the validator rejects a second trademark line or another plugin's service);
   - for each `input`, a short `title` and a one-line `help` saying where to find the value ("From your HubSpot MCP auth app."). Desktop adds the line about storage and destination itself;
   - an `icon`: a 64×64 rounded tile at `plugins/<name>/assets/logo.svg` (or this repository's `assets/` for a publisher's package), built from Simple Icons or the provider's own brand page (a full-color logo goes on a white tile, like Hugging Face), with the source named in the adapter's LICENSE (for a publisher's package, in the pull request). Read the provider's brand rules first, and leave the icon out when they ask for permission or don't allow the change to their logo. Don't use a provider's logo for a community server;
   - a row in the README table.

   Keep test notes in the pull request, not in a listing's descriptions or a `SKILL.md`.
5. **Run `node scripts/validate-plugins.mjs`.** For a package in `plugins/`, the validator prints the tree hash it computed when the pin is wrong. Copy it into both `revision` and `tree`.

## Never

- Put a client secret, token, API key or account data anywhere in this repository.
- Sign in to a provider, register an OAuth app, or call a tool on a live account.
- Mark a listing as verified, or change `channel` from `preview`.
- Copy another marketplace's package, connector ID or client credentials. Follow it to the original publisher instead.
- Pin a branch or tag. Pins are commits and tree hashes.
- Edit `scripts/` or `.github/` to make a listing pass. If a check blocks a listing that looks correct, say so in the pull request.

## Hand back

A pull request with the change above. In its description, list the metadata URLs you read and when, the connection method you chose and why, and what a maintainer still has to do: a live sign-in, an app registration, or a review of the scopes the provider asks for.
