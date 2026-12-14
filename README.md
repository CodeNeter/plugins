# CodeNeter plugins

Plugins let the agent in [CodeNeter Desktop](https://codeneter.com/download) work with the services you use, for example to look up a Linear issue or investigate a Sentry error. This is the list you see on the app's **Plugins** page.

All plugins are in preview. If one doesn't work for you, [open an issue](https://github.com/CodeNeter/plugins/issues).

## Install a plugin

Open **Plugins** in the sidebar, choose a plugin and select **Install**, then **Connect**. Most plugins open your browser to sign in. If one needs something else, such as a token, its page tells you what to enter.

By default, the agent asks before it uses a plugin's tools. The [plugin docs](https://codeneter.com/docs/customize/plugins) cover the rest, including how to add plugins from other GitHub repositories.

Plugins work in the desktop app, not in the CLI or the VS Code extension. The app looks for changes to this list once a day. To look right away, select the reload icon on the **Plugins** page.

## Plugins

### Developer tools

| Plugin | What it does |
|:-------|:-------------|
| [Amplitude](plugins/amplitude/) | Query your Amplitude project. US accounts only. |
| [Appwrite](plugins/appwrite/) | Work with your Appwrite Cloud project and its documentation. |
| [ClickHouse](plugins/clickhouse/) | Query your ClickHouse Cloud services. |
| [Cloudflare](plugins/cloudflare/) | Call the Cloudflare API and search the documentation. |
| [Cloudinary](plugins/cloudinary/) | Manage assets, metadata and video. |
| [CockroachDB](plugins/cockroachdb/) | Manage CockroachDB Cloud. |
| [Context7](plugins/context7/) | Look up current documentation for libraries. |
| [Datadog](plugins/datadog/) | Query your monitoring data. US1 site only. |
| [Exa](plugins/exa/) | Search the web. |
| [Firecrawl](plugins/firecrawl/) | Search and read web pages. |
| [GitHub](plugins/github/) | Work with repositories, issues and pull requests. |
| [GitLab](plugins/gitlab/) | Work with projects, issues and merge requests on GitLab.com. |
| [Grafana](plugins/grafana/) | Query dashboards, metrics and alerts in Grafana Cloud. |
| [Hex](plugins/hex/) | Work with your Hex projects on app.hex.tech. |
| [Hugging Face](plugins/huggingface/) | Search the Hugging Face Hub. |
| [incident.io](plugins/incident/) | Respond to incidents and work with on-call schedules. |
| [LaunchDarkly](plugins/launchdarkly/) | Manage feature flags. Not for EU or Federal accounts. |
| [Neon](plugins/neon/) | Manage projects, run queries and change schemas. |
| [Netlify](plugins/netlify/) | Manage sites and deploys. |
| [PagerDuty](plugins/pagerduty/) | Manage incidents and on-call schedules. US accounts only. |
| [PlanetScale](plugins/planetscale/) | Query your databases and Insights. |
| [PostHog](plugins/posthog/) | Work with analytics, feature flags and errors. |
| [Postman](plugins/postman/) | Work with your collections and APIs. |
| [Prisma](plugins/prisma/) | Manage Prisma Postgres databases, Compute apps and Object Storage. |
| [Render](plugins/render/) | Manage services and deploys, and read logs. |
| [Resend](plugins/resend/) | Send and manage email. |
| [Sanity](plugins/sanity/) | Work with your content projects. |
| [Semgrep](plugins/semgrep/) | Review your Semgrep findings. |
| [Sentry](https://github.com/getsentry/agent-plugin) | Investigate errors, create alerts and add Sentry to an app. |
| [Stripe](plugins/stripe/) | Call the Stripe API and search the documentation. |
| [Supabase](plugins/supabase-preview/) | Work with your Supabase projects. |
| [Tavily](plugins/tavily/) | Search the web. |
| [Upstash](plugins/upstash/) | Manage Redis, QStash and workflows. |
| [Vercel](plugins/vercel/) | Manage projects and deployments, and read deployment logs. |
| [WorkOS](plugins/workos/) | Manage authentication and organizations. |

### Productivity

| Plugin | What it does |
|:-------|:-------------|
| [Airtable](plugins/airtable/) | Query and update your bases. |
| [Asana](plugins/asana/) | Work with your Asana workspace. |
| [Atlassian](plugins/atlassian/) | Search, create and update Jira work and Confluence pages. |
| [Box](plugins/box/) | Search and use your files. |
| [Calendly](plugins/calendly/) | Book and manage meetings. |
| [ClickUp](plugins/clickup/) | Work with tasks, lists and docs. |
| [Google Calendar](plugins/google-calendar/) | Read and change events. |
| [Google Docs](plugins/google-docs/) | Read and edit documents. |
| [Google Drive](plugins/google-drive/) | Read and change the Drive files you use with CodeNeter. |
| [Google Sheets](plugins/google-sheets/) | Read and edit spreadsheets. |
| [Google Slides](plugins/google-slides/) | Read and edit presentations. |
| [Linear](plugins/linear-preview/) | Work with your issues. |
| [monday.com](plugins/monday/) | Read and update boards, items and columns. |
| [Notion](plugins/notion-preview/) | Work with your Notion workspace. |
| [Todoist](plugins/todoist/) | Read, create and update tasks and projects. |
| [Zapier](plugins/zapier/) | Run the Zapier actions on your account. |

### Communication

| Plugin | What it does |
|:-------|:-------------|
| [Gmail](plugins/google-gmail/) | Search and read mail, and work with drafts and labels. You send from Gmail yourself. |
| [Intercom](plugins/intercom/) | Read conversations, contacts and Help Center articles. US workspaces only. |
| [Slack](plugins/slack/) | Search Slack, and read and write messages. |
| [Zoom](plugins/zoom/) | Work with meetings, recordings, chat and docs. |

### Design

| Plugin | What it does |
|:-------|:-------------|
| [Canva](plugins/canva/) | Work with your Canva designs. |
| [Framelink MCP for Figma](plugins/framelink/) | Read your Figma files. A community server that runs on your computer, not made by Figma. |
| [Miro](plugins/miro/) | Work with the boards of the team you choose. |
| [Webflow](plugins/webflow/) | Design and manage your sites. |

### Sales

| Plugin | What it does |
|:-------|:-------------|
| [HubSpot](plugins/hubspot/) | Read and update your CRM records. |
| [PayPal](plugins/paypal/) | Use the merchant tools PayPal offers. |

Sentry made its own plugin. CodeNeter made the others, and the companies behind those services didn't publish or approve them. Names and logos belong to their owners.

## Add a plugin

[CONTRIBUTING.md](CONTRIBUTING.md) explains how a plugin is built and how to add one.

## License

[MIT](LICENSE) for the plugins in this repository. Sentry's plugin has its own license.
