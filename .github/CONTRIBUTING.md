# Contributing to Kachi

A useful first contribution can be a clearer translation, a reproducible feed problem or a small fix for mobile reading. [Search existing issues](https://github.com/gyuilLim/Kachi/issues) before [opening a report or proposal](https://github.com/gyuilLim/Kachi/issues/new/choose). For sensitive reports, follow [SECURITY.md](SECURITY.md).

## Run a development copy

Fork the repository, clone your fork and use Node.js 22.18 or newer with npm. Run these commands from the repository root.

```sh
git switch -c fix/short-description
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). To isolate local development, copy the settings you need from `.env.example` into `.env.local` and point `KACHI_DATA_DIR` at a new directory inside `.runtime/`. To try demo mode even with Codex installed, set `KACHI_CODEX_BIN=kachi-demo-no-codex` in that environment and use a fresh data directory. A configured provider can start processing feeds automatically and incur charges.

## Make a focused change

- Use a small public fixture to reproduce a parsing or translation failure. Keep original source links, identifiers and uncertainty intact.
- For interface text, check the language registry and all message catalogs in `lib/i18n/`. Keep numbered placeholders intact. Check narrow screens, keyboard navigation and longer translations.
- For AI adapters, test success, cancellation, malformed responses and provider failures using mocks. Tests must run without personal credentials.
- Keep keys, database files, local network addresses and unsanitized logs out of commits. Review screenshots for private information.

## Verify and submit

```sh
npm run typecheck
npm test
npm run build
npm audit
```

Open a pull request against `main`. Describe how to reproduce the change, link the issue and list what you tested. For visual changes, include before and after screenshots when useful. See the [setup guide](../docs/GETTING_STARTED.md) for provider and Docker details.

Kachi code uses the [MIT License](../LICENSE). Keep existing third-party notices and update [attribution](../docs/THIRD_PARTY_NOTICES.md) when dependencies or bundled material change.
