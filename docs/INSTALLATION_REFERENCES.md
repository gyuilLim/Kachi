# Installation references

Reviewed on 2026-12-31 to simplify Kachi's public onboarding. These are examples of installation design, not evidence that a README format causes stars.

## Projects reviewed

The [GitHub Trending daily page](https://github.com/trending) listed Impeccable, Firecrawl, and Superpowers during this review. The other projects were selected as popular comparisons for local AI tools and self-hosted web readers. Approximate star counts are a snapshot, not a live ranking.

| Project | Stars at review | Installation pattern | Useful lesson for Kachi |
| --- | --- | --- | --- |
| [Impeccable](https://github.com/pbakaus/impeccable#readme) | 134k | A short `npx` install, followed immediately by the first action in the agent | Show the reader's first useful action after installation. |
| [Firecrawl](https://github.com/firecrawl/firecrawl#readme) | 226k | Separates a local binary, a cloud service, and a full self-hosted server; local API uses port 3002 | Label deployment paths clearly and keep advanced setup outside the shortest path. |
| [Superpowers](https://github.com/obra/superpowers#installation) | 346k | Platform-specific installation and a linked workflow/troubleshooting section | Explain the required tool and authentication before app commands. |
| [CloudCLI](https://github.com/siteboon/claudecodeui#quick-start) | 15.2k | `npx` or global npm install, then a browser at `localhost:3001`; uses users' existing agent accounts | Closest architectural comparison: existing local agent authentication plus a browser UI. |
| [Open WebUI](https://docs.openwebui.com/getting-started/quick-start/) | 163k | Recommended Docker setup, alternative Python install, explicit browser URL and persistence instructions | Print the URL, explain ports and persistent data, and keep a separate full guide. |
| [OpenCode](https://opencode.ai/docs/cli/web/) | 238k | Local CLI/service, printed connection address, configurable port and separate remote access | Local web apps use different default ports; a readable startup path matters more than matching a number. |

## Applied to Kachi

- Keep one recommended, working route in the README: authenticate Codex once, clone, `npm ci`, `npm start`, then read and save a project.
- Make `npm start` run the setup check and production build, so a new user does not need to remember separate diagnostic/build commands.
- Use `http://localhost:3000` as the public default and document `--port` and `PORT`. This is a product default, not a universal web-app standard.
- Put platform notes, first-run behavior, troubleshooting, private-network access, updates, and backups in the linked [user guide](GETTING_STARTED.md), with a [Korean version](GETTING_STARTED.ko.md).
- Reuse the user's existing Codex login on the host. A container path would need a separately tested authentication and sandbox setup; it is not presented as an available install method.
- Treat a packaged CLI as a possible future distribution path. Kachi is currently installed from this repository; no npm package or prebuilt container is published or implied by these instructions.

The references inform the structure. Kachi's commands and requirements are checked against its own implementation.
