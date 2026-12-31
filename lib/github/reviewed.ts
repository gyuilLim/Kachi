// Source-grounded Korean briefs reviewed on 2026-11-13, not live AI generations.
// A changed upstream description invalidates its brief; show the author's introduction instead.
import type { ProjectSummary } from './types.ts';
const reviewed: Record<string, { description: string; text: string; useCase: string; points: string[]; reviewedAt?: string }> = {
  'ag-ui-protocol/ag-ui': {
    description: 'AG-UI: the Agent-User Interaction Protocol. Bring Agents into Frontend Applications.',
    text: 'AI가 작업하는 과정과 결과를 웹 화면에 실시간으로 전달하는 통신 규약.',
    useCase: 'AI의 진행 상황·도구 실행·답변을 앱 화면에 보여줄 때 써요.',
    points: [
      'AI를 실행하는 서버와 화면 사이에서 메시지·상태·도구 실행 정보를 이벤트로 주고받아요.',
      '까치에서는 최근 반응 조사의 진행 단계와 결과를 실시간으로 전달하는 데 사용해요.',
      '화면의 색상·배치·글꼴은 앱에서 별도로 구현해요.',
    ],
    reviewedAt: '2026-11-20',
  },
  "GoogleChrome/modern-web-guidance-src": {
    "description": "Keep your coding agent up to date with the latest web best practices",
    "text": "코딩 에이전트에 최신 웹 표준과 브라우저 호환성 정보를 제공하는 스킬 모음.",
    "useCase": "에이전트가 오래된 웹 구현 방식을 반복할 때 참고하기 좋아요.",
    "points": [
      "웹 플랫폼의 기능과 권장 구현 방법을 에이전트가 읽을 수 있는 지침으로 제공해요.",
      "실제 스킬의 제작·평가·보정에 사용하는 소스 저장소예요."
    ]
  },
  "openai/codex-security": {
    "description": "OpenAI's Codex Security CLI and TypeScript SDK for finding, validating, and fixing security vulnerabilities. npm: https://www.npmjs.com/package/@openai/codex-security",
    "text": "코드의 보안 취약점을 찾고, 검증하고, 수정하는 작업을 지원하는 CLI와 TypeScript SDK.",
    "useCase": "저장소 보안 점검을 개발 과정이나 CI에 연결할 때 살펴볼 만해요.",
    "points": [
      "저장소 전체, 특정 경로, Git 변경 사항을 대상으로 점검할 수 있어요.",
      "후보 취약점 검증, 패치 생성, 기존 수정의 검증과 보고서 내보내기를 지원해요."
    ]
  },
  "nvm-sh/nvm": {
    "description": "Node Version Manager - POSIX-compliant bash script to manage multiple active node.js versions.",
    "text": "프로젝트마다 필요한 Node.js 버전을 설치하고 바꿔 쓰는 명령줄 도구.",
    "useCase": "여러 프로젝트의 Node.js 버전 요구 사항이 다를 때 유용해요.",
    "points": [
      "한 컴퓨터에서 여러 Node.js 버전을 관리할 수 있어요.",
      "프로젝트의 .nvmrc 파일로 사용할 버전을 지정할 수 있어요."
    ]
  },
  "pookjw/HermesEnabler": {
    "description": "Enable Hermès Watch Faces on any Apple Watch devices",
    "text": "일반 Apple Watch에서 Hermès 워치 페이스를 사용할 수 있도록 하는 커뮤니티 프로젝트.",
    "useCase": "워치 페이스 커스터마이징에 관심이 있다면 살펴볼 만해요.",
    "points": [
      "iPhone과 Apple Watch를 연결해 사용하는 설치 절차를 안내해요.",
      "지원되는 watchOS 버전과 배포 방식은 저장소의 설치 안내에서 확인할 수 있어요."
    ]
  },
  "we-promise/sure": {
    "description": "The personal finance app for everyone (by everyone)",
    "text": "개인 재무 관리를 위한 오픈소스 앱. 중단된 Maybe Finance 프로젝트를 커뮤니티가 이어가요.",
    "useCase": "개인 재무 관리 앱을 직접 운영하고 싶을 때 참고하기 좋아요.",
    "points": [
      "Maybe Finance를 바탕으로 만들어진 커뮤니티 포크예요.",
      "저장소에서 자체 호스팅과 개발 참여 방법을 안내해요."
    ]
  },
  "QwenLM/qwen-code": {
    "description": "An open-source AI coding agent that lives in your terminal.",
    "text": "터미널을 중심으로 여러 모델 제공자와 연결해 쓰는 오픈소스 AI 코딩 에이전트.",
    "useCase": "사용할 모델과 작업 환경을 직접 선택하고 싶을 때 볼 만해요.",
    "points": [
      "여러 제공자의 API와 로컬 모델 연결을 지원해요.",
      "터미널 외에 에디터·데스크톱·웹·채팅에서 사용하는 통합도 제공해요."
    ]
  },
  "ashhart/TensorFold": {
    "description": "LLM Inference Engine for Metal, CUDA and Vulkan.",
    "text": "GPU에서 언어 모델을 실행하는 Zig 기반 추론 엔진.",
    "useCase": "로컬 LLM 실행 환경과 추론 엔진 구현을 살펴볼 때 유용해요.",
    "points": [
      "Apple Silicon과 NVIDIA GPU에서 모델을 제공하는 구성을 설명해요.",
      "체크포인트 로딩, 토큰화와 GPU 커널 실행을 엔진에서 처리해요."
    ]
  },
  "nodejs/node": {
    "description": "Node.js JavaScript runtime ✨🐢🚀✨",
    "text": "브라우저 밖에서도 JavaScript를 실행할 수 있게 하는 오픈소스 런타임.",
    "useCase": "서버, 개발 도구, 명령줄 앱을 JavaScript로 만들 때 사용하는 기반이에요.",
    "points": [
      "여러 운영체제에서 사용할 수 있는 JavaScript 실행 환경이에요.",
      "웹 앱의 프런트엔드 도구와 백엔드 서버 생태계에서 널리 사용하는 기반 프로젝트예요."
    ]
  },
  "addyosmani/agent-skills": {
    "description": "Production-grade engineering skills for AI coding agents.",
    "text": "실무 개발의 작업 절차와 품질 기준을 AI 코딩 에이전트용 스킬로 정리한 저장소.",
    "useCase": "에이전트가 구현뿐 아니라 계획·검토·검증까지 일관되게 수행하도록 만들 때 참고하기 좋아요.",
    "points": [
      "개발 단계에 맞춘 작업 절차와 품질 점검 지침을 스킬로 제공해요.",
      "여러 스킬을 개발 생애주기의 명령에 연결하는 사용 방식을 안내해요."
    ]
  },
  "meta/astryx": {
    "description": "An open source design system that's fully customizable and agent ready",
    "text": "사람과 에이전트가 함께 쓰도록 설계한 커스터마이징 가능한 오픈소스 디자인 시스템.",
    "useCase": "제품 UI의 공통 기준과 재사용할 디자인 기반을 찾을 때 볼 만해요.",
    "points": [
      "사용 환경에 맞게 조정하는 디자인 시스템을 제공해요.",
      "공식 사이트, Storybook과 샌드박스에서 구성 요소를 살펴볼 수 있어요."
    ]
  },
  "CopilotKit/OpenBot": {
    "description": "Open-source AI coworkers that each get a computer of their own: a browser, files and tools, with every action decided before it happens and recorded after. Bring any AG-UI agent.",
    "text": "에이전트마다 브라우저·파일·도구를 제공하는 자체 호스팅 AI 작업 공간.",
    "useCase": "여러 AI 작업자를 직접 운영하고 작업 내역을 확인하고 싶을 때 참고하기 좋아요.",
    "points": [
      "사용할 모델과 에이전트를 선택하는 모듈식 작업 공간이에요.",
      "에이전트의 작업 전 결정과 실행 후 기록을 다루는 구조를 소개해요."
    ]
  },
  "Alishahryar1/free-claude-code": {
    "description": "Use Claude Code, Codex, Antigravity, VSCode, Pi, and OpenCode (and 6 other harnesses) for free (1.3B+ free tokens) from your terminal, app, IDE, or phone, and now from the browser with native browser sessions (multi-harness + multi-model) like OpenClaw (voice supported + ToS friendly)",
    "text": "여러 코딩 에이전트 도구를 다양한 모델 제공자에 연결하는 라우팅 프로젝트.",
    "useCase": "기존 코딩 도구를 유지하면서 모델 제공자를 바꿔 쓰고 싶을 때 살펴볼 만해요.",
    "points": [
      "Claude Code, Codex 등 여러 하네스와 모델 제공자의 연결을 지원해요.",
      "무료·유료·구독·로컬 제공자를 다루는 독립 오픈소스 프로젝트예요."
    ]
  },
  "ggml-org/llama.cpp": {
    "description": "LLM inference in C/C++",
    "text": "다양한 하드웨어에서 언어 모델을 실행하기 위한 C/C++ 기반 추론 프로젝트.",
    "useCase": "로컬 LLM을 실행하거나 앱에 모델 추론 기능을 넣을 때 참고하기 좋아요.",
    "points": [
      "모델 실행용 도구와 llama-server, 라이브러리 API를 제공해요.",
      "미리 빌드한 실행 파일, Docker 이미지와 소스 빌드 방법을 안내해요."
    ]
  },
  "anthropics/skills": {
    "description": "Public repository for Agent Skills",
    "text": "문서 작성부터 개발 작업까지, Claude용 에이전트 스킬의 구현 예시를 모은 공식 저장소.",
    "useCase": "반복 작업을 스킬로 정리하는 구조와 실제 예시를 보고 싶을 때 유용해요.",
    "points": [
      "창작, 개발, 업무용 워크플로 등 여러 종류의 스킬 예시를 제공해요.",
      "스킬을 만들고 사용하기 위한 문서와 연결돼 있어요."
    ]
  },
  "milind-soni/OpenMausBot": {
    "description": "Open-source Grok Bot alternative with a virtual machine that bots can use",
    "text": "채팅 앱에서 여러 AI 봇과 작업하고, 봇에 가상 머신을 제공하는 오픈소스 프로젝트.",
    "useCase": "에이전트 작업 공간을 직접 운영하면서 채팅으로 작업을 맡기고 싶을 때 참고하기 좋아요.",
    "points": [
      "사용할 모델과 에이전트를 직접 연결하는 로컬 우선 구성을 소개해요.",
      "Grok Bot 등의 대안을 표방하는 독립 프로젝트예요."
    ]
  },
  "vercel-labs/agent-browser": {
    "description": "Browser automation CLI for AI agents",
    "text": "AI 에이전트가 명령줄에서 웹페이지를 읽고 조작할 수 있게 하는 브라우저 자동화 도구.",
    "useCase": "에이전트에 웹 탐색이나 반복적인 브라우저 작업을 맡길 때 유용해요.",
    "points": [
      "접근성 트리를 간결한 텍스트로 읽고 요소 참조로 동작을 지정해요.",
      "명령 사이에 브라우저 상태를 유지하면서 조작과 결과 확인을 반복할 수 있어요."
    ]
  },
  "NVIDIA/auto-ontology": {
    "description": "Auto Ontology is a Python framework for building semantic, graph-based reasoning layers over data. It enables deterministic query generation, better context retrieval, and more explainable AI for LLM and agent workflows.",
    "text": "기업 데이터의 의미와 관계를 정리해 에이전트의 질의와 추론에 제공하는 Python 프레임워크.",
    "useCase": "데이터 분석 에이전트가 지표 정의와 데이터 출처를 일관되게 참조하도록 만들 때 참고하기 좋아요.",
    "points": [
      "메타데이터에서 온톨로지와 지식 그래프를 구성하는 기능을 제공해요.",
      "MCP, CLI와 API로 의미 정보와 맥락을 다른 에이전트에 전달해요."
    ]
  },
  "cloudflare/security-audit-skill": {
    "description": "A coding-agent skill for multi-phase security audits with independently verified, machine-readable findings",
    "text": "코딩 에이전트의 보안 감사를 탐색·검증·보고 단계로 구성한 스킬.",
    "useCase": "취약점 점검을 여러 단계로 나누고 결과를 재검토하는 구조를 참고할 때 좋아요.",
    "points": [
      "독립된 검증 단계와 구조화된 결과 기록을 포함해요.",
      "단일 저장소를 대상으로 보안 감사 워크플로를 시작하는 구성을 제공해요."
    ]
  },
  "vercel-labs/agent-desktop": {
    "description": "Computer use CLI for AI agents",
    "text": "운영체제의 접근성 트리를 이용해 에이전트가 데스크톱 앱을 조작하도록 하는 도구.",
    "useCase": "웹을 넘어 실제 데스크톱 앱의 반복 작업을 자동화할 때 살펴볼 만해요.",
    "points": [
      "앱의 UI 요소를 JSON과 참조 ID로 읽고 클릭·입력을 수행해요.",
      "macOS, Windows와 Linux의 컴퓨터 사용을 위한 CLI와 C 라이브러리를 제공해요."
    ]
  },
  "mattpocock/skills": {
    "description": "Skills for Real Engineers. Straight from my .agents directory.",
    "text": "작게 조합하고 수정할 수 있도록 정리한 실무 개발용 에이전트 스킬 모음.",
    "useCase": "자신의 개발 방식에 맞게 에이전트의 작업 절차를 구성할 때 참고하기 좋아요.",
    "points": [
      "저자가 실제 개발에 사용하는 스킬을 공개한 저장소예요.",
      "모델에 종속되지 않고 필요한 단위로 조합하는 방식을 지향해요."
    ]
  },
  "zed-industries/zed": {
    "description": "Code at the speed of thought – Zed is a high-performance, multiplayer code editor from the creators of Atom and Tree-sitter.",
    "text": "Atom과 Tree-sitter 제작진이 만든 고성능 협업 코드 에디터.",
    "useCase": "빠른 편집 환경과 여러 사람이 함께 쓰는 코드 에디터를 찾을 때 볼 만해요.",
    "points": [
      "성능과 협업을 핵심 방향으로 소개하는 오픈소스 에디터예요.",
      "macOS, Linux와 Windows용 배포 및 개발 참여 방법을 안내해요."
    ]
  },
  "google-deepmind/mujoco": {
    "description": "Multi-Joint dynamics with Contact. A general purpose physics simulator.",
    "text": "로봇과 관절 구조의 움직임·접촉을 시뮬레이션하는 범용 물리 엔진.",
    "useCase": "로보틱스, 강화학습, 생체역학 등의 시뮬레이션 환경을 만들 때 유용해요.",
    "points": [
      "빠르고 정확한 관절 구조의 물리 시뮬레이션을 목표로 해요.",
      "C API, Python 바인딩과 시각화 기능을 제공해요."
    ]
  },
  "google/skills": {
    "description": "Agent Skills for Google products and technologies",
    "text": "Google 제품과 기술을 에이전트에서 활용하기 위한 공식 스킬 모음.",
    "useCase": "Google Cloud 등 Google 기술을 사용하는 작업에 에이전트를 연결할 때 참고하기 좋아요.",
    "points": [
      "원하는 스킬과 대상 에이전트를 선택하는 설치 방식을 제공해요.",
      "프로젝트 단위 또는 전역 설치 범위를 선택할 수 있어요."
    ]
  },
  "D4Vinci/Scrapling": {
    "description": "🕷️ The BEST Web Scraping framework that handles everything from a single request to a full-scale crawl! Don't be shy, join here: https://discord.gg/EMgGbDceNQ and follow here for daily tips and tricks: https://x.com/Scrapling_dev",
    "text": "HTTP 요청, 브라우저 조작과 데이터 추출을 함께 다루는 Python 웹 수집 프레임워크.",
    "useCase": "정적 페이지와 JavaScript 페이지를 같은 수집 흐름에서 처리하고 싶을 때 유용해요.",
    "points": [
      "요청·브라우저 렌더링·파싱·동시 크롤링을 하나의 라이브러리에서 다뤄요.",
      "세션 재사용, 재시도와 데이터 내보내기 같은 수집 운영 기능을 제공해요."
    ]
  }
};
export function reviewedSummary(fullName: string, description: string): ProjectSummary | null {
  const item = reviewed[fullName];
  if (!item || item.description !== description) return null;
  return { text: item.text, useCase: item.useCase, points: item.points, kind: 'reviewed', reviewedAt: item.reviewedAt || '2026-11-13', sourceUrl: `https://github.com/${fullName}#readme` };
}
