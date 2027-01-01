import { t, tNode, localeCode, getLanguage, apiUrl } from '@/lib/i18n/ui';
import { useEffect, useState } from 'react';
import { LoaderCircle, Star } from 'lucide-react';
import TranslationGate from './translation-gate';
import { savedPreview } from '@/lib/saved/types';
import ReadingLayout from './reading-layout';
import { SaveButton, useSaved } from './saved-context';
import { ProjectDetail } from './github-project-detail';
import { ModelDetail } from './models-briefing';
import { IssueDetail } from './issues-briefing';
import { NewsDetail } from './news-briefing';
import { TopicDetail } from './topics-briefing';
import { RepoDetail } from './repos-briefing';
import { savedLabels, type SavedIndex, type SavedItem } from '@/lib/saved/types';
import { readerFilter } from '@/lib/reading/history';
const filters = ['all', 'github', 'models', 'issues', 'news', 'topics', 'repos'] as const;
type Filter = typeof filters[number];
const time = (value: string) => new Date(value).toLocaleString(localeCode(), { timeZone: 'Asia/Seoul', year: 'numeric', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export default function SavedBriefing() {
    const saved = useSaved();
    const currentFilter = () => readerFilter(window.history.state, window.location.pathname + window.location.search, 'saved', filters, 'all');
    const [filter, setFilter] = useState<Filter>(currentFilter);
    useEffect(() => { const back = () => { if (window.location.pathname === '/saved')
        setFilter(currentFilter()); }; window.addEventListener('popstate', back); return () => window.removeEventListener('popstate', back); }, []);
    const items = saved.items.filter(item => (filter === 'all' || item.kind === filter));
    return <section className="reading-workspace" aria-labelledby="saved-heading">
    <header className="cp-heading"><h1 id="saved-heading">{t("스크랩")}</h1></header>
    <div className="cp-toolbar cp-saved-toolbar"><label htmlFor="saved-filter">{t("분류")}<select id="saved-filter" value={filter} onChange={event => setFilter(event.target.value as Filter)}><option value="all">{t("전체")}</option>{tNode(Object.entries(savedLabels).map(([kind, name]) => <option key={kind} value={kind}>{tNode(name)}</option>))}</select></label><p className="cp-feed-meta"><strong>{t("{0}개 저장", items.length)}</strong></p></div>
    {tNode(!saved.ready ? <div className="cp-empty" role="status"><p>{tNode(saved.loading ? t("스크랩을 불러오고 있어요.") : t("스크랩 목록을 불러오지 못했어요."))}</p></div> : items.length ? <div className="cp-stage"><ReadingLayout key={filter} historyKey={'saved:' + filter} items={items} itemKey={item => item.id} label={t("저장한 항목 선택")} imageFor={item => item} renderActions={item => <SaveButton id={item.id} title={item.title} compact/>} renderPreview={item => <>
      <span className="cp-reader-item-heading"><strong>{tNode(item.title)}</strong></span><span className="cp-reader-excerpt" lang={getLanguage()}>{tNode(item.excerpt)}</span><span className="cp-reader-item-meta"><span className="cp-identity">{tNode(savedLabels[item.kind])}</span><span>{t("{0} 저장", time(item.savedAt))}</span></span>
    </>} renderDetail={item => <SavedDetail key={item.id + item.savedAt} entry={item}/>}/></div> : <div className="cp-empty"><Star size={24} aria-hidden="true"/><h2>{tNode(saved.items.length ? t("이 분류에 저장한 항목이 없어요.") : t("아직 스크랩한 항목이 없어요."))}</h2><p>{t("읽다가 다시 보고 싶은 항목의 별표를 눌러 저장하세요.")}</p></div>)}
  </section>;
}
function SavedDetail({ entry }: {
    entry: SavedIndex;
}) {
    const [item, setItem] = useState<SavedItem | null>(null), [error, setError] = useState(''), [revision, setRevision] = useState(0);
    useEffect(() => {
        const controller = new AbortController(); let timer: ReturnType<typeof setTimeout>;
        setError(''); setItem(null);
        async function load() {
            try {
                const response = await fetch(apiUrl(`/api/saved?id=${encodeURIComponent(entry.id)}`), { cache: 'no-store', signal: controller.signal });
                const result = await response.json() as { item: SavedItem; error?: string };
                if (!response.ok) throw new Error(result.error || t('저장한 내용을 불러오지 못했어요.'));
                if (!controller.signal.aborted) {
                    setItem(result.item);
                    if (result.item.item.localization?.status === 'pending') timer = setTimeout(() => void load(), 3000);
                }
            } catch (e) { if (!controller.signal.aborted) setError(e instanceof Error ? e.message : t('저장한 내용을 확인하지 못했어요.')); }
        }
        void load(); return () => { controller.abort(); clearTimeout(timer); };
    }, [entry.id, revision]);
    return <>
    <div className="cp-snapshot-heading"><p><time dateTime={entry.savedAt}>{tNode(time(entry.savedAt))}</time>{" " + t("저장본")}</p><SaveButton id={entry.id} title={entry.title}/></div>
    <p className="cp-snapshot-note">{t("저장 당시의 내용이에요. 이후 변경 사항은 원문에서 확인하세요.")}</p>
    {tNode(error ? <div className="cp-message" role="alert"><p>{tNode(error)}</p><button className="cp-button" onClick={() => setRevision(n => n + 1)}>{t("다시 확인")}</button></div> : !item ? <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{t("저장한 내용을 불러오고 있어요.")}</p> : <TranslationGate item={item.item} sourceUrl={savedPreview(item).sourceUrl}>{item.kind === 'github' ? <ProjectDetail project={item.item} period={item.period} showResearch={false} snapshot/> : item.kind === 'models' ? <ModelDetail item={item.item} snapshot/> : item.kind === 'issues' ? <IssueDetail item={item.item}/> : item.kind === 'topics' ? <TopicDetail item={item.item}/> : item.kind === 'repos' ? <RepoDetail item={item.item}/> : <NewsDetail item={item.item}/>}</TranslationGate>)}
  </>;
}
