<p align="center">
  <img src="docs/assets/kachi-cover.png" alt="Kachi — Understand what’s worth reading. Keep what matters." width="100%" />
</p>

<p align="center"><b>A self-hosted AI briefing reader for GitHub projects, model releases, and news—with source-linked explanations.</b></p>
<p align="center">English · <a href="README.ko.md">한국어</a></p>

GitHub descriptions are often slogans. Model launches mix useful changes with marketing. News spreads across dozens of tabs.

Kachi helps you understand what a project actually does, inspect the evidence behind a summary, and save the discoveries you want to revisit.

## See it in action

[![Kachi English demo: read a GitHub project, explore model and news briefings, and save an item](docs/assets/kachi-demo-en.gif)](docs/assets/kachi-demo-en.mp4)

[Watch or download the silent MP4](docs/assets/kachi-demo-en.mp4).

The demo and screenshots show the running English application with collected source data and a separate demo save collection.

## Quickstart

You need **Node.js 22.18+**, npm, and a recent [Codex CLI](https://developers.openai.com/codex/cli/) signed in with ChatGPT. Model access and usage limits depend on your account.

```bash
codex login

git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm run doctor
npm run build
npm start
```

Open **http://127.0.0.1:8914**. Initial collection, README explanations and English translations can take a few minutes. Progress and original links remain available while they are prepared.

For development, use `npm run dev`. To choose another port, run `npm start -- --port 8915`.

## Read, check, save

- **Understand the project.** README-backed explanations cover features, usage, examples, requirements, and limitations.
- **Check the evidence.** Follow numbered references and original source links. Reported claims stay distinct from independent verification.
- **Keep useful discoveries.** Save an item with a star. Its captured explanation and source links remain available when the live feed changes.
- **Choose your language.** Switch the interface and briefings between English and Korean. Saved content and navigation stay intact.

![Kachi English GitHub Trending workspace with a project list and detailed explanation](docs/assets/kachi-github-en.png)

## Four briefing sections

| Section | What you get |
| --- | --- |
| GitHub Trending | Concrete project explanations grounded in their READMEs |
| Model Updates | Model announcements and useful conditions, with dated sources |
| AI Briefing | Experiments, research, incidents, and developments worth discussing |
| News Briefing | Korea and world news, with related reports grouped and linked |

<details>
<summary>Model Updates, AI Briefing, and News Briefing screenshots</summary>

![Kachi Model Updates in English](docs/assets/kachi-models-en.png)
![Kachi AI Briefing in English](docs/assets/kachi-ai-en.png)
![Kachi News Briefing in English](docs/assets/kachi-news-en.png)

</details>

## Save now, read later

Saved items keep the explanation, checked highlights, references, and save time. View the same snapshot in either language and filter saved items by section. Cached images can expire; saved text and source links remain.

![Kachi Saved items in English](docs/assets/kachi-saved-en.png)

## Read on your phone

Use the list and detail pane side by side on desktop, or switch between them on mobile. Going back from an article returns to its list with the selection and position preserved.

<p><img src="docs/assets/kachi-mobile-en.png" alt="Kachi English mobile project list" width="300" /> <img src="docs/assets/kachi-mobile-detail-en.png" alt="Kachi English mobile project detail" width="300" /></p>

## Requirements and AI processing

Kachi uses Node.js 22.18+ and a Codex CLI authenticated through an existing ChatGPT login. Model access and usage limits depend on your account. This is not an offline model.

Public sources are collected and cached locally. The current curation pipeline produces Korean source briefings; English is a cached translation of those briefings. URLs, citation IDs, and source dates are retained. New or changed text is translated as needed, and preparation or failure is shown explicitly.

The reading workspace stores data in local SQLite. AI-generated descriptions are interpretations of collected material, not independent fact verification. Missing hardware, pricing, and licensing conditions are left unconfirmed rather than guessed. The current self-hosted workspace shares one save collection across devices connected to that instance.

## Configuration

No environment file is required. To customize defaults, copy `.env.example` to `.env.local` and rebuild after changing a `VITE_` setting.

| Setting | Purpose | Default |
| --- | --- | --- |
| `PORT` | HTTP listen port | `8914` |
| `KACHI_HOST` | Local interface IP | `127.0.0.1` |
| `KACHI_DATA_DIR` | Local database, image cache and research output | `./data` |
| `KACHI_CODEX_BIN` | Codex CLI executable | `codex` |
| `VITE_KACHI_DEFAULT_LANGUAGE` | Build default: `en` or `ko` | `en` |
| `KACHI_RESEARCH_PYTHON` | Optional research Python executable | Auto-detected |

The language selector overrides the build default for each browser. Both languages use the same saved collection. Back up the data directory to retain your saved items; it is not part of the repository.

Kachi is a single trusted workspace, not a public multi-user service. For access from your other devices, use a trusted private network and explicitly bind to that interface's IP with `--host`. See [SECURITY.md](SECURITY.md).

### Optional community research

GitHub project details can also research recent public discussions through the pinned [last30days engine](https://github.com/mvanhorn/last30days-skill). This is separate from the four briefing feeds and requires Python 3.12+:

```bash
npm run research:install
```

Research starts only when requested. The installer retains the upstream license; engine files and results stay in ignored local directories. Browser-cookie access is disabled. Coverage is shown with each report.

## Development checks

```bash
npm run typecheck
npm test
npm run build
npm audit
```

The tests use isolated temporary databases and fake model responses; they do not require Codex authentication or paid model calls. The release was verified on Linux with Node.js 22.23.4. Mobile navigation was checked in browser emulation; a physical iPhone gesture is not an automated test.


## Scope and contributions

The public edition focuses on these four briefing sections and saved items. Reports about broken feeds, unclear explanations, installation problems, and mobile reading are useful. Include the affected section, source URL, and steps to reproduce. Do not include account credentials or private local data.

## License and attribution

A license for the project code has not been selected yet. Dependency licenses and screenshot attribution are recorded in [third-party notices](docs/THIRD_PARTY_NOTICES.md).

If Kachi helps you find something useful, consider starring the project.
