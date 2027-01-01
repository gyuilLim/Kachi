# Changelog

## Unreleased

- Follow up to 20 public GitHub repositories in **Followed Repos** and read what changed in each new release, with breaking changes and security fixes marked. New commits and pre-releases are optional per repository.
- Choose the language the model writes briefings in, Korean or English, in AI settings. English readers no longer need a translation step. Korean remains the default.
- Claude replies are no longer cut off at 8192 tokens, which made larger news briefings fail.

## v0.1.0 — First Flight 🐦 · 2027-01-01

Kachi’s first public release explains GitHub Trending projects using their READMEs. See how a project works, check its sources and save it alongside news and model releases.

### Highlights

- Read GitHub Trending, Model Updates, AI Briefing and News Briefing in one workspace.
- Add topics with keywords and a focus of your own. Choose news, research papers or GitHub as sources.
- Read briefings in 10 languages, follow citations and revisit saved stories on desktop or mobile.
- Run with a signed-in Codex CLI on Node.js or connect OpenAI, Claude, Gemini, DeepSeek, Qwen, OpenRouter, Ollama, LM Studio or a compatible endpoint.
- Try sample briefings without an API key. Demo bookmarks stay in the browser.

### Get started

```sh
git clone --branch v0.1.0 https://github.com/gyuilLim/Kachi.git
cd Kachi
docker compose up -d --build
```

Open [localhost:3000](http://localhost:3000). Compose builds from source. For native installation and provider setup, see the [getting started guide](https://github.com/gyuilLim/Kachi/blob/v0.1.0/docs/GETTING_STARTED.md).

### Before connecting a provider

Use Kachi in a trusted workspace. Provider keys are stored in plaintext in the server database. Live collection uses the network and model requests may incur charges. See the [security policy](https://github.com/gyuilLim/Kachi/blob/v0.1.0/SECURITY.md).
