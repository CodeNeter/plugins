---
name: framelink
description: Community Framelink server for Figma. It runs on this computer and is not Figma's hosted MCP.
---

This is GLips/Figma-Context-MCP, published as npm `figma-developer-mcp` 0.13.2 under the MIT license. It is not Figma's server at https://mcp.figma.com/mcp. Do not call that host, and do not send a personal access token there.

The user connects this plugin from the plugin page. The token stays in the encrypted desktop store and is passed to the local process as FIGMA_API_KEY. Do not ask the user to paste the token into the chat, and do not put it in a shell command.

The token needs the Figma scope `file_content:read`. This version reads file contents and rendered images. If Figma reports a missing Dev resources scope, the user can add `file_dev_resources:read`. Do not ask for write scopes.

Ask before reading a file. Read only a file the user named.
