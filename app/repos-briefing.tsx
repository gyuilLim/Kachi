import { useEffect, useRef, useState, type FormEvent } from 'react';
import { BellPlus, CircleAlert, LoaderCircle, Pencil, Plus, RefreshCw, Trash2, X } from 'lucide-react';
import { apiUrl, getLanguage, localeCode, t } from '@/lib/i18n/ui';
import { impactLabels, type FollowedRepo, type ReposFeed, type RepoStatus, type RepoStory } from '@/lib/repos/types';
import ReadingLayout from './reading-layout';
import HighlightedText, { EmphasisNote } from './highlighted-text';

const date = (value: string) => new Date(value).toLocaleString(localeCode(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const selectedFromUrl = () => new URLSearchParams(window.location.search).get('repo') || '';
const statusLabels: Record<RepoStatus['status'], string> = { ok: '수집 완료', empty: '릴리스 없음', prereleases: '시험판만 있음', failed: '연결 실패', pending: '확인 대기' };
const errorLabels: Record<string, string> = {
  auth: 'AI 로그인을 확인한 뒤 다시 시도해주세요.', 'rate-limit': 'AI 사용 한도가 회복되면 다시 시도해주세요.',
  unavailable: '출처나 AI에 연결하지 못했어요. 수집 상태와 서버 설정을 확인해주세요.',
};
const unreadable = '관심 저장소를 확인하지 못했어요.';
async function request<T>(url: string, method = 'GET', input?: unknown, signal?: AbortSignal): Promise<T> {
  const response = await fetch(apiUrl(url), { cache: 'no-store', method, signal, ...(input ? { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) } : {}) });
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error || t(unreadable));
  return result;
}
const messageOf = (failure: unknown) => failure instanceof Error ? failure.message : t(unreadable);

export default function ReposBriefing() {
  const [feed, setFeed] = useState<ReposFeed | null>(null), [selected, setSelected] = useState(selectedFromUrl);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0), [refreshing, setRefreshing] = useState(false);
  const [editor, setEditor] = useState<FollowedRepo | 'new' | null>(null);
  function choose(id: string, replace = false) {
    const url = '/repos' + (id ? '?repo=' + encodeURIComponent(id) : '');
    if (window.location.pathname + window.location.search !== url) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
      window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
    }
    setSelected(id);
  }
  useEffect(() => {
    const pop = () => { if (window.location.pathname === '/repos') setSelected(selectedFromUrl()); };
    window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop);
  }, []);
  useEffect(() => {
    const abort = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    async function load() {
      clearTimeout(timer); let delay = 10_000;
      try {
        const result = await request<ReposFeed>('/api/repos', 'GET', undefined, abort.signal);
        if (abort.signal.aborted) return;
        setFeed(result); setError(''); delay = result.collecting || result.localizationPending || result.highlightPending ? 3000 : 60_000;
      } catch (failure) { if (abort.signal.aborted) return; setError(messageOf(failure)); }
      timer = setTimeout(() => { if (!document.hidden) void load(); }, delay);
    }
    const visible = () => { if (!document.hidden) void load(); };
    void load(); document.addEventListener('visibilitychange', visible);
    return () => { abort.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
  }, [revision]);
  const repos = feed?.repos || [], repo = repos.find(item => item.id === selected);
  const items = (feed?.items || []).filter(item => !repo || item.repoId === repo.id);
  async function refresh() {
    setRefreshing(true); setError('');
    try { setFeed(await request<ReposFeed>('/api/repos/refresh', 'POST', {})); } catch (failure) { setError(messageOf(failure)); }
    finally { setRefreshing(false); setRevision(value => value + 1); }
  }
  const busy = refreshing || !!feed?.collecting, warning = error || (feed?.error ? t(errorLabels[feed.error] || unreadable) : '');
  return <section className="reading-workspace" aria-labelledby="repos-heading">
    <header className="cp-heading"><h1 id="repos-heading">{t('관심 저장소')}</h1><button className="cp-button cp-button-primary" onClick={() => setEditor('new')} disabled={!feed || repos.length >= 20}><Plus size={16}/>{t('저장소 추가')}</button></header>
    {repos.length > 0 && <div className="cp-toolbar cp-topics-toolbar">
      <label htmlFor="repo-selector">{t('저장소 선택')}<select id="repo-selector" value={repo?.id || ''} onChange={event => choose(event.target.value)}><option value="">{t('모든 저장소')}</option>{repos.map(item => <option key={item.id} value={item.id}>{item.repo}</option>)}</select></label>
      <div className="cp-topic-actions">{repo && <button className="cp-button" onClick={() => setEditor(repo)}><Pencil size={15}/>{t('편집')}</button>}<button className="cp-button" onClick={() => void refresh()} disabled={busy}><RefreshCw size={16} className={busy ? 'spin' : ''}/>{t('새로고침')}</button></div>
    </div>}
    {warning && <div className="cp-message" role="alert"><CircleAlert size={17}/><p>{warning}{items.length ? ' ' + t('이전에 정리한 브리핑을 유지해요.') : ''}</p><button className="cp-button" onClick={() => void refresh()} disabled={busy}>{t('다시 확인')}</button></div>}
    {busy && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{t('새 변경 사항을 확인하고 요약하고 있어요.')}</p>}
    {feed && !repos.length && <div className="cp-empty cp-topic-empty"><BellPlus size={30} aria-hidden="true"/><h2>{t('좋아하는 저장소의 변경 사항을 모아보세요.')}</h2><p>{t('공개 GitHub 저장소를 추가하면 새 릴리스와 커밋을 요약해요.')}</p><button className="cp-button cp-button-primary" onClick={() => setEditor('new')}><Plus size={16}/>{t('저장소 추가')}</button></div>}
    {items.length > 0 ? <div className="cp-stage"><ReadingLayout key={selected} historyKey={'repos:' + selected} items={items} itemKey={item => item.id} label={t('변경 사항 선택')} saveFor={item => ({ kind: 'repos', item })} renderPreview={item => <><span className="cp-reader-item-heading"><strong>{heading(item)}</strong></span><span className="cp-reader-excerpt" lang={getLanguage()}>{text(item)}</span><span className="cp-reader-item-meta"><Impact item={item}/><span className="cp-identity">{item.repo}</span><span>{date(item.publishedAt)}</span></span></>} renderDetail={item => <RepoDetail item={item}/>}/></div> : feed && repos.length > 0 && !busy && <div className="cp-empty"><h2>{t('아직 표시할 변경 사항이 없어요.')}</h2><p>{t('릴리스가 없는 저장소는 커밋 요약을 켜보세요.')}</p></div>}
    {repos.length > 0 && <details className="models-sources"><summary>{t('수집 출처·선별 기준')}</summary><p>{t('한 시간마다 GitHub의 공개 피드를 확인해요. 저장소마다 최신 릴리스 3개부터 요약하고, 커밋은 새로 올라온 최대 20개를 하루에 한 번 정리해요.')}</p><ul>{repos.map(item => { const status = feed!.statuses.find(row => row.id === item.id); return <li key={item.id}><a href={'https://github.com/' + item.repo} target="_blank" rel="noreferrer">{item.repo}</a><span>{t(statusLabels[status?.status || 'pending'])}{status?.checkedAt ? ' · ' + date(status.checkedAt) : ''}</span></li>; })}</ul></details>}
    {editor && <RepoEditor repo={editor === 'new' ? null : editor} close={() => setEditor(null)} changed={id => { setEditor(null); choose(id, true); setRevision(value => value + 1); }}/>}
  </section>;
}
const heading = (item: RepoStory) => item.kind === 'commits' ? item.name + ' · ' + t('최근 커밋') : item.name;
const text = (item: RepoStory) => item.status === 'failed' ? t('요약하지 못했어요. 원문에서 확인해주세요.') : item.summary;
function Impact({ item }: { item: RepoStory }) {
  return item.impact ? <span className="cp-repo-impact" data-impact={item.impact}>{t(impactLabels[item.impact])}</span> : null;
}
function RepoEditor({ repo, close, changed }: { repo: FollowedRepo | null; close: () => void; changed: (id: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(''), [commits, setCommits] = useState(repo?.commits ?? false), [prereleases, setPrereleases] = useState(repo?.prereleases ?? false);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [deleting, setDeleting] = useState(false);
  useEffect(() => { const element = dialog.current!; element.showModal(); return () => element.close(); }, []);
  async function run(work: () => Promise<string>) {
    setBusy(true); setError('');
    try { changed(await work()); } catch (failure) { setError(messageOf(failure)); setBusy(false); }
  }
  const path = repo ? '/api/repos?id=' + encodeURIComponent(repo.id) : '/api/repos';
  function submit(event: FormEvent) {
    event.preventDefault();
    void run(async () => { const result = await request<{ repo: FollowedRepo }>(path, repo ? 'PATCH' : 'POST', repo ? { commits, prereleases } : { repo: name.trim(), commits, prereleases }); return repo ? result.repo.id : ''; });
  }
  const remove = () => run(async () => { await request(path, 'DELETE'); return ''; });
  return <dialog ref={dialog} className="cp-topic-dialog" aria-labelledby="repo-editor-heading" onCancel={event => { if (busy) event.preventDefault(); else close(); }}>
    <form onSubmit={submit}>
      <header><h2 id="repo-editor-heading">{repo ? repo.repo : t('저장소 추가')}</h2><button className="cp-button" type="button" onClick={close} disabled={busy} aria-label={t('닫기')}><X size={18}/></button></header>
      {!repo && <label htmlFor="repo-name">{t('저장소 주소 또는 이름')}<input id="repo-name" value={name} onChange={event => setName(event.target.value)} maxLength={400} required autoFocus autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="https://github.com/caddyserver/caddy" aria-describedby="repo-help"/></label>}
      <p id="repo-help" className="cp-topic-hint">{t('릴리스는 항상 요약해요. 공개 GitHub 저장소만 추가할 수 있어요.')}</p>
      <fieldset><legend>{t('함께 볼 내용')}</legend>
        <label><input type="checkbox" checked={commits} onChange={event => setCommits(event.target.checked)}/>{t('하루에 한 번 새 커밋 요약')}</label>
        <label><input type="checkbox" checked={prereleases} onChange={event => setPrereleases(event.target.checked)}/>{t('시험판 릴리스 포함')}</label>
      </fieldset>
      {error && <p className="cp-topic-error" role="alert">{error}</p>}
      {deleting && <p className="cp-topic-error">{t('이 저장소를 그만 볼까요? 이미 스크랩한 내용은 유지돼요.')}</p>}
      <footer>{repo && <button className="cp-button cp-topic-delete" type="button" disabled={busy} onClick={() => deleting ? void remove() : setDeleting(true)}><Trash2 size={16}/>{t(deleting ? '삭제 확인' : '그만 보기')}</button>}<button className="cp-button" type="button" onClick={() => deleting ? setDeleting(false) : close()} disabled={busy}>{t('취소')}</button>{!deleting && <button className="cp-button cp-button-primary" type="submit" disabled={busy}>{busy && <LoaderCircle size={15} className="spin"/>}{t(repo ? '변경 사항 저장' : '저장소 추가')}</button>}</footer>
    </form>
  </dialog>;
}
export function RepoDetail({ item }: { item: RepoStory }) {
  return <article className="cp-detail cp-topic-detail">
    <header className="cp-detail-title"><div><span className="cp-identity">{item.repo}</span><h2>{heading(item)}</h2><p className="cp-model-event"><Impact item={item}/> {date(item.publishedAt)}</p></div></header>
    <section className="cp-prose"><h3>{t('무엇이 바뀌었나요?')}</h3><p lang={getLanguage()}><HighlightedText text={text(item)} emphasis={item.emphasis}/></p>{item.status === 'completed' && <EmphasisNote emphasis={item.emphasis}/>}</section>
    {item.caveat && <section className="cp-prose cp-repo-caveat"><h3>{t('업그레이드 전 확인할 점')}</h3><p lang={getLanguage()}><HighlightedText text={item.caveat} emphasis={item.emphasis}/></p></section>}
    {item.points.length > 0 && <section className="cp-prose"><h3>{t('주요 변경 사항')}</h3><ul lang={getLanguage()}>{item.points.map(point => <li key={point}><HighlightedText text={point} emphasis={item.emphasis}/></li>)}</ul></section>}
    <section className="cp-model-evidence"><h3>{t('근거 자료')}</h3><ol className="news-reports">{item.sources.map(source => <li key={source.url}><div className="cp-identity"><strong>GitHub</strong><span>{date(source.publishedAt)}</span></div><a href={source.url} target="_blank" rel="noreferrer">{source.originalTitle}</a></li>)}</ol></section>
  </article>;
}
