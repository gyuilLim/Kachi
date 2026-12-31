![Kachi](docs/assets/kachi-cover.png)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · 日本語 · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi は GitHub の人気プロジェクト、新モデルの発表、ニュースを出典付きでまとめるローカルアプリです。

## クイックスタート

キーなしでデモを試せます。歯車アイコンからモデルを接続すると最新の情報を取得できます。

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

画面上部で日本語を選びます。興味のあるトピックとキーワードを追加し、ニュース、論文、GitHub から情報源を選べます。☆ で記事を保存できます。

[Demo](docs/assets/kachi-demo-en.mp4) · [Setup guide (English)](docs/GETTING_STARTED.md)
