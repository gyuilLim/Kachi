// Korean translations of the public repository introductions checked on 2026-11-14.
// An exact source match prevents a changed introduction from reusing an outdated translation.
const introductions: Record<string, { source: string; korean: string; brief?: string }> = {
  "alibaba/open-code-review": {
    "brief": "규칙 기반 검사와 언어 모델 에이전트를 결합해 코드 오류와 보안 문제를 검토하는 도구.",
    "source": "Secure, fast, efficient, battle-tested at Alibaba's scale. Hybrid architecture code review tool: deterministic pipelines + LLM Agent, precise line-level comments, built-in multi-language ruleset (NPE, thread-safety, XSS, SQL injection), OpenAI & Anthropic compatible.",
    "korean": "정해진 규칙 기반의 처리 과정과 대규모 언어 모델 에이전트를 결합한 코드 리뷰 도구. Alibaba의 대규모 환경에서 검증했다고 소개하며, 코드 줄 단위의 정확한 의견과 여러 언어의 오류 검사 규칙을 제공해요. 널 포인터 오류, 스레드 안전성, 교차 사이트 스크립팅, SQL 삽입 등을 검사하며 OpenAI·Anthropic과 호환돼요."
  },
  "GoogleChrome/modern-web-guidance-src": {
    "source": "Keep your coding agent up to date with the latest web best practices",
    "korean": "코딩 에이전트가 최신 웹 개발 권장 사항을 반영하도록 돕는 프로젝트예요."
  },
  "openai/codex-security": {
    "source": "OpenAI's Codex Security CLI and TypeScript SDK for finding, validating, and fixing security vulnerabilities. npm: https://www.npmjs.com/package/@openai/codex-security",
    "korean": "보안 취약점을 찾고, 검증하고, 수정하는 OpenAI의 Codex Security 명령줄 도구와 TypeScript 개발 도구 모음. npm 패키지는 @openai/codex-security예요."
  },
  "ZhuLinsen/daily_stock_analysis": {
    "brief": "여러 시장의 시세와 뉴스를 모아 주식 정보를 분석하고 결과를 자동으로 알리는 시스템.",
    "source": "LLM 驱动的多市场股票智能分析系统：多源行情、实时新闻、决策看板与自动推送，支持零成本定时运行。 LLM-powered multi-market stock analysis system with multi-source market data, real-time news, decision dashboard, automated notifications, and cost-free scheduled runs.",
    "korean": "대규모 언어 모델을 활용해 여러 시장의 주식 정보를 분석하는 시스템. 다양한 출처의 시세와 실시간 뉴스, 의사결정 대시보드, 자동 알림을 제공하며 추가 비용 없는 예약 실행을 지원한다고 소개해요."
  },
  "we-promise/sure": {
    "source": "The personal finance app for everyone (by everyone)",
    "korean": "누구나 참여해 만들고 사용할 수 있는 개인 재무 관리 앱이에요."
  },
  "backnotprop/plannotator": {
    "brief": "에이전트의 계획과 코드를 검토하고, 주석과 피드백을 전달하는 작업 공간.",
    "source": "The workspace to stay in the loop and on top of agents - shape, decide, plan, annotate, review code, share with team, and send all feedback to agents with one click.",
    "korean": "에이전트의 작업을 파악하고 직접 검토·결정할 수 있는 작업 공간. 작업 방향 설정, 계획 작성, 주석, 코드 검토와 팀 공유를 지원하고 피드백을 한 번에 에이전트에 전달해요."
  },
  "louislam/uptime-kuma": {
    "source": "A fancy self-hosted monitoring tool",
    "korean": "직접 서버에 설치해 운영하는 서비스 상태 모니터링 도구예요."
  },
  "block/buzz": {
    "source": "A hive mind communication platform",
    "korean": "집단 지성을 위한 소통 플랫폼이에요."
  },
  "tradermonty/claude-trading-skills": {
    "source": "Claude Code skills for equity investors and traders — market analysis, technical charting, economic calendars, screeners, and trading strategy development.",
    "korean": "주식 투자자와 트레이더를 위한 Claude Code 스킬 모음. 시장 분석, 기술적 차트 분석, 경제 일정, 종목 검색과 매매 전략 개발을 다뤄요."
  },
  "tailscale/tailcat": {
    "source": "like netcat, but over Tailscale's data plane, without Tailscale's control plane",
    "korean": "Tailscale의 제어 플레인 없이 데이터 플레인으로 통신하는 netcat 형태의 네트워크 도구예요."
  },
  "Likely7/Veyra-NRVideo": {
    "brief": "AI 화질 개선과 프레임 생성을 지원하는 Windows 동영상 플레이어·캡처 도구.",
    "source": "Bring PS5 GTA6 to 120FPS with DLSS 5. An advanced Windows video player and capture enhancement tool featuring real-time preview for videos, images, and capture card sources. Combine AI-powered Super Resolution, DLSS5 image enhancement, and Frame Generation to deliver a next-generation visual experience.",
    "korean": "동영상·이미지·캡처 카드 입력을 실시간으로 미리 보고 화질을 개선하는 Windows 플레이어. AI 초해상도, DLSS 5 이미지 개선과 프레임 생성을 결합해요. 제작자는 PS5의 GTA6를 120fps로 표시하는 활용 사례를 내세워요."
  },
  "ChromeDevTools/chrome-devtools-mcp": {
    "source": "Chrome DevTools for coding agents",
    "korean": "코딩 에이전트가 Chrome 개발자 도구를 사용할 수 있도록 연결하는 프로젝트예요."
  },
  "sherlock-project/sherlock": {
    "source": "Hunt down social media accounts by username across social networks",
    "korean": "사용자 이름을 바탕으로 여러 소셜 네트워크에서 관련 계정을 찾는 도구예요."
  },
  "anthropics/skills": {
    "source": "Public repository for Agent Skills",
    "korean": "에이전트 스킬을 공개하는 저장소예요."
  },
  "milind-soni/OpenMausBot": {
    "source": "Open-source Grok Bot alternative with a virtual machine that bots can use",
    "korean": "봇이 사용할 수 있는 가상 머신을 제공하는 오픈소스 프로젝트. Grok Bot의 대안으로 소개해요."
  },
  "vercel-labs/agent-browser": {
    "source": "Browser automation CLI for AI agents",
    "korean": "AI 에이전트를 위한 브라우저 자동화 명령줄 도구예요."
  },
  "google/elephant-goldfish-model": {
    "source": "Open-source plugin for designing and reviewing software with agents",
    "korean": "에이전트와 함께 소프트웨어를 설계하고 검토하는 오픈소스 플러그인이에요."
  },
  "NVIDIA/auto-ontology": {
    "source": "Auto Ontology is a Python framework for building semantic, graph-based reasoning layers over data. It enables deterministic query generation, better context retrieval, and more explainable AI for LLM and agent workflows.",
    "korean": "데이터 위에 의미 정보와 그래프 기반 추론 계층을 만드는 Python 프레임워크. 대규모 언어 모델과 에이전트의 작업 흐름에서 일관된 쿼리 생성, 더 나은 맥락 검색과 설명 가능한 AI를 지원해요."
  },
  "google-deepmind/mujoco": {
    "source": "Multi-Joint dynamics with Contact. A general purpose physics simulator.",
    "korean": "관절이 여러 개인 구조의 운동과 접촉을 다루는 범용 물리 시뮬레이터예요."
  },
  "mattpocock/skills": {
    "source": "Skills for Real Engineers. Straight from my .agents directory.",
    "korean": "저자가 실제로 사용하는 .agents 디렉터리에서 가져온 실무 개발용 스킬 모음이에요."
  },
  "addyosmani/agent-skills": {
    "source": "Production-grade engineering skills for AI coding agents.",
    "korean": "AI 코딩 에이전트가 실무 개발에 사용할 수 있도록 정리한 엔지니어링 스킬 모음이에요."
  },
  "cloudflare/security-audit-skill": {
    "source": "A coding-agent skill for multi-phase security audits with independently verified, machine-readable findings",
    "korean": "여러 단계의 보안 감사를 수행하는 코딩 에이전트용 스킬. 발견한 문제를 독립적으로 검증하고 기계가 읽을 수 있는 형식으로 결과를 제공해요."
  },
  "zed-industries/zed": {
    "source": "Code at the speed of thought – Zed is a high-performance, multiplayer code editor from the creators of Atom and Tree-sitter.",
    "korean": "Atom과 Tree-sitter 제작진이 만든 고성능 협업 코드 에디터예요."
  },
  "anthropics/claude-quickstarts": {
    "source": "A collection of projects designed to help developers quickly get started with building deployable applications using the Claude API",
    "korean": "Claude API로 배포 가능한 애플리케이션을 빠르게 만들기 시작할 수 있도록 돕는 예제 프로젝트 모음이에요."
  },
  "vercel-labs/agent-desktop": {
    "source": "Computer use CLI for AI agents",
    "korean": "AI 에이전트가 데스크톱 컴퓨터를 조작하도록 돕는 명령줄 도구예요."
  },
  "lobehub/lobehub": {
    "brief": "팀에서 사용하는 채팅에 업무용 에이전트를 추가하는 플랫폼.",
    "source": "🤯 LobeHub - Super-Agents on Your Team. Add super-agents to the chats your team already uses.They take on work by themselves and get better every week.",
    "korean": "팀에서 이미 사용하는 채팅에 에이전트를 추가하는 플랫폼. 스스로 업무를 수행하고 매주 개선되는 에이전트를 제공한다고 소개해요."
  }
};

export function koreanIntroduction(fullName: string, description: string): { text: string; translatedAt: string } | null {
  const introduction = introductions[fullName];
  if (!introduction || introduction.source !== description) return null;
  return { text: introduction.korean, translatedAt: '2026-11-14' };
}

export function koreanBrief(fullName: string, description: string): string | null {
  const introduction = introductions[fullName];
  if (!introduction || introduction.source !== description) return null;
  return introduction.brief ?? introduction.korean;
}
