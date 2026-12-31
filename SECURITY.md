# Local workspace

Kachi is designed for one trusted workspace. By default it binds to `127.0.0.1`; it has no multi-user authentication, and devices connected to the same instance share saved items. Do not expose this instance directly to the public internet. For personal remote access, use a trusted private network and bind to its local interface IP explicitly.

Data, environment files, Codex credentials, caches and optional research outputs are excluded from Git. When configured for Codex, Kachi uses an existing login but does not serve or copy its credentials. Codex calls use a temporary read-only session with shell tools, browsing, personal memory, hooks and sub-agents disabled.

The selected API key is stored in plaintext in the workspace SQLite database. Protect the data directory, volume and backups. The settings endpoint only returns a key-presence flag. Use trusted endpoints and keep keys out of base URLs. Remote model requests send source excerpts and topic context to the chosen provider. Local inference still requires internet access for live collection.

The native server requires the server-generated data/ai-admin.key for AI settings changes on non-loopback interfaces. This is separate from the model API key. It does not authenticate other endpoints or prevent readers from triggering AI usage. Use an encrypted, trusted private network. Docker Compose publishes only to host loopback. Other containers on its network can access settings, so keep that network isolated and never publish the container port on all host interfaces.

Collection reads configured public sources. Source text is untrusted input, not instructions. Image requests validate public addresses and allowed source hosts; citations and translations are checked before display. Summaries are interpretations and do not independently verify reports.

Custom topics use fixed Google News, arXiv, and GitHub search endpoints. User-supplied names, focus and keywords are data, not URLs or executable instructions. Those preferences and selected public evidence are supplied to the selected provider for curation. Topic settings share the same trusted local workspace as saved items. Deleting a topic does not delete saved story snapshots.

When reporting an issue, remove credentials, database files and personal source data. Use GitHub's private vulnerability-reporting option when available; do not place secrets in public issues.
