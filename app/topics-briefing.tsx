import { useEffect, useRef, useState, type FormEvent } from 'react';
import { CircleAlert, LoaderCircle, Pencil, Plus, RefreshCw, SlidersHorizontal, Trash2, X } from 'lucide-react';
import { apiUrl, getLanguage, localeCode, t } from '@/lib/i18n/ui';
import { topicSourceLabels, type Topic, type TopicFeed, type TopicInput, type TopicSourceKind, type TopicStory } from '@/lib/topics/types';
import ReadingLayout from './reading-layout';
import HighlightedText, { EmphasisNote } from './highlighted-text';
import RepresentativeImageView from './representative-image';

const date = (value: string) => new Date(value).toLocaleString(localeCode(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const selectedFromUrl = () => new URLSearchParams(window.location.search).get('topic') || '';
const coverageLabels = { headline: '뉴스 제목만 확인', abstract: '논문 초록 확인', metadata: '저장소 설명 확인' } as const;
const errorLabels = {
  auth: 'Codex 로그인을 확인한 뒤 다시 시도해주세요.', 'rate-limit': 'Codex 사용 한도가 회복되면 다시 시도해주세요.',
  unavailable: '출처나 Codex에 연결하지 못했어요. 수집 상태와 서버 설정을 확인해주세요.',
  timeout: '관심 분야 정리가 지연되고 있어요. 잠시 후 다시 시도해주세요.',
  failed: '관심 분야를 정리하지 못했어요. 잠시 후 다시 시도해주세요.',
};
async function request<T>(url: string, options?: RequestInit): Promise<T> {
  const response = await fetch(apiUrl(url), { cache: 'no-store', ...options });
  const result = await response.json() as T & { error?: string };
  if (!response.ok) throw new Error(result.error || t('관심 분야를 확인하지 못했어요.'));
  return result;
}
export default function TopicsBriefing() {
  const [topics, setTopics] = useState<Topic[]>([]), [ready, setReady] = useState(false);
  const [selected, setSelected] = useState(selectedFromUrl), [feed, setFeed] = useState<TopicFeed | null>(null);
  const [error, setError] = useState(''), [revision, setRevision] = useState(0), [refreshing, setRefreshing] = useState(false);
  const [editor, setEditor] = useState<Topic | 'new' | null>(null);
  const selectedRef = useRef(selected); selectedRef.current = selected;
  function choose(id: string, replace = false) {
    const url = '/topics' + (id ? '?topic=' + encodeURIComponent(id) : '');
    if (window.location.pathname + window.location.search !== url) {
      window.history[replace ? 'replaceState' : 'pushState'](null, '', url);
      window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
    }
    setSelected(id);
  }
  useEffect(() => {
    const pop = () => { if (window.location.pathname === '/topics') setSelected(selectedFromUrl()); };
    window.addEventListener('popstate', pop); return () => window.removeEventListener('popstate', pop);
  }, []);
  useEffect(() => {
    const abort = new AbortController();
    async function load() {
      try {
        const result = await request<{ topics: Topic[] }>('/api/topics', { signal: abort.signal });
        if (abort.signal.aborted) return;
        setTopics(result.topics); setReady(true); setError('');
        if (!result.topics.some(topic => topic.id === selectedRef.current)) choose(result.topics[0]?.id || '', true);
      } catch (failure) { if (!abort.signal.aborted) setError(failure instanceof Error ? failure.message : t('관심 분야를 확인하지 못했어요.')); }
    }
    void load();
    const timer = setInterval(() => { if (!document.hidden) void load(); }, 60_000);
    const visible = () => { if (!document.hidden) void load(); };
    document.addEventListener('visibilitychange', visible);
    return () => { abort.abort(); clearInterval(timer); document.removeEventListener('visibilitychange', visible); };
  }, [revision]);
  const topic = topics.find(item => item.id === selected);
  useEffect(() => {
    setFeed(null); setError('');
    if (!selected) return;
    const abort = new AbortController(); let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const result = await request<TopicFeed>('/api/topics/feed?id=' + encodeURIComponent(selected), { signal: abort.signal });
        if (abort.signal.aborted) return;
        setFeed(result); setError('');
        timer = setTimeout(() => { if (!document.hidden) void load(); }, result.collecting || result.curating || result.queued || result.localizationPending || result.highlightPending || result.imagePending ? 3000 : 60_000);
      } catch (failure) {
        if (abort.signal.aborted) return;
        setError(failure instanceof Error ? failure.message : t('관심 분야를 확인하지 못했어요.'));
        timer = setTimeout(() => { if (!document.hidden) void load(); }, 10000);
      }
    }
    const visible = () => { if (!document.hidden) { clearTimeout(timer); void load(); } };
    void load(); document.addEventListener('visibilitychange', visible);
    return () => { abort.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
  }, [selected, topic?.updatedAt, revision]);
  async function refresh() {
    if (!selected) { setRevision(value => value + 1); return; }
    setRefreshing(true); setError('');
    try { const next = await request<TopicFeed>('/api/topics/feed', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id: selected }) }); if (selectedRef.current === selected) setFeed(next); }
    catch (failure) { setError(failure instanceof Error ? failure.message : t('관심 분야를 확인하지 못했어요.')); }
    finally { setRefreshing(false); setRevision(value => value + 1); }
  }
  const busy = refreshing || feed?.collecting || feed?.curating || feed?.queued;
  const warning = error || (feed?.error ? t(errorLabels[feed.error as keyof typeof errorLabels] || errorLabels.failed) : '');
  function changed(updated: Topic | null, removed?: string) {
    if (updated) { setTopics(previous => previous.some(item => item.id === updated.id) ? previous.map(item => item.id === updated.id ? updated : item) : [...previous, updated]); choose(updated.id); }
    else if (removed) { const remaining = topics.filter(item => item.id !== removed); setTopics(remaining); choose(remaining[0]?.id || '', true); }
    setEditor(null); setRevision(value => value + 1);
  }
  return <section className="reading-workspace" aria-labelledby="topics-heading">
    <header className="cp-heading"><h1 id="topics-heading">{t('관심 분야')}</h1><button className="cp-button cp-button-primary" onClick={() => setEditor('new')} disabled={topics.length >= 8}><Plus size={16}/>{t('관심 분야 추가')}</button></header>
    {ready && topics.length > 0 && <div className="cp-toolbar cp-topics-toolbar">
      <label htmlFor="topic-selector">{t('관심 분야 선택')}<select id="topic-selector" value={selected} onChange={event => choose(event.target.value)}>{topics.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}</select></label>
      <div className="cp-topic-actions"><button className="cp-button" onClick={() => topic && setEditor(topic)} disabled={!topic}><Pencil size={15}/>{t('편집')}</button><button className="cp-button" onClick={() => void refresh()} disabled={!!busy}><RefreshCw size={16} className={busy ? 'spin' : ''}/>{t('새로고침')}</button></div>
    </div>}
    {warning && <div className="cp-message" role="alert"><CircleAlert size={17}/><p>{warning}{feed?.items.length ? ' ' + t('이전에 정리한 브리핑을 유지해요.') : ''}</p><button className="cp-button" onClick={() => void refresh()} disabled={!!busy}>{t('다시 확인')}</button></div>}
    {!ready && !error && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{t('관심 분야를 불러오고 있어요.')}</p>}
    {ready && !topics.length && <div className="cp-empty cp-topic-empty"><SlidersHorizontal size={30} aria-hidden="true"/><h2>{t('내 관심 분야로 브리핑을 만들어보세요.')}</h2><p>{t('주제와 키워드를 정하고 뉴스·논문·GitHub 중 원하는 출처를 선택하세요.')}</p><button className="cp-button cp-button-primary" onClick={() => setEditor('new')}><Plus size={16}/>{t('첫 관심 분야 추가')}</button></div>}
    {topic && <div className="cp-topic-context"><div><strong>{topic.name}</strong>{topic.description && <p>{topic.description}</p>}<div className="cp-topic-keywords">{topic.keywords.map(word => <span key={word}>{word}</span>)}</div></div><p className="cp-feed-meta"><strong>{t('{0}개 이슈', feed?.items.length || 0)}</strong><span>{feed?.checkedAt ? t('{0} 자료 확인', date(feed.checkedAt)) : t('출처 확인 중')}</span></p></div>}
    {busy && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{t(feed?.queued ? '관심 분야 수집을 기다리고 있어요.' : feed?.curating ? '관심 분야와 관련된 소식을 근거와 함께 정리하고 있어요.' : '관심 키워드로 새 자료를 모으고 있어요.')}</p>}
    {feed && feed.items.length > 0 ? <div className="cp-stage"><ReadingLayout key={selected} historyKey={'topics:' + selected} items={feed.items} itemKey={item => item.id} label={t('관심 분야 소식 선택')} imageFor={item => item} saveFor={item => ({ kind: 'topics', item })} renderPreview={item => <><span className="cp-reader-item-heading"><strong>{item.title}</strong></span><span className="cp-reader-excerpt" lang={getLanguage()}>{item.summary}</span><span className="cp-reader-item-meta"><span className="cp-identity">{[...new Set(item.sources.map(source => source.publisher))].join(' · ')}</span><span>{date(item.updatedAt)}</span></span></>} renderDetail={item => <TopicDetail item={item}/>}/></div> : feed && !busy && <div className="cp-empty"><h2>{t('아직 표시할 관심 분야 소식이 없어요.')}</h2><p>{t('키워드와 출처 상태를 확인하거나 관심 범위를 넓혀보세요.')}</p></div>}
    {feed && <details className="models-sources"><summary>{t('수집 출처·선별 기준')}</summary><p>{t('최근 7일 자료에서 관심 범위에 맞는 소식을 최대 8개로 정리해요. 서버가 켜져 있으면 15분마다 확인하며, 수집 범위에 따라 관련 소식이 없을 수 있어요.')}</p><ul>{feed.sources.map(source => <li key={source.kind}><a href={source.url} target="_blank" rel="noreferrer">{source.name}</a><span>{t(source.status === 'ok' ? '수집 완료' : source.status === 'empty' ? '최근 기사 없음' : source.status === 'failed' ? '연결 실패' : '확인 대기')} · {source.count}</span></li>)}</ul><p>{t('뉴스는 제목, 논문은 초록, GitHub는 저장소 설명을 근거로 사용해요. 기사 전문·논문 전체·README를 읽었다고 간주하지 않아요. 자료의 한계는 각 항목에 표시해요.')}</p></details>}
    {editor && <TopicEditor key={editor === 'new' ? 'new' : editor.id} topic={editor === 'new' ? null : editor} close={() => setEditor(null)} changed={changed}/>}
  </section>;
}
function TopicEditor({ topic, close, changed }: { topic: Topic | null; close: () => void; changed: (topic: Topic | null, removed?: string) => void }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [name, setName] = useState(topic?.name || ''), [description, setDescription] = useState(topic?.description || '');
  const [keywords, setKeywords] = useState(topic?.keywords.join(', ') || ''), [sources, setSources] = useState<TopicSourceKind[]>(topic?.sources || ['news']);
  const [busy, setBusy] = useState(false), [error, setError] = useState(''), [deleting, setDeleting] = useState(false);
  useEffect(() => { const element = dialog.current!; element.showModal(); return () => element.close(); }, []);
  async function submit(event: FormEvent) {
    event.preventDefault(); setError('');
    const words = [...new Set((keywords || name).split(/[,，\n]/).map(word => word.trim()).filter(Boolean))];
    if (!words.length || words.length > 4 || words.some(word => word.length > 60)) { setError(t('키워드는 60자 이내로 최대 4개를 입력하세요.')); return; }
    if (!sources.length) { setError(t('출처를 하나 이상 선택하세요.')); return; }
    const input: TopicInput = { name: name.trim(), description: description.trim(), keywords: words, sources };
    setBusy(true);
    try { const result = await request<{ topic: Topic }>('/api/topics' + (topic ? '?id=' + encodeURIComponent(topic.id) : ''), { method: topic ? 'PATCH' : 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(input) }); changed(result.topic); }
    catch (failure) { setError(failure instanceof Error ? failure.message : t('관심 분야를 확인하지 못했어요.')); }
    finally { setBusy(false); }
  }
  async function remove() {
    if (!topic) return; setBusy(true); setError('');
    try { await request('/api/topics?id=' + encodeURIComponent(topic.id), { method: 'DELETE' }); changed(null, topic.id); }
    catch (failure) { setError(failure instanceof Error ? failure.message : t('관심 분야를 확인하지 못했어요.')); }
    finally { setBusy(false); }
  }
  return <dialog ref={dialog} className="cp-topic-dialog" aria-labelledby="topic-editor-heading" onCancel={event => { if (busy) event.preventDefault(); else close(); }}>
    <form onSubmit={event => void submit(event)}>
      <header><h2 id="topic-editor-heading">{t(topic ? '관심 분야 편집' : '관심 분야 추가')}</h2><button className="cp-button" type="button" onClick={close} disabled={busy} aria-label={t('닫기')}><X size={18}/></button></header>
      <label htmlFor="topic-name">{t('주제 이름')}<input id="topic-name" value={name} onChange={event => setName(event.target.value)} maxLength={80} required autoFocus placeholder={t('예: 로보틱스')}/></label>
      <label htmlFor="topic-focus">{t('어떤 소식이 궁금한가요?')}<textarea id="topic-focus" value={description} onChange={event => setDescription(event.target.value)} maxLength={800} rows={3} placeholder={t('예: 실제 제품 출시와 연구 결과 위주로, 홍보성 소식은 적게')}/></label>
      <label htmlFor="topic-keywords">{t('검색 키워드')}<input id="topic-keywords" value={keywords} onChange={event => setKeywords(event.target.value)} maxLength={250} placeholder={t('예: robotics, humanoid, embodied AI')} aria-describedby="topic-keywords-help"/></label>
      <p id="topic-keywords-help" className="cp-topic-hint">{t('쉼표로 최대 4개를 구분하세요. 비워두면 주제 이름으로 검색해요. 논문과 GitHub는 영어 키워드를 함께 쓰면 좋아요.')}</p>
      <fieldset><legend>{t('수집할 출처')}</legend>{(Object.keys(topicSourceLabels) as TopicSourceKind[]).map(kind => <label key={kind}><input type="checkbox" checked={sources.includes(kind)} onChange={event => setSources(previous => event.target.checked ? [...previous, kind] : previous.filter(value => value !== kind))}/>{t(topicSourceLabels[kind])}</label>)}</fieldset>
      {error && <p className="cp-topic-error" role="alert">{error}</p>}
      {deleting && <p className="cp-topic-error">{t('이 관심 분야를 삭제할까요? 이미 스크랩한 내용은 유지돼요.')}</p>}
      <footer>{topic && <button className="cp-button cp-topic-delete" type="button" disabled={busy} onClick={() => deleting ? void remove() : setDeleting(true)}><Trash2 size={16}/>{t(deleting ? '삭제 확인' : '관심 분야 삭제')}</button>}<button className="cp-button" type="button" onClick={() => deleting ? setDeleting(false) : close()} disabled={busy}>{t('취소')}</button>{!deleting && <button className="cp-button cp-button-primary" type="submit" disabled={busy}>{busy && <LoaderCircle size={15} className="spin"/>}{t(topic ? '변경 사항 저장' : '추가하고 소식 모으기')}</button>}</footer>
    </form>
  </dialog>;
}
export function TopicDetail({ item }: { item: TopicStory }) {
  return <article className="cp-detail cp-topic-detail">
    <header className="cp-detail-title"><div><span className="cp-identity">{item.topicName}</span><h2>{item.title}</h2><p className="cp-model-event">{date(item.updatedAt)}</p></div></header>
    <section className="cp-prose"><h3>{t('무슨 일이 있었나요?')}</h3><p lang={getLanguage()}><HighlightedText text={item.summary} emphasis={item.emphasis}/></p><EmphasisNote emphasis={item.emphasis}/></section>
    <RepresentativeImageView item={item} title={item.title}/>
    <section className="cp-prose"><h3>{t('왜 중요한가요?')}</h3><p lang={getLanguage()}><HighlightedText text={item.why} emphasis={item.emphasis}/></p></section>
    {item.caveat && <section className="cp-prose"><h3>{t('확인할 점')}</h3><p><HighlightedText text={item.caveat} emphasis={item.emphasis}/></p></section>}
    <section className="cp-model-evidence"><h3>{t('근거 자료')}</h3><ol className="news-reports">{item.sources.map((source, index) => <li key={source.id}><div className="cp-identity"><strong>[{index + 1}] {source.publisher}</strong><span>{date(source.publishedAt)} · {t(coverageLabels[source.coverage])}</span></div><a href={source.url} target="_blank" rel="noreferrer">{source.title}</a>{source.kind === 'github' && <p>{t('날짜는 저장소 활동 시점이며 새 버전 출시를 뜻하지 않아요.')}</p>}</li>)}</ol></section>
  </article>;
}
