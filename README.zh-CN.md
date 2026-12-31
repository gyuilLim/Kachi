![Kachi](docs/assets/kachi-cover.png)

[English](README.md) · 简体中文 · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi 在本地运行，为你汇总 GitHub 热门项目、模型发布和新闻，并附上来源链接。

## 快速开始

需要 Node.js 22.18+、npm、Git 和可使用 Codex 的 ChatGPT 账号。

```sh
npm install -g @openai/codex
codex login
```

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm start
```

[http://localhost:3000](http://localhost:3000)

在顶部选择简体中文。添加感兴趣的主题和关键词，选择新闻、论文或 GitHub 作为来源。点击 ☆ 收藏文章。Codex 按需翻译简报，首次翻译可能需要几分钟。

[Demo](docs/assets/kachi-demo-en.mp4) · [Setup guide (English)](docs/GETTING_STARTED.md)
