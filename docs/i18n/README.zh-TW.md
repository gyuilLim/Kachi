![Kachi](../assets/kachi-cover.png)

<p align="center">
  <a href="https://github.com/gyuilLim/Kachi/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="../../LICENSE"><img alt="License" src="https://img.shields.io/github/license/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/gyuilLim/Kachi/ci.yml?branch=main&amp;label=CI&amp;style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="../../compose.yaml"><img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square" /></a>
  <a href="../../README.md"><img alt="10 languages" src="https://img.shields.io/badge/languages-10-A42248?style=flat-square" /></a>
</p>

[English](../../README.md) · [简体中文](README.zh-CN.md) · 繁體中文 · [日本語](README.ja.md) · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi 在本機執行，整理 GitHub 熱門專案、模型發布消息與新聞，並附上來源連結。

## 快速入門

不需金鑰即可試用。點選齒輪圖示，連接自己的模型並啟用即時簡報。

### Docker Compose

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
docker compose up -d --build
```

### Node.js 22.18+ · npm

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm start
```

[http://localhost:3000](http://localhost:3000)

在頁面上方選擇繁體中文。新增感興趣的主題和關鍵字，選擇新聞、論文或 GitHub 作為來源。點選 ☆ 收藏文章。

[Demo](../assets/kachi-demo-en.mp4) · [Setup guide (English)](../GETTING_STARTED.md)
