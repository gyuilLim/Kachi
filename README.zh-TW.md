![Kachi](docs/assets/kachi-cover.png)

[English](README.md) · [简体中文](README.zh-CN.md) · 繁體中文 · [日本語](README.ja.md) · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi 在本機執行，整理 GitHub 熱門專案、模型發布消息與新聞，並附上來源連結。

## 快速入門

需要 Node.js 22.18+、npm、Git，以及可使用 Codex 的 ChatGPT 帳號。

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

在頁面上方選擇繁體中文。新增感興趣的主題和關鍵字，選擇新聞、論文或 GitHub 作為來源。點選 ☆ 收藏文章。Codex 會依需求翻譯簡報，首次翻譯可能需要幾分鐘。

[Demo](docs/assets/kachi-demo-en.mp4) · [Setup guide (English)](docs/GETTING_STARTED.md)
