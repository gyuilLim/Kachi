<p align="center">
  <img src="docs/assets/kachi-cover.png" alt="Kachi — Understand what’s worth reading. Keep what matters." width="100%" />
</p>

<p align="center">
  <a href="https://github.com/gyuilLim/Kachi/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="LICENSE"><img alt="License" src="https://img.shields.io/github/license/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/gyuilLim/Kachi/ci.yml?branch=main&amp;label=CI&amp;style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="compose.yaml"><img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square" /></a>
  <a href="README.md"><img alt="10 languages" src="https://img.shields.io/badge/languages-10-A42248?style=flat-square" /></a>
</p>

<p align="center"><b>GitHub Trending, actually explained.</b><br />Follow your interests. Bring your own AI.</p>
<p align="center">English · <a href="docs/i18n/README.zh-CN.md">简体中文</a> · <a href="docs/i18n/README.zh-TW.md">繁體中文</a> · <a href="docs/i18n/README.ja.md">日本語</a> · <a href="docs/i18n/README.fr.md">Français</a> · <a href="docs/i18n/README.ko.md">한국어</a> · <a href="docs/i18n/README.es.md">Español</a> · <a href="docs/i18n/README.de.md">Deutsch</a> · <a href="docs/i18n/README.pt.md">Português</a> · <a href="docs/i18n/README.tr.md">Türkçe</a></p>
<p align="center"><a href="#quick-start">Quick start</a> · <a href="#see-it-in-action">Demo</a> · <a href=".github/CONTRIBUTING.md">Contribute</a> · <a href="docs/GETTING_STARTED.md">User guide</a> · <a href="docs/GETTING_STARTED.md#troubleshooting">Troubleshooting</a></p>

Kachi reads a project's README and explains what it does, when to use it and what you need to run it. Check the source behind each claim and star the projects you want to revisit.

Run Kachi on your own computer to follow model releases, news and topics you choose. Try the sample briefings without an API key, then connect a local model or a cloud provider for live updates.

## See it in action

[![Kachi English demo: read a GitHub project, explore model and news briefings, and save an item](docs/assets/kachi-demo-en.gif)](docs/assets/kachi-demo-en.mp4)

[Watch or download the silent MP4](docs/assets/kachi-demo-en.mp4).

The demo and screenshots show the running English application with collected source data and a separate demo save collection.

## Quick start

**Try it without a key.** Start with sample briefings in 10 languages. Demo stars stay in this browser. Connect your own model in **AI settings** for live feeds.

### Docker Compose

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
docker compose up -d --build
```

Open [localhost:3000](http://localhost:3000). The image contains the reader and its server. No model weights or Codex credentials are bundled.

### Node.js 22.18+ and npm

Use this option to reuse a signed-in Codex CLI. A new workspace without Codex starts in demo mode. Choose a provider from the settings gear when ready.

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm start
```

`npm start` checks Node and Codex sign-in, builds the reader, and starts the local server. No environment file is required.

### Open and read

Open **[http://localhost:3000](http://localhost:3000)**. Keep the terminal running; press `Ctrl+C` to stop.

Choose a GitHub project, read its explanation and source links, then select **☆** to keep it in **Saved**. Use the language selector to choose from 10 languages. Initial collection and AI processing can take a few minutes; progress and original links stay available while explanations are prepared.

Port 3000 is a configurable default. If it is busy, use `npm start -- --port 3001` and open the address printed in the terminal.

[First-run help, updates, backups, and access from another device →](docs/GETTING_STARTED.md)

## Make it your briefing

**Add your own interests, without editing code or installing a skill.** Open **My Topics**, give a topic a name, add search keywords, and describe what you want to hear about. Choose news, research papers, GitHub projects, or a combination.

For example, follow **Robotics** for product launches and practical research, or **Climate & Energy** for policy and technology developments. Each topic gets a source-linked briefing in the same reading workspace, with translation across 10 languages, highlights, and saved stories.

![Kachi My Topics setup in English](docs/assets/kachi-topics-en.png)

Topics live in your local database and update while your server is running. Add up to 8 topics, with up to 4 keywords each. The initial adapters use Google News headlines, arXiv abstracts, and GitHub repository descriptions; evidence coverage is labeled rather than presented as a full article, full paper, or README review. [Create your first topic →](docs/GETTING_STARTED.md#create-a-topic)

## Read, check, save

- **Understand the project.** README-backed explanations cover features, usage, examples, requirements, and limitations.
- **Check the evidence.** Follow numbered references and original source links. Reported claims stay distinct from independent verification.
- **Keep useful discoveries.** Save an item with a star. Its captured explanation and source links remain available when the live feed changes.
- **Choose your language.** Choose from 10 languages for the interface and briefings. Saved content and navigation stay intact.

![Kachi English GitHub Trending workspace with a project list and detailed explanation](docs/assets/kachi-github-en.png)

## Briefing feeds

| Section | What you get |
| --- | --- |
| GitHub Trending | Concrete project explanations grounded in their READMEs |
| Model Updates | Model announcements and useful conditions, with dated sources |
| AI Briefing | Experiments, research, incidents, and developments worth discussing |
| News Briefing | Korea and world news, with related reports grouped and linked |
| My Topics | Your own interests, keywords, focus, and selected source types |
| Followed Repos | What changed in new releases and commits of repositories you choose |

<details>
<summary>Model Updates, AI Briefing, and News Briefing screenshots</summary>

![Kachi Model Updates in English](docs/assets/kachi-models-en.png)
![Kachi AI Briefing in English](docs/assets/kachi-ai-en.png)
![Kachi News Briefing in English](docs/assets/kachi-news-en.png)

</details>

## Save now, read later

Saved items keep the explanation, checked highlights, references, and save time. View the same snapshot in any supported language and filter saved items by section. Cached images can expire; saved text and source links remain.

![Kachi Saved items in English](docs/assets/kachi-saved-en.png)

## Read on your phone

Use the list and detail pane side by side on desktop, or switch between them on mobile. Going back from an article returns to its list with the selection and position preserved.

<p><img src="docs/assets/kachi-mobile-en.png" alt="Kachi English mobile project list" width="300" /> <img src="docs/assets/kachi-mobile-detail-en.png" alt="Kachi English mobile project detail" width="300" /></p>

## Requirements and AI processing

**Bring your own model.** Choose OpenAI, Claude, Gemini, DeepSeek, Qwen, OpenRouter, Ollama, LM Studio, an OpenAI-compatible endpoint or a local Codex CLI. Enter a model ID or list models already installed on your local server. [Provider setup](docs/GETTING_STARTED.md#connect-a-model)

![Kachi AI settings with Ollama selected](docs/assets/kachi-ai-settings-en.png)

Testing and automatic updates can incur charges. Your provider receives topic preferences and source excerpts. Keys are stored in plaintext in server-side SQLite. Protect the data directory and backups. Live collection needs internet access even with local inference.

Public sources are collected and cached locally. The selected model writes source briefings in Korean by default, or in English if you change **Briefing language** in **AI settings**. Other display languages are translated on demand and cached separately. URLs, citation IDs, and source dates are retained. New or changed text is translated as needed, and preparation or failure is shown explicitly.

The reading workspace stores data in local SQLite. AI-generated descriptions are interpretations of collected material, not independent fact verification. Missing hardware, pricing, and licensing conditions are left unconfirmed rather than guessed. The current self-hosted workspace shares one save collection across devices connected to that instance.

## Configuration

No environment file is required. To customize defaults, copy `.env.example` to `.env.local` and rebuild after changing a `VITE_` setting.

| Setting | Purpose | Default |
| --- | --- | --- |
| `PORT` | HTTP listen port | `3000` |
| `KACHI_HOST` | Local interface IP | `127.0.0.1` |
| `KACHI_DATA_DIR` | Local database, image cache and research output | `./data` |
| `KACHI_CODEX_BIN` | Codex CLI executable | `codex` |
| `VITE_KACHI_DEFAULT_LANGUAGE` | Build default: `en` or `ko` | `en` |
| `KACHI_RESEARCH_PYTHON` | Optional research Python executable | Auto-detected |

The language selector overrides the build default for each browser. All 10 languages use the same saved collection. Back up the data directory to retain your saved items; it is not part of the repository.

Kachi is a single trusted workspace, not a public multi-user service. For access from your other devices, use a trusted private network and explicitly bind to that interface's IP with `--host`. See [SECURITY.md](.github/SECURITY.md).

### Optional community research

GitHub project details can also research recent public discussions through the pinned [last30days engine](https://github.com/mvanhorn/last30days-skill). This is separate from the four briefing feeds and requires Python 3.12+:

```bash
npm run research:install
```

Research starts only when requested. The installer retains the upstream license; engine files and results stay in ignored local directories. Browser-cookie access is disabled. Coverage is shown with each report.

## Development checks

For live code changes, run `npm run dev`. It starts the development server without a production build. Use `npm run build` when you only need to build the UI, or `npm run doctor` to check setup without starting the app.

```bash
npm run typecheck
npm test
npm run build
npm audit
```

The tests use isolated temporary databases and fake model responses; they do not require Codex authentication or paid model calls. The release was verified on Linux with Node.js 22.23.4. Mobile navigation was checked in browser emulation; a physical iPhone gesture is not an automated test.


## Scope and contributions

[Contributing guide](.github/CONTRIBUTING.md) · [Report a bug or request a feature](https://github.com/gyuilLim/Kachi/issues/new/choose) · [Changelog](docs/CHANGELOG.md)

The public edition includes four built-in briefing feeds, custom topics, and saved items. Reports about broken feeds, unclear explanations, installation problems, and mobile reading are useful. Include the affected section, source URL, and steps to reproduce. Do not include account credentials or private local data.

## License and attribution

Kachi code is available under the [MIT License](LICENSE). Dependency licenses and screenshot attribution are recorded in [third-party notices](docs/THIRD_PARTY_NOTICES.md).

If Kachi helps you find something useful, consider starring the project.
