# 까치 · Kachi

[English](../../README.md) · [简体中文](README.zh-CN.md) · [繁體中文](README.zh-TW.md) · [日本語](README.ja.md) · [Français](README.fr.md) · 한국어 · [Español](README.es.md) · [Deutsch](README.de.md) · [Português](README.pt.md) · [Türkçe](README.tr.md)

[빠른 시작](#빠른-시작) · [사용 안내서](../GETTING_STARTED.ko.md) · [문제 해결](../GETTING_STARTED.ko.md#문제-해결)

![까치 표지](../assets/kachi-cover.png)

<p align="center">
  <a href="https://github.com/gyuilLim/Kachi/releases/latest"><img alt="Latest release" src="https://img.shields.io/github/v/release/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="../../LICENSE"><img alt="License" src="https://img.shields.io/github/license/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/actions/workflows/ci.yml"><img alt="CI" src="https://img.shields.io/github/actions/workflow/status/gyuilLim/Kachi/ci.yml?branch=main&amp;label=CI&amp;style=flat-square" /></a>
  <a href="https://github.com/gyuilLim/Kachi/stargazers"><img alt="GitHub stars" src="https://img.shields.io/github/stars/gyuilLim/Kachi?style=flat-square" /></a>
  <a href="../../compose.yaml"><img alt="Docker Compose" src="https://img.shields.io/badge/Docker-Compose-2496ED?style=flat-square" /></a>
  <a href="../../README.md"><img alt="10 languages" src="https://img.shields.io/badge/languages-10-A42248?style=flat-square" /></a>
</p>

까치는 GitHub Trending 프로젝트의 README를 읽고 **어떤 도구인지, 언제 쓰는지, 실행에 무엇이 필요한지** 정리합니다. 근거를 확인하고 별표를 눌러 저장하세요. 내 컴퓨터에서 새 모델과 뉴스, 관심 분야도 함께 받아볼 수 있습니다.

## 실제 사용 화면

[![까치 영어판 실제 사용 데모](../assets/kachi-demo-en.gif)](../assets/kachi-demo-en.mp4)

공개 예시에는 실제 영어 UI와 영어 설명을 사용했습니다. 데모의 저장 목록은 개인 저장 항목과 분리한 작업 공간입니다. [무음 MP4 보기](../assets/kachi-demo-en.mp4).

## 무엇을 할 수 있나요?

- **관심 분야 추가:** 주제·키워드·관심 범위와 뉴스·논문·GitHub 출처를 직접 설정합니다. 코드를 고치거나 스킬을 설치할 필요가 없습니다.
- **GitHub Trending:** README를 읽고 실제 기능·사용 흐름·활용 예시·실행 조건을 설명합니다.
- **Model Updates:** 모델 발표·등록 정보와 날짜·사용 조건을 정리합니다.
- **AI Briefing:** 실험·연구·성과·사고·논쟁 등 이야기할 만한 AI 이슈를 선별합니다.
- **News Briefing:** 한국·세계 뉴스를 사건별로 묶고 근거 기사를 연결합니다.
- **스크랩:** 별표로 저장한 설명·강조·출처를 따로 모아 읽습니다. 피드 갱신 뒤에도 저장본은 유지됩니다.

![까치 프로젝트 읽기 화면](../assets/kachi-github-en.png)

## 내 관심 분야를 브리핑으로

**My Topics(관심 분야)**에서 이름과 키워드를 입력하고 어떤 소식을 받고 싶은지 적으세요. 예를 들어 로보틱스의 실제 제품·연구 동향이나 기후·에너지의 정책·기술 변화를 추적할 수 있습니다. 수집할 출처는 뉴스·논문·GitHub 중 고릅니다.

![관심 분야 설정 영어 화면](../assets/kachi-topics-en.png)

주제는 최대 8개, 키워드는 주제당 최대 4개까지 등록할 수 있습니다. 서버가 켜져 있으면 자동으로 갱신하며, 각 주제에서도 번역·핵심 강조·출처 확인·스크랩을 사용합니다. 설정과 결과는 로컬에 보관합니다. 초기 수집기는 Google 뉴스 제목·arXiv 초록·GitHub 저장소 설명을 사용하고, 전문이나 README 전체를 읽은 것처럼 설명하지 않습니다. [관심 분야 등록 안내 →](../GETTING_STARTED.ko.md#관심-분야-추가)

## 10개 언어 지원

상단 언어 설정으로 UI와 브리핑·스크랩을 함께 바꿉니다. 설정은 브라우저별로 저장하며, 언어를 바꿔도 선택 항목과 모바일 목록/상세 이동을 유지합니다. 공개판은 영어를 기본값으로 하며 한국어로 바꿔 사용할 수 있습니다. 별도 코드 두 벌을 관리하지 않습니다.

기존 한국어 브리핑을 원본으로 유지하고 선택한 AI가 원하는 언어로 번역해 언어별로 캐시합니다. 내용이 바뀌면 새로 번역하고, 준비·실패 상태를 표시합니다. 원문 링크·근거 ID·날짜를 유지합니다. 어떤 언어로 저장해도 원본 설명과 근거를 보관하고 원하는 언어로 다시 읽을 수 있습니다.

## 빠른 시작

**키 없이 체험하기** · Docker Compose로 시작하면 예시 브리핑을 10개 언어로 읽고 별표로 저장할 수 있어요. 데모 스크랩은 이 브라우저에만 남습니다.

### Docker Compose

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
docker compose up -d --build
```

[localhost:3000](http://localhost:3000)을 열고 **AI 설정**에서 제공자와 모델을 선택하세요. Docker에는 Codex CLI와 모델이 포함되어 있지 않습니다.

### Node.js 22.18+ · npm

기존 Codex 로그인을 그대로 사용하려면 이 방법을 선택하세요. 다른 제공자를 선택하거나 데모로 시작할 때는 Codex 설치가 필요 없습니다.

```sh
git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm start
```

`npm start`가 Node·Codex 로그인 확인과 화면 빌드를 처리한 뒤 로컬 서버를 실행합니다. 환경 설정 파일은 따로 만들지 않아도 됩니다.

### 브라우저에서 읽기

**[http://localhost:3000](http://localhost:3000)** 에 접속하세요. 터미널은 켜두고, 종료할 때는 `Ctrl+C`를 누릅니다.

GitHub 프로젝트를 선택해 설명과 출처를 읽고 **☆**로 저장하면 **Saved**에서 다시 볼 수 있습니다. 상단 언어 설정으로 원하는 언어를 선택하세요. 처음 자료를 모으고 설명·번역을 준비하는 데 몇 분 걸릴 수 있으며, 준비 중에도 진행 상태와 원문 링크를 확인할 수 있습니다.

3000은 변경할 수 있는 기본 포트입니다. 이미 사용 중이면 `npm start -- --port 3001`로 실행하고 터미널에 표시된 주소로 접속하세요.

[첫 실행·업데이트·백업·다른 기기 접속 안내 →](../GETTING_STARTED.ko.md)

## 설정과 개발

기본값을 바꾸려면 `.env.example`을 `.env.local`로 복사하세요. `VITE_KACHI_DEFAULT_LANGUAGE=ko`로 빌드 기본 언어를 한국어로 지정할 수도 있습니다. 브라우저에서 선택한 언어가 빌드 기본값보다 우선합니다.

코드를 수정하며 확인할 때는 `npm run dev`, 실행 환경만 확인할 때는 `npm run doctor`, 화면만 빌드할 때는 `npm run build`를 사용합니다.

최근 30일 반응 조사는 선택 기능입니다. Python 3.12 이상을 준비한 뒤 `npm run research:install`로 엔진을 설치합니다. 네 브리핑의 기본 수집에는 이 엔진이 필요하지 않습니다.

## 실행 조건과 한계

**AI 설정**에서 OpenAI, Claude, Gemini, DeepSeek, Qwen, OpenRouter, Ollama, LM Studio 또는 OpenAI 호환 서버를 연결할 수 있습니다. 제공자의 모델 ID를 입력하거나 로컬 모델 목록을 불러오세요. 연결 테스트와 자동 수집에 비용이 발생할 수 있습니다. 선택한 제공자에게 수집 자료와 관심 분야가 전달됩니다. API 키는 서버의 SQLite에 평문으로 보관하므로 데이터 폴더와 백업을 보호하세요. [연결 방법](../GETTING_STARTED.ko.md#ai-연결)

![Ollama를 선택한 AI 설정 화면](../assets/kachi-ai-settings-en.png)

데이터와 스크랩은 로컬 SQLite에 보관하고 같은 인스턴스에 접속한 기기에서 공유합니다. 이미지 캐시는 정리될 수 있지만 저장한 본문과 원문 링크는 유지합니다.

AI 설명은 수집 자료의 정리이며 독립적인 사실 검증이 아닙니다. 자료에 없는 성능·가격·권한·실행 조건은 추측하지 않습니다.



한 인스턴스는 신뢰할 수 있는 단일 작업 공간입니다. 공용 인터넷에 그대로 노출하지 말고, 개인 기기 간 접근에는 신뢰하는 사설 네트워크를 사용하세요. 자세한 설정·개발 검증은 [영문 README](../../README.md), 접근 범위는 [SECURITY.md](../../.github/SECURITY.md)를 참고하세요.

[기여 가이드](../../.github/CONTRIBUTING.md) · [변경 이력](../CHANGELOG.md)

까치 코드는 [MIT 라이선스](../../LICENSE)로 배포합니다. 의존성·화면 이미지의 권리는 [제3자 고지](../THIRD_PARTY_NOTICES.md)에 별도로 기록합니다.
