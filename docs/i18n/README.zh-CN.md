![Kachi](../assets/kachi-cover.png)

<p align="center">
  <a href="https://github.com/gyuilLim/Kachi/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="../../LICENSE"><img alt="License" src="https://img.shields.io/github/license/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/gyuilLim/Kachi/ci.yml?branch=main&amp;label=CI&amp;style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="../../compose.yaml"><img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square" /></a>
  <a href="../../README.md"><img alt="10 languages" src="https://img.shields.io/badge/languages-10-A42248?style=flat-square" /></a>
</p>

[English](../../README.md) · 简体中文 · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi 在本地运行，为你汇总 GitHub 热门项目、模型发布和新闻，并附上来源链接。

## 快速开始

无需密钥即可试用。点击设置中的齿轮图标，连接自己的模型并启用实时简报。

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

在顶部选择简体中文。添加感兴趣的主题和关键词，选择新闻、论文或 GitHub 作为来源。点击 ☆ 收藏文章。

[Demo](../assets/kachi-demo-en.mp4) · [Setup guide (English)](../GETTING_STARTED.md)
