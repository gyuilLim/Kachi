# 까치 · Kachi

[English](README.md) · 한국어

![까치 표지](docs/assets/kachi-cover.png)

GitHub 프로젝트·새 모델·뉴스를 근거와 함께 읽고 관심 항목을 저장하는 자체 호스팅 브리핑 도구입니다.

## 실제 사용 화면

[![까치 영어판 실제 사용 데모](docs/assets/kachi-demo-en.gif)](docs/assets/kachi-demo-en.mp4)

공개 예시에는 실제 영어 UI와 영어 설명을 사용했습니다. 데모의 저장 목록은 개인 저장 항목과 분리한 작업 공간입니다. [무음 MP4 보기](docs/assets/kachi-demo-en.mp4).

## 무엇을 할 수 있나요?

- **GitHub Trending:** README를 읽고 실제 기능·사용 흐름·활용 예시·실행 조건을 설명합니다.
- **Model Updates:** 모델 발표·등록 정보와 날짜·사용 조건을 정리합니다.
- **AI Briefing:** 실험·연구·성과·사고·논쟁 등 이야기할 만한 AI 이슈를 선별합니다.
- **News Briefing:** 한국·세계 뉴스를 사건별로 묶고 근거 기사를 연결합니다.
- **스크랩:** 별표로 저장한 설명·강조·출처를 따로 모아 읽습니다. 피드 갱신 뒤에도 저장본은 유지됩니다.

![까치 프로젝트 읽기 화면](docs/assets/kachi-github-en.png)

## 한국어와 영어

상단 언어 설정으로 UI와 브리핑·스크랩을 함께 바꿉니다. 설정은 브라우저별로 저장하며, 언어를 바꿔도 선택 항목과 모바일 목록/상세 이동을 유지합니다. 공개판은 영어를 기본값으로 하며 한국어로 바꿔 사용할 수 있습니다. 별도 코드 두 벌을 관리하지 않습니다.

기존 한국어 브리핑을 원본으로 유지하고 영어는 Codex로 번역해 캐시합니다. 내용이 바뀌면 새로 번역하고, 준비·실패 상태를 표시합니다. 원문 링크·근거 ID·날짜를 유지합니다. 영어 화면에서 저장해도 원본 설명과 근거를 보관하고 두 언어로 다시 읽을 수 있습니다.

## 실행

Node.js 22.18 이상과 npm, ChatGPT 로그인으로 인증된 [Codex CLI](https://developers.openai.com/codex/cli/)가 필요합니다.

```bash
codex login

git clone https://github.com/gyuilLim/Kachi.git
cd Kachi
npm ci
npm run doctor
npm run build
npm start
```

http://127.0.0.1:8914 에 접속합니다. 처음 자료를 모으고 설명·번역을 준비하는 데 몇 분 걸릴 수 있습니다. 다른 포트는 `npm start -- --port 8915`, 개발 실행은 `npm run dev`를 사용합니다.

기본값을 바꾸려면 `.env.example`을 `.env.local`로 복사하세요. `VITE_KACHI_DEFAULT_LANGUAGE=ko`로 빌드 기본 언어를 한국어로 지정할 수도 있습니다. 브라우저에서 선택한 언어가 빌드 기본값보다 우선합니다.

최근 30일 반응 조사는 선택 기능입니다. Python 3.12 이상을 준비한 뒤 `npm run research:install`로 엔진을 설치합니다. 네 브리핑의 기본 수집에는 이 엔진이 필요하지 않습니다.

## 실행 조건과 한계

Node.js 22.18 이상과 기존 ChatGPT 로그인으로 인증된 Codex CLI가 필요합니다. 모델 접근과 사용 한도는 계정에 따르며 오프라인 모델이 아닙니다. 데이터와 스크랩은 로컬 SQLite에 보관하고 같은 인스턴스에 접속한 기기에서 공유합니다. 이미지 캐시는 정리될 수 있지만 저장한 본문과 원문 링크는 유지합니다.

AI 설명은 수집 자료의 정리이며 독립적인 사실 검증이 아닙니다. 자료에 없는 성능·가격·권한·실행 조건은 추측하지 않습니다.



한 인스턴스는 신뢰할 수 있는 단일 작업 공간입니다. 공용 인터넷에 그대로 노출하지 말고, 개인 기기 간 접근에는 신뢰하는 사설 네트워크를 사용하세요. 자세한 설정·개발 검증은 [영문 README](README.md), 접근 범위는 [SECURITY.md](SECURITY.md)를 참고하세요.

프로젝트 코드의 라이선스는 아직 미지정입니다. 의존성·화면 이미지의 권리는 [제3자 고지](docs/THIRD_PARTY_NOTICES.md)에 별도로 기록합니다.
