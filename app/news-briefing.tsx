import { t, tNode, localeCode, getLanguage, apiUrl } from '@/lib/i18n/ui';
import RepresentativeImageView from './representative-image';
import { newsCurationMessage } from '@/lib/news/status';
import { readerFilter } from '@/lib/reading/history';
import { useEffect, useRef, useState } from 'react';
import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import { newsCategories, type NewsClaim, type NewsEvent, type NewsFeed, type NewsRegion } from '@/lib/news/types';
import ReadingLayout from './reading-layout';
import HighlightedText, { EmphasisNote } from './highlighted-text';
const time = (value: string) => new Date(value).toLocaleString(localeCode(), { timeZone: 'Asia/Seoul', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const regions = { all: '전체', korea: '한국', world: '세계' } as const;
const sourceStates = { ok: '수집 완료', empty: '최근 기사 없음', failed: '연결 실패', stale: '이전 자료 유지', pending: '확인 대기' };
const currentRegion = () => readerFilter(window.history.state, window.location.pathname + window.location.search, 'news', ['all', 'korea', 'world'] as const, 'all');
export default function NewsBriefing() {
    const [selectedRegion, setSelectedRegion] = useState<'all' | NewsRegion>(currentRegion);
    const [feed, setFeed] = useState<NewsFeed | null>(null);
    const [error, setError] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [revision, setRevision] = useState(0);
    const generation = useRef(0);
    const mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
    useEffect(() => {
        const back = () => {
            if (window.location.pathname === '/news')
                setSelectedRegion(currentRegion());
        };
        window.addEventListener('popstate', back);
        return () => window.removeEventListener('popstate', back);
    }, []);
    useEffect(() => {
        let disposed = false;
        let timer: ReturnType<typeof setTimeout>;
        const abort = new AbortController();
        async function load() {
            const request = ++generation.current;
            try {
                const response = await fetch(apiUrl('/api/news'), { cache: 'no-store', signal: abort.signal });
                const next = await response.json() as NewsFeed & {
                    error?: string;
                };
                if (!response.ok)
                    throw new Error(next.error || t("뉴스를 불러오지 못했어요."));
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
                    setError(e instanceof Error ? e.message : t("뉴스를 확인하지 못했어요."));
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
            const response = await fetch(apiUrl('/api/news'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
            const next = await response.json() as NewsFeed & {
                error?: string;
            };
            if (!response.ok)
                throw new Error(next.error || t("뉴스를 갱신하지 못했어요."));
            if (mounted.current)
                setFeed(next);
        }
        catch (e) {
            if (mounted.current)
                setError(e instanceof Error ? e.message : t("뉴스를 갱신하지 못했어요."));
        }
        finally {
            if (mounted.current) {
                setRefreshing(false);
                setRevision(value => value + 1);
            }
        }
    }
    const items = feed?.items.filter(item => selectedRegion === 'all' || item.region === selectedRegion) || [];
    const busy = !!feed && (feed.collecting || feed.curating);
    const warning = error || (feed?.curationFailed && !feed.curating ? newsCurationMessage(feed.curationError?.code) + (feed.items.length ? t(" 이전에 정리한 브리핑을 유지해요.") : '') : feed?.summaryFailed ? t("{0}개 기사를 정리하지 못했어요. 확인된 브리핑을 먼저 표시해요.", feed.summaryFailed) : feed?.sources.some(source => source.status === 'failed' || source.status === 'stale') ? t("일부 출처에 연결하지 못했어요. 이전 자료와 수집 상태를 함께 확인할 수 있어요.") : '');
    const progress = feed?.collecting ? t("한국·세계의 새 기사를 모으고 있어요.") : feed?.phase === 'selecting' ? t("주요 헤드라인을 비교해 이슈를 고르고 있어요.") : feed?.phase === 'summarizing' ? t("{0}개 기사의 내용과 주장을 한국어로 정리하고 있어요.", feed.summaryPending) : t("같은 사건의 보도와 이전 브리핑을 비교하고 있어요.");
    return <section className="reading-workspace" aria-labelledby="news-heading">
    <header className="cp-heading"><div><h1 id="news-heading">{t('News Briefing')}</h1></div><button className="cp-button" onClick={() => void refresh()} disabled={refreshing || busy} aria-label={t("News Briefing 새로고침")}><RefreshCw size={16} className={refreshing || busy ? 'spin' : ''}/><span>{tNode(feed?.collecting ? t("수집 중") : feed?.curating ? t("정리 중") : t("새로고침"))}</span></button></header>
    <div className="cp-toolbar cp-model-toolbar cp-news-toolbar"><div className="cp-period" role="group" aria-label={t("뉴스 지역")}>{tNode((['all', 'korea', 'world'] as const).map(value => <button key={value} aria-pressed={selectedRegion === value} onClick={() => setSelectedRegion(value)}>{tNode(t(regions[value]))}</button>))}</div><p className="cp-feed-meta"><strong>{tNode(feed ? t("{0}개 이슈", items.length) : '')}</strong><span>{tNode(feed?.fetchedAt ? t("{0} 자료 확인", time(feed.fetchedAt)) : t("출처 확인 중"))}</span></p></div>
    {tNode(warning && <div className="cp-message" role="alert"><CircleAlert size={17}/><p>{tNode(warning)}</p><button className="cp-button" disabled={refreshing || busy} onClick={() => void refresh()}>{t("다시 확인")}</button></div>)}
    {tNode(busy && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{tNode(progress)}</p>)}
    {tNode(!feed && !error && <div className="cp-skeleton" role="status"><span className="sr-only">{t("뉴스 브리핑을 불러오고 있어요.")}</span>{tNode([0, 1, 2].map(value => <div key={value} aria-hidden="true"><span /><span /></div>))}</div>)}
    {tNode(items.length > 0 ? <div className="cp-stage"><ReadingLayout saveFor={item => ({ kind: 'news', item })} imageFor={item => item} key={selectedRegion} historyKey={'news:' + selectedRegion} items={items} itemKey={item => item.id} label={t("읽을 뉴스 선택")} renderPreview={item => <>
      <span className="cp-reader-item-heading"><strong>{tNode(item.title)}</strong></span><span className="cp-reader-excerpt" lang={getLanguage()}>{tNode(item.summary.text)}</span><span className="cp-reader-item-meta"><span className="cp-identity">{tNode(t(regions[item.region]))} · {tNode(t(newsCategories[item.category]))}</span><span>{tNode(time(item.updatedAt))}{" " + t("· 기사") + " "}{tNode(item.reports.length)}{t("개")}</span></span>
    </>} renderDetail={item => <NewsDetail item={item}/>}/></div> : feed && !busy ? <div className="cp-stage cp-empty"><h2>{tNode(feed.curationFailed || feed.summaryFailed ? t("아직 정리를 마친 브리핑이 없어요.") : t("현재 표시할 뉴스가 없어요."))}</h2><p>{tNode(feed.curationFailed ? t("수집한 기사 후보는 {0}개예요. 위 오류를 확인한 뒤 다시 시도해주세요.", feed.candidateCount) : t("다른 지역을 선택하거나 출처 상태를 확인해주세요."))}</p></div> : !feed && error ? <div className="cp-empty"><h2>{t("아직 불러온 뉴스가 없어요.")}</h2><p>{t("다시 확인을 누르면 자료를 가져와요.")}</p></div> : null)}
    {tNode(feed && <details className="models-sources"><summary>{t("수집 출처·선별 기준")}</summary><p>{t("최근 48시간의 새 보도와 사회적 영향을 중심으로 한국·세계 이슈를 선별해요. 큰 사건은 마지막 보도에서 최대 7일까지 유지하며, 한국·세계 각각 6개를 우선해 최대 12개를 보여줘요. AI 중심 뉴스·단순 홍보·의견 기사는 제외해요.")}</p><ul>{tNode(feed.sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{tNode(source.name)}</a><span>{tNode(source.role === 'discovery' ? t("이슈 발견") : t("기사 수집"))} · {tNode(t(sourceStates[source.status]))} · {tNode(source.count)}{t("건")}{tNode(source.checkedAt ? ` · ${time(source.checkedAt)}` : '')}</span></li>))}</ul><p>{t("Google 뉴스는 후보를 찾는 단서로 사용하고 본문 요약의 근거로 인용하지 않아요. 같은 통신사 전재를 독립된 확인으로 계산하지 않으며, 표시 순서는 편집 선별 결과로 조회 수나 여론 순위가 아니에요. 문장 옆 번호에서 근거 기사를 확인할 수 있어요.")}</p><p>{tNode(feed.candidateCount)}{t("개 기사 후보 확인")}{tNode(feed.curatedAt ? t(" · {0} 정리", time(feed.curatedAt)) : '')}{t(". 서버가 켜져 있으면 15분마다 확인해요. 새로 달라진 점은 같은 사건의 이전 브리핑과 비교할 때만 표시해요. 보도 시각과 사건 발생 시각은 다를 수 있으며, 당사자 주장·잠정 수치는 원문과 함께 확인해주세요.")}</p></details>)}
  </section>;
}
export function NewsDetail({ item }: {
    item: NewsEvent;
}) {
    function Claim({ claim }: {
        claim: NewsClaim;
    }) {
        return <p lang={getLanguage()}><HighlightedText text={claim.text} emphasis={item.emphasis}/><span className="news-citations">{tNode(claim.sourceIds.map(id => {
                const index = item.reports.findIndex(report => report.id === id);
                const report = item.reports[index];
                return report ? <a key={id} href={report.url} target="_blank" rel="noreferrer" aria-label={t("{0} 근거 기사", report.publisher)}>[{tNode(index + 1)}]</a> : null;
            }))}</span></p>;
    }
    return <article className="cp-detail cp-news-detail" data-news={item.id}>
    <header className="cp-detail-title"><div><span className="cp-identity">{tNode(t(regions[item.region]))} · {tNode(t(newsCategories[item.category]))}{" " + t("· 기사") + " "}{tNode(item.reports.length)}{t("개")}</span><h2>{tNode(item.title)}</h2><p className="cp-model-event">{t("최근 보도") + " "}{tNode(time(item.updatedAt))}</p></div></header>
    <section className="cp-prose"><h3>{t("무슨 일이 있었나요?")}</h3><Claim claim={item.summary}/><EmphasisNote emphasis={item.emphasis}/></section>
    <RepresentativeImageView item={item} title={item.title}/>
    <section className="cp-prose"><h3>{t("왜 중요한가요?")}</h3><Claim claim={item.impact}/></section>
    {tNode(item.developments && <section className="cp-prose"><h3>{t("새로 달라진 점")}</h3><Claim claim={item.developments}/></section>)}
    {tNode(item.differences && <section className="cp-prose"><h3>{t("보도별 차이")}</h3><Claim claim={item.differences}/></section>)}
    {tNode(item.uncertainty && <section className="cp-prose"><h3>{t("아직 불분명한 점")}</h3><Claim claim={item.uncertainty}/></section>)}
    <section className="cp-model-evidence"><h3>{t("근거 기사 ·") + " "}{tNode(item.reports.length)}{t("개")}</h3><ol className="news-reports">{tNode(item.reports.map((report, index) => <li key={report.id}><div className="cp-identity"><strong>[{tNode(index + 1)}] {tNode(report.publisher)}</strong><span>{tNode(time(report.publishedAt))} · {tNode(report.coverage === 'article' ? t("기사 본문 확인") : t("RSS 요약 확인"))}{tNode(report.origin !== report.publisher && t(" · {0} 출처", report.origin))}</span></div><a href={report.url} target="_blank" rel="noreferrer">{tNode(report.title)}</a>{tNode(item.reports.length > 1 && <p className="cp-issue-report-summary">{tNode(report.summary)}</p>)}{tNode(report.caveat && <p className="cp-issue-report-caveat">{tNode(report.caveat)}</p>)}</li>))}</ol>{tNode(item.reports.some(report => report.coverage === 'feed') && <p>{t("일부 기사는 공개 RSS 요약을 바탕으로 정리했어요. 전문의 추가 맥락은 원문에서 확인할 수 있어요.")}</p>)}</section>
  </article>;
}
