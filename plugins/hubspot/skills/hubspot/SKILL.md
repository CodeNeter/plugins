---
name: hubspot
description: Use HubSpot's hosted MCP after the user connects an MCP connector.
---

CodeNeter maintains this plugin. HubSpot did not publish it.

The server is https://mcp.hubspot.com/. The user creates an MCP connector in HubSpot, sets its redirect URL to http://127.0.0.1:8732/oauth/callback, and enters that connector's client ID and client secret in Plugins. The secret stays in the encrypted credential store on this computer. A personal access token will not connect.

HubSpot's consent screen shows the permissions. Confirm with the user before creating or changing CRM records. Stop if they decline.
