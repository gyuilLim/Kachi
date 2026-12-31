import { t, tNode, localeCode, getLanguage, apiUrl } from '@/lib/i18n/ui';
import RepresentativeImageView from './representative-image';
import { useEffect, useRef, useState } from 'react';
import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import { issueCategories, type AiIssue, type IssuesFeed } from '@/lib/issues/types';
import ReadingLayout from './reading-layout';
import HighlightedText, { EmphasisNote } from './highlighted-text';
const time = (value: string) => new Date(value).toLocaleString(localeCode(), { timeZone: 'Asia/Seoul', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const statusNames = { ok: '수집 완료', empty: '최근 후보 없음', failed: '연결 실패', stale: '이전 자료 유지', pending: '확인 대기' };
export default function IssuesBriefing() {
    const [feed, setFeed] = useState<IssuesFeed | null>(null);
    const [error, setError] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [revision, setRevision] = useState(0);
    const generation = useRef(0);
    const mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
    useEffect(() => {
        let disposed = false;
        let timer: ReturnType<typeof setTimeout>;
        const abort = new AbortController();
        async function load() {
            const request = ++generation.current;
            try {
                const response = await fetch(apiUrl('/api/issues'), { cache: 'no-store', signal: abort.signal });
                const next = await response.json() as IssuesFeed & {
                    error?: string;
                };
                if (!response.ok)
                    throw new Error(next.error || t("AI 이슈를 불러오지 못했어요."));
                if (!disposed && request === generation.current) {
                    setFeed(next);
                    setError('');
                }
                if (!disposed)
                    timer = setTimeout(() => {
                        if (!document.hidden)
                            void load();
                    }, next.collecting || next.curating || next.summaryPending || next.highlightPending || next.imagePending || next.localizationPending ? 3000 : 60000);
            }
            catch (e) {
                if (!disposed && request === generation.current)
                    setError(e instanceof Error ? e.message : t("AI 이슈를 확인하지 못했어요."));
                if (!disposed)
                    timer = setTimeout(() => {
                        if (!document.hidden)
                            void load();
                    }, 10000);
            }
        }
        const visible = () => {
            if (!document.hidden) {
                clearTimeout(timer);
                void load();
            }
        };
        void load();
        document.addEventListener('visibilitychange', visible);
        return () => { disposed = true; abort.abort(); clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
    }, [revision]);
    async function refresh() {
        generation.current++;
        setRefreshing(true);
        setError('');
        try {
            const response = await fetch(apiUrl('/api/issues'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
            const next = await response.json() as IssuesFeed & {
                error?: string;
            };
            if (!response.ok)
                throw new Error(next.error || t("AI 이슈를 갱신하지 못했어요."));
            if (mounted.current)
                setFeed(next);
        }
        catch (e) {
            if (mounted.current)
                setError(e instanceof Error ? e.message : t("AI 이슈를 갱신하지 못했어요."));
        }
        finally {
            if (mounted.current) {
                setRefreshing(false);
                setRevision(value => value + 1);
            }
        }
    }
    const busy = !!feed && (feed.collecting || feed.curating);
    const warning = error || (feed?.groupingFailed ? t("사건을 묶는 작업이 지연되고 있어요. 이전에 정리한 이슈가 있으면 함께 표시해요.") : feed?.summaryFailed ? t("{0}개 후보를 정리하지 못했어요. 확인된 이슈를 먼저 표시해요.", feed.summaryFailed) : feed?.sources.some(source => source.status === 'failed' || source.status === 'stale') ? t("일부 출처에 연결하지 못했어요. 이전 자료와 수집 상태를 함께 확인할 수 있어요.") : '');
    return <section className="reading-workspace" aria-labelledby="issues-heading">
    <header className="cp-heading"><div><h1 id="issues-heading">{t('AI Briefing')}</h1></div><button className="cp-button" onClick={() => void refresh()} disabled={refreshing || feed?.collecting} aria-label={t("AI Briefing 새로고침")}><RefreshCw size={16} className={refreshing || feed?.collecting ? 'spin' : ''}/><span>{tNode(feed?.collecting ? t("수집 중") : t("새로고침"))}</span></button></header>
    <div className="cp-toolbar cp-model-toolbar"><strong>{t("최근 7일")}</strong><p className="cp-feed-meta"><strong>{tNode(feed ? t("{0}개 이슈", feed.items.length) : '')}</strong><span>{tNode(feed?.fetchedAt ? t("{0} 자료 확인", time(feed.fetchedAt)) : t("출처 확인 중"))}</span></p></div>
    {tNode(warning && <div className="cp-message" role="alert"><CircleAlert size={17}/><p>{tNode(warning)}</p><button className="cp-button" disabled={refreshing || feed?.collecting} onClick={() => void refresh()}>{t("다시 확인")}</button></div>)}
    {tNode(busy && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{tNode(feed?.collecting ? t("출처에서 새 소식을 모으고 있어요.") : feed?.summaryPending ? t("{0}개 후보에서 이야기할 만한 AI 이슈를 고르고 있어요.", feed.summaryPending) : t("같은 사건의 보도를 묶고 있어요."))}</p>)}
    {tNode(!feed && !error && <div className="cp-skeleton" role="status"><span className="sr-only">{t("AI 이슈를 불러오고 있어요.")}</span>{tNode([0, 1, 2].map(value => <div key={value} aria-hidden="true"><span /><span /></div>))}</div>)}
    {tNode(feed?.items.length ? <div className="cp-stage"><ReadingLayout historyKey="issues" saveFor={item => ({ kind: 'issues', item })} imageFor={item => item} items={feed.items} itemKey={item => item.id} label={t("읽을 AI 이슈 선택")} renderPreview={item => <>
      <span className="cp-reader-item-heading"><strong>{tNode(item.title)}</strong></span><span className="cp-reader-excerpt" lang={getLanguage()}>{tNode(item.summary)}</span><span className="cp-reader-item-meta"><span className="cp-identity">{tNode(t(issueCategories[item.category]))}</span><span>{tNode(time(item.updatedAt))}{" " + t("· 출처") + " "}{tNode(item.reports.length)}{t("개")}</span></span>
    </>} renderDetail={item => <IssueDetail item={item}/>}/></div> : feed && !busy ? <div className="cp-stage cp-empty"><h2>{tNode(feed.summaryFailed || feed.groupingFailed ? t("아직 정리를 마친 이슈가 없어요.") : t("지금 표시할 AI 이슈가 없어요."))}</h2><p>{t("아래에서 수집 상태를 확인하거나 새로고침해주세요.")}</p></div> : !feed && error ? <div className="cp-empty"><h2>{t("아직 불러온 이슈가 없어요.")}</h2><p>{t("다시 확인을 누르면 자료를 가져와요.")}</p></div> : null)}
    {tNode(feed && <details className="models-sources"><summary>{t("수집 출처·선별 기준")}</summary><p>{t("AI가 최근 7일의 기사와 커뮤니티 정리에서 실험·기록·사고·논쟁·연구 발견을 선별하고, 같은 사건의 보도를 묶어 최대 18개 이슈로 보여줘요. 단순 모델 출시와 일반 홍보는 제외해요. 표시 순서는 까치의 선별 기준이며 실제 조회 수나 여론 순위가 아니에요.")}</p><ul>{tNode(feed.sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{tNode(source.name)}</a><span>{tNode(t(statusNames[source.status]))}{" " + t("· 후보") + " "}{tNode(source.count)}{t("건")}{tNode(source.checkedAt ? ` · ${time(source.checkedAt)}` : '')}</span></li>))}</ul><p>{tNode(feed.candidateCount)}{t("개 후보 확인")}{tNode(feed.curatedAt ? t(" · {0} 정리", time(feed.curatedAt)) : '')}{t(". 서버가 켜져 있으면 15분마다 수집해요. 요약과 대화 포인트는 AI가 수집 자료를 바탕으로 작성하며, 보도·커뮤니티 설명과 독립 검증을 구분해 읽어주세요. 기사 날짜는 실제 사건이 일어난 시점과 다를 수 있어요.")}</p></details>)}
  </section>;
}
export function IssueDetail({ item }: {
    item: AiIssue;
}) {
    const highlight = (text: string) => <HighlightedText text={text} emphasis={item.emphasis}/>;
    return <article className="cp-detail cp-issue-detail" data-issue={item.id}>
    <header className="cp-detail-title"><div><span className="cp-identity">{tNode(t(issueCategories[item.category]))}{" " + t("· 출처") + " "}{tNode(item.reports.length)}{t("개")}</span><h2>{tNode(item.title)}</h2><p className="cp-model-event">{t("기사 게시") + " "}{tNode(time(item.publishedAt))}{tNode(item.updatedAt !== item.publishedAt && t(" · 최신 보도 {0}", time(item.updatedAt)))}</p></div></header>
    <section className="cp-prose"><h3>{t("무슨 일이 있었나요?")}</h3><p lang={getLanguage()}>{tNode(highlight(item.summary))}</p><EmphasisNote emphasis={item.emphasis}/></section>
    <RepresentativeImageView item={item} title={item.title}/>
    <section className="cp-prose"><h3>{t("대화 포인트")}</h3><p lang={getLanguage()}>{tNode(highlight(item.talkingPoint))}</p></section>
    {tNode((item.caveats.length > 0 || item.reports.some(report => report.coverage === 'feed')) && <section className="cp-prose"><h3>{t("알아둘 조건")}</h3>{tNode(item.caveats.length > 1 ? <ul>{tNode(item.caveats.map(text => <li key={text}>{tNode(highlight(text))}</li>))}</ul> : item.caveats[0] ? <p>{tNode(highlight(item.caveats[0]))}</p> : null)}{tNode(item.reports.some(report => report.coverage === 'feed') && <p className="cp-issue-coverage">{t("일부 출처는 공개 RSS 요약을 바탕으로 정리했어요. 전문의 추가 조건은 원문에서 확인할 수 있어요.")}</p>)}</section>)}
    <section className="cp-model-evidence"><h3>{t("보도·커뮤니티 출처")}</h3><ul>{tNode(item.reports.map(report => <li key={report.id}><div className="cp-identity"><strong>{tNode(report.sourceName)}</strong><span>{tNode(time(report.publishedAt))} · {tNode(report.source === 'geeknews' ? t("커뮤니티 정리") : t("보도"))} · {tNode(report.coverage === 'article' ? t("기사 본문 확인") : t("RSS 요약 확인"))}</span></div><a href={report.url} target="_blank" rel="noreferrer">{tNode(report.title)}</a>{tNode(item.reports.length > 1 && <><p className="cp-issue-report-summary">{tNode(report.summary)}</p>{tNode(report.caveat && <p className="cp-issue-report-caveat">{tNode(report.caveat)}</p>)}</>)}</li>))}</ul></section>
  </article>;
}
