# Getting started with Kachi

[English](GETTING_STARTED.md) · [한국어](GETTING_STARTED.ko.md) · [README](../README.md#quick-start)

## Requirements

- Node.js **22.18 or newer**, with npm. Check with `node --version` and `npm --version`.
- Git, for downloading and updating the source.
- A signed-in Codex CLI is optional and only needed for the Codex provider.
- Internet access for collecting public sources and running AI processing.

The release is verified on Linux with Node.js 22.23.4. On macOS, the same Node/npm commands are intended to work, but have not been release-tested. On Windows, use WSL2 and install Node, Git, and Codex inside the same Linux environment; native Windows has not been verified.

## Install and run

Only for the Codex provider, install and sign in before starting Kachi.

```sh
npm install -g @openai/codex
codex login
```

Then install Kachi:

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm start
```

A fresh install without Codex opens in demo mode. With a signed-in Codex CLI or a saved provider, automatic collection and model calls can begin at startup.

Open **[http://localhost:3000](http://localhost:3000)**. `localhost` means the computer running Kachi. Leave the terminal running and use `Ctrl+C` to stop. To run it again, return to the `Kachi` directory and run `npm start`.

## Connect a model

1. Open the settings gear. For a cloud provider, enter the exact model ID and your own API key. For Qwen, check your regional or workspace base URL. Custom endpoints must support Chat Completions. Enter the base URL including any version prefix, without the final /chat/completions.
2. For Ollama or LM Studio, start the server and install a model first. Select **List models**. Kachi never downloads model weights. Choose a model that follows JSON instructions and understands the briefing language as well as your display language.
3. **Test connection** requests a small JSON object. Codex checks login status only. **Connect and save** reuses a successful test for two minutes when settings match. Saving replaces the previous server-wide configuration and starts live collection. Cached stories remain available. The test cannot guarantee quality on longer inputs. Testing, translations and automatic updates may cost money.
4. **Briefing language** sets the language the model writes in: Korean (default) or English. Reading in another language adds translation requests, so choose English if you read in English. Changing it rewrites current stories, which uses the provider again. Saved stories and the briefings of the previous language are kept.
5. The API key is stored in plaintext in SQLite. Protect the database and backups. When binding a native installation to a private interface, enter the contents of ai-admin.key in the data directory to change settings. This protects AI configuration only. Keep the entire instance on a trusted network.

### Docker Compose

Use the [Docker quick start](../README.md#docker-compose). Set KACHI_PORT to change the published localhost port. The named volume survives docker compose down. The image omits Codex CLI and optional Python community research. For local inference the container uses host.docker.internal. On Linux a loopback-only model server may be unreachable from the container. Use the native Node installation in that case.

## Your first briefing

1. Open **GitHub Trending** and select a project. Read what it does, how to use it, and the cited README evidence.
2. Follow a source link to inspect the original material.
3. Select **☆** on a useful item, then open **Saved** to find its captured explanation and links.
4. Try **Model Updates**, **AI Briefing**, or **News Briefing**. Use the language selector to read in any of the 10 supported languages.

On a fresh install, collection and AI processing can take a few minutes. Sections become ready separately. A project list can appear before its longer explanation or English translation is ready. Progress and source status distinguish preparation from failure. If an error is shown, resolve it first, then use the section's **Refresh** or **Check again** control.

Saved items are snapshots. They keep their saved explanation and source links when a live feed changes. Devices connected to the same Kachi instance share one saved collection.

## Create a topic

1. Open **My Topics** and select **Add topic**.
2. Enter a topic name, such as **Climate & Energy**, and describe your focus, such as policy changes and practical technologies.
3. Add up to 4 comma-separated search keywords and choose **News**, **Research papers**, **GitHub projects**, or a combination. Leaving keywords blank uses the topic name. English terms help with arXiv and GitHub coverage.
4. Select **Add and collect stories**. Read the briefing, check its source links and coverage labels, and save useful stories with **☆**.

You can keep up to 8 topics in **My Topics**. Edit a topic to change its focus or sources. Deleting a topic removes its definition and cached feed; stories already in **Saved** remain available. Topics and saves belong to the local instance and are shared by devices connected to it.

While the server runs, topics check for updates every 15 minutes and select up to 8 relevant stories from the last 7 days. A manual refresh is limited to one attempt per minute. Results depend on available sources, not an exhaustive web search: news evidence is a Google News headline, research evidence is an arXiv abstract, and project evidence is a GitHub repository description. The UI labels these limits and shows source failures. If a refresh fails, the last prepared briefing is kept.

Topic names, focus, keywords, and collected public evidence are supplied to your selected provider for curation. Source material is treated as data, with no tools or user-authored code executed. This feature is configured inside Kachi and does not require an agent skill. Optional last30days research remains a separate feature for GitHub projects.

## Follow repositories

1. Open **Followed Repos** and select **Follow a repo**.
2. Enter an address such as `https://github.com/caddyserver/caddy`, or just `caddyserver/caddy`.
3. Releases are always summarized. Optionally include a daily summary of new commits, or pre-releases such as betas and release candidates.

Each update says what changed, lists the key changes and shows what the release notes ask you to check before upgrading. Breaking changes and security fixes are marked. Summaries use only the release notes or commit messages, so check the linked source before a risky upgrade.

You can follow up to 20 public repositories. Kachi checks GitHub's public Atom feeds every hour. This needs no GitHub token and does not use the API rate limit. The first check summarizes the 3 latest releases, with one model request each. After that, only new or edited releases are summarized, plus at most one commit summary a day, covering up to the 20 newest commits. Email addresses are removed from the text before it is sent to your provider. Unfollowing a repository keeps the updates in **Saved**.

## Choose a port

3000 is the default, not a required port. To use another:

```sh
npm start -- --port 3001
```

Open the address printed by the server, such as **http://localhost:3001**. Ports must be between 1024 and 65535. A command-line `--port` takes priority over `PORT` in your environment or `.env.local`.

For persistent settings, copy `.env.example` to `.env.local`, edit `PORT`, then restart. `npm start` also rebuilds the UI, so changes to `VITE_KACHI_DEFAULT_LANGUAGE` take effect. The browser's language selection takes priority over that build default. See the [configuration table](../README.md#configuration) for all settings.

## Read from another device

On your phone, `localhost` refers to the phone. Run Kachi on a reachable computer and bind it to that computer's trusted private-network interface IP using `--host`:

```sh
npm start -- --host YOUR_PRIVATE_INTERFACE_IP --port 3000
```

Replace `YOUR_PRIVATE_INTERFACE_IP` with an IP assigned to that computer, for example its Tailscale address. Open the server's printed address from the other device. Both devices must be able to reach each other on that network. The server accepts a local interface IP, rather than a wildcard host.

Kachi has one trusted workspace and no multi-user login. Keep access within your trusted private network. See [SECURITY.md](../.github/SECURITY.md).

## Update

Stop Kachi with `Ctrl+C`, then run these commands from its directory:

```sh
git pull --ff-only
npm ci
npm start
```

Your `.env.local` and local data are ignored by Git. If you have edited source files, review and preserve those changes before updating.

## Back up saved items

Stop the server, then copy the **entire data directory** to your backup location. By default this is `Kachi/data/`; use your configured `KACHI_DATA_DIR` if you changed it. Restore that directory while the server is stopped, then start Kachi again. The database and cached local content are not stored on GitHub.

## Troubleshooting

| Symptom | What to do |
| --- | --- |
| `EBADENGINE`, or Node is unsupported | Install Node.js 22.18+ and reopen your terminal. Check `node --version` before repeating `npm ci`. |
| Codex CLI is unavailable | Install Codex and ensure `codex --version` works in the terminal that starts Kachi. For a custom executable, set `KACHI_CODEX_BIN` in `.env.local`. |
| Codex sign-in is unavailable | Run `codex login`, choose ChatGPT sign-in, then run `npm run doctor`. Use the same OS user and environment that will start Kachi. |
| A Codex usage-limit message appears | Wait for your account's limit to reset, then retry the affected section. Reinstalling Kachi does not change account limits. |
| `Port 3000 is already in use` | Start with `npm start -- --port 3001` and open the printed address. |
| The browser cannot connect | Keep the server terminal open and use its printed address. For another device, follow [private-network access](#read-from-another-device). |
| An explanation or translation is still preparing | Allow the initial processing to finish. If the UI reports an error, check source status and Codex sign-in before selecting Refresh or Check again. |
| The production build is missing after calling a script directly | Use `npm start`, which runs the setup check and build automatically. |

For setup diagnostics only, run `npm run doctor`. It makes no model requests and does not print credentials. When [reporting an issue](https://github.com/gyuilLim/Kachi/issues), include your OS, Node version, affected section, and sanitized error text.
