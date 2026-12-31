![Kachi](docs/assets/kachi-cover.png)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · Français · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

Kachi résume les projets GitHub populaires, les sorties de modèles et les actualités avec des liens vers les sources. Le lecteur fonctionne sur votre ordinateur.

## Démarrage rapide

Prérequis · Node.js 22.18 ou supérieur, npm, Git et un compte ChatGPT avec accès à Codex.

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

Sélectionnez le français en haut de la page. Ajoutez un sujet et des mots-clés, puis choisissez vos sources parmi les actualités, les publications scientifiques et GitHub. Cliquez sur ☆ pour enregistrer un article. La première traduction par Codex peut prendre quelques minutes.

[Demo](docs/assets/kachi-demo-en.mp4) · [Setup guide (English)](docs/GETTING_STARTED.md)
