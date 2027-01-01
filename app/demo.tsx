import { Star } from 'lucide-react';
import { t } from '@/lib/i18n/ui';
import ReadingLayout from './reading-layout';
import { SettingsButton } from './ai-settings';
import type { Status } from '@/lib/ai/providers';

const samples = [
  [
    'github',
    'Ollama',
    '로컬에서 언어 모델 실행하기',
    '명령 한 줄로 모델을 내려받고 실행합니다. 로컬 API를 사용하면 같은 모델을 여러 앱에서 공유할 수 있습니다.',
    'https://github.com/ollama/ollama',
  ],
  [
    'github',
    'Vite',
    '웹 앱 개발 중 수정한 부분만 빠르게 반영합니다.',
    '브라우저에서 개발 중인 화면을 보면서 코드를 수정하고, 배포할 때는 정적 파일을 생성할 수 있습니다.',
    'https://github.com/vitejs/vite',
  ],
  [
    'github',
    'SQLite',
    '서버 없이 파일에 데이터 저장하기',
    '개인용 앱에서 설정과 스크랩을 하나의 데이터베이스 파일로 관리할 수 있습니다.',
    'https://github.com/sqlite/sqlite',
  ],
  [
    'models',
    'Whisper',
    '녹음 파일을 텍스트로 변환하기',
    '여러 언어로 된 음성을 인식합니다. 회의 녹음이나 강의 자료에서 검색 가능한 초안을 만드는 데 활용할 수 있습니다.',
    'https://github.com/openai/whisper',
  ],
  [
    'models',
    'CLIP',
    '이미지와 텍스트를 함께 검색하기',
    '사진에 태그를 붙이지 않아도 문장과 이미지의 유사도를 비교해 관련 사진을 찾을 수 있습니다.',
    'https://github.com/openai/CLIP',
  ],
  [
    'issues',
    'AI · OCR',
    '문서를 읽는 AI는 표를 어떻게 이해할까요?',
    '표의 글자만 읽으면 어떤 숫자가 어떤 열에 속하는지 놓칠 수 있습니다. 문서 분석 도구를 비교할 때는 행과 열의 구조도 확인해 보세요.',
    'https://github.com/docling-project/docling',
  ],
  [
    'news',
    'NASA · Artemis',
    '달 탐사 계획 살펴보기',
    '달 주변을 도는 비행과 달 표면에 착륙하는 임무는 목표가 다릅니다. 임무별 계획은 NASA의 프로젝트 페이지에서 확인할 수 있습니다.',
    'https://www.nasa.gov/artemis/',
  ],
  [
    'topics',
    'Robotics · ROS',
    '로봇 소프트웨어 개발 도구',
    '로봇의 센서, 제어기, 시각화 도구 사이에서 메시지를 주고받을 수 있습니다. 관심 분야에 로봇공학을 추가하면 관련 연구와 프로젝트를 모아볼 수 있습니다.',
    'https://www.ros.org/',
  ],
  [
    'repos',
    'Caddy',
    '관심 저장소의 변경 사항 읽기',
    '저장소를 추가하면 새 릴리스의 주요 변경 사항과 업그레이드 전에 확인할 점을 정리해요.',
    'https://github.com/caddyserver/caddy/releases',
  ],
].map(([section, name, title, text, url]) => ({ section, name, title, text, url }));
export function savedDemo(): string[] {
  try {
    const ids = JSON.parse(localStorage.getItem('kachi:demo-stars') || '[]');
    return samples.filter((x) => Array.isArray(ids) && ids.includes(x.name)).map((x) => x.name);
  } catch {
    return [];
  }
}
export function Demo({
  status,
  view,
  label,
  ids,
  update,
}: {
  status: Status;
  view: string;
  label: string;
  ids: string[];
  update: (ids: string[]) => void;
}) {
  const items = samples.filter((x) => (view === 'saved' ? ids.includes(x.name) : x.section === view));
  function star(name: string, compact = true) {
    const active = ids.includes(name);
    return (
      <button
        className={compact ? 'cp-save-button cp-save-compact' : 'cp-save-button'}
        aria-label={t(active ? '스크랩 해제' : '저장') + ' ' + name}
        aria-pressed={active}
        onClick={() => {
          const next = active ? ids.filter((x) => x !== name) : [...ids, name];
          update(next);
          try {
            localStorage.setItem('kachi:demo-stars', JSON.stringify(next));
          } catch {
            /* Keep in memory. */
          }
        }}
      >
        <Star size={18} fill={active ? 'currentColor' : 'none'} />
      </button>
    );
  }
  return (
    <section className="reading-workspace">
      <div className="cp-heading">
        <div>
          <h1>{t(label)}</h1>
          <p>{t('데모 · 예시 콘텐츠입니다. 스크랩은 이 브라우저에만 저장됩니다.')}</p>
        </div>
        <SettingsButton wide status={status} />
      </div>
      {items.length ? (
        <ReadingLayout
          key={view}
          historyKey={'demo-' + view}
          items={items}
          itemKey={(x) => x.name}
          label={t(label)}
          renderActions={(x) => star(x.name)}
          renderPreview={(x) => (
            <>
              <span className="cp-reader-item-heading">
                <strong>{x.name}</strong>
              </span>
              <span className="cp-reader-excerpt">{t(x.title)}</span>
            </>
          )}
          renderDetail={(x) => (
            <article className="cp-detail">
              <div className="cp-detail-title">
                <div>
                  {x.name}
                  <h2>{t(x.title)}</h2>
                </div>
                {star(x.name,false)}
              </div>
              <div className="cp-prose">
                <p>{t(x.text)}</p>
              </div>
              <div className="cp-detail-source">
                <a href={x.url} target="_blank" rel="noreferrer">
                  {t('원문 보기')} ↗
                </a>
              </div>
            </article>
          )}
        />
      ) : (
        <p>{t('별표를 눌러 예시를 저장하세요.')}</p>
      )}
    </section>
  );
}
