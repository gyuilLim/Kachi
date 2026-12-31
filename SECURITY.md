# Local workspace

Kachi is designed for one trusted workspace. By default it binds to `127.0.0.1`; it has no multi-user authentication, and devices connected to the same instance share saved items. Do not expose this instance directly to the public internet. For personal remote access, use a trusted private network and bind to its local interface IP explicitly.

Data, environment files, Codex credentials, caches and optional research outputs are excluded from Git. Kachi uses an existing Codex login but does not serve or copy its credentials. Model calls use a temporary read-only session with shell tools, browsing, personal memory, hooks and sub-agents disabled.

Collection reads configured public sources. Source text is untrusted input, not instructions. Image requests validate public addresses and allowed source hosts; citations and translations are checked before display. Summaries are interpretations and do not independently verify reports.

When reporting an issue, remove credentials, database files and personal source data. Use GitHub's private vulnerability-reporting option when available; do not place secrets in public issues.
