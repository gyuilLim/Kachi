![Kachi](docs/assets/kachi-cover.png)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · 日本語 · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi は GitHub の人気プロジェクト、新モデルの発表、ニュースを出典付きでまとめるローカルアプリです。

## クイックスタート

Node.js 22.18 以上、npm、Git、Codex が使える ChatGPT アカウントが必要です。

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

画面上部で日本語を選びます。興味のあるトピックとキーワードを追加し、ニュース、論文、GitHub から情報源を選べます。☆ で記事を保存できます。Codex による初回の翻訳には数分かかることがあります。

[Demo](docs/assets/kachi-demo-en.mp4) · [Setup guide (English)](docs/GETTING_STARTED.md)
