![Kachi](docs/assets/kachi-cover.png)

[English](README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [Français](README.fr.md) · [한국어](README.ko.md) · [Español](README.es.md) · [Deutsch](README.de.md) · Português · [Türkçe](README.tr.md)

O Kachi roda no seu computador e resume projetos populares do GitHub, lançamentos de modelos e notícias com links para as fontes.

## Início rápido

Você precisa do Node.js 22.18 ou superior, npm, Git e uma conta do ChatGPT com acesso ao Codex.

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

Selecione Português no topo da página. Adicione um tema e palavras-chave e escolha entre notícias, artigos científicos e GitHub. Clique em ☆ para salvar um artigo. A primeira tradução pelo Codex pode levar alguns minutos.

[Demo](docs/assets/kachi-demo-en.mp4) · [Setup guide (English)](docs/GETTING_STARTED.md)
