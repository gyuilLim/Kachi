import { t, tNode, localeCode, getLanguage, apiUrl } from '@/lib/i18n/ui';
import RepresentativeImageView from './representative-image';
import { useEffect, useRef, useState } from 'react';
import { CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import ReadingLayout from './reading-layout';
import HighlightedText, { EmphasisNote } from './highlighted-text';
import { modelEventLabels, type ModelNews, type ModelsFeed } from '@/lib/models/types';
const makers: Record<string, string> = { openai: 'OpenAI', anthropic: 'Anthropic', google: 'Google', qwen: 'Qwen', deepseek: 'DeepSeek', mistral: 'Mistral', mistralai: 'Mistral AI', moonshot: 'Moonshot AI', zai: 'Z.ai', meta: 'Meta' };
const sourceNames: Record<string, string> = { openrouter: 'OpenRouter', opper: 'Opper', openai: 'OpenAI', google: 'Google', anthropic: 'Anthropic' };
const statusNames = { ok: '수집 완료', empty: '등록 자료 없음', failed: '연결 실패', stale: '이전 자료 유지', pending: '확인 대기' };
const time = (value: string) => new Date(value).toLocaleString(localeCode(), { timeZone: 'Asia/Seoul', month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const day = (value: string) => new Date(value).toLocaleDateString(localeCode(), { timeZone: 'Asia/Seoul', year: 'numeric', month: 'short', day: 'numeric' });
export default function ModelsBriefing() {
    const [feed, setFeed] = useState<ModelsFeed | null>(null);
    const [error, setError] = useState('');
    const [refreshing, setRefreshing] = useState(false);
    const [actionError, setActionError] = useState('');
    const [revision, setRevision] = useState(0);
    const mounted = useRef(true);
    const generation = useRef(0);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; generation.current++; }; }, []);
    useEffect(() => {
        let disposed = false;
        let timer: ReturnType<typeof setTimeout>;
        async function load() {
            const version = ++generation.current;
            try {
                const response = await fetch(apiUrl('/api/models'), { cache: 'no-store' });
                const next = await response.json() as ModelsFeed & {
                    error?: string;
                };
                if (!response.ok)
                    throw new Error(next.error || t("모델 소식을 불러오지 못했어요."));
                if (!disposed && version === generation.current) {
                    setFeed(next);
                    setError('');
                }
                if (!disposed)
                    timer = setTimeout(() => {
                        if (!document.hidden)
                            void load();
                    }, next.collecting || next.summaryPending || next.highlightPending || next.imagePending || next.localizationPending ? 3000 : 60000);
            }
            catch (e) {
                if (!disposed && version === generation.current)
                    setError(e instanceof Error ? e.message : t("모델 소식을 확인하지 못했어요."));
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
        return () => { disposed = true; clearTimeout(timer); document.removeEventListener('visibilitychange', visible); };
    }, [revision]);
    async function refresh() {
        generation.current++;
        setRefreshing(true);
        setActionError('');
        try {
            const response = await fetch(apiUrl('/api/models'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' });
            const next = await response.json() as ModelsFeed & {
                error?: string;
            };
            if (!response.ok)
                throw new Error(next.error || t("모델 소식을 갱신하지 못했어요."));
            if (mounted.current)
                setFeed(next);
        }
        catch (e) {
            if (mounted.current)
                setActionError(e instanceof Error ? e.message : t("새로고침하지 못했어요."));
        }
        finally {
            if (mounted.current) {
                setRefreshing(false);
                setRevision(n => n + 1);
            }
        }
    }
    return <section className="reading-workspace" aria-labelledby="models-heading">
    <header className="cp-heading"><div><h1 id="models-heading">{t('Model Updates')}</h1></div><button className="cp-button" onClick={() => void refresh()} disabled={refreshing || feed?.collecting} aria-label={t("Model Updates 새로고침")}><RefreshCw size={16} className={refreshing || feed?.collecting ? 'spin' : ''}/><span>{tNode(feed?.collecting ? t("수집 중") : t("새로고침"))}</span></button></header>
    <div className="cp-toolbar cp-model-toolbar"><strong>{t("최근 30일")}</strong><p className="cp-feed-meta"><strong>{tNode(feed ? t("{0}개 모델·발표", feed.items.length) : '')}</strong><span>{tNode(feed?.fetchedAt ? t("{0} 자료 확인", time(feed.fetchedAt)) : t("출처를 확인하고 있어요."))}</span></p></div>
    {tNode((error || actionError || feed?.sources.some(s => s.status === 'failed' || s.status === 'stale')) && <div className="cp-message" role="alert"><CircleAlert size={17}/><p>{tNode(actionError || error || t("일부 출처를 확인하지 못했어요. 수집 상태와 이전 자료를 함께 표시해요."))}</p><button className="cp-button" onClick={() => void refresh()} disabled={refreshing || feed?.collecting}>{t("다시 확인")}</button></div>)}
    {tNode((feed?.collecting || !!feed?.summaryPending) && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{tNode(feed?.collecting ? t("공식 발표와 모델 등록 정보를 모으고 있어요.") : t("{0}개 항목을 한국어로 정리하고 있어요. 완료되면 자동으로 반영돼요.", feed?.summaryPending))}</p>)}
    {tNode(!feed && !error && <div className="cp-skeleton" role="status"><span className="sr-only">{t("새 모델 소식을 불러오고 있어요.")}</span>{tNode([0, 1, 2].map(value => <div key={value} aria-hidden="true"><span /><span /></div>))}</div>)}
    {tNode(!feed && error && <div className="cp-empty"><h2>{t("아직 불러온 소식이 없어요.")}</h2><p>{t("다시 확인을 누르면 모델 소식을 가져와요.")}</p></div>)}
    {tNode(feed && <div className="cp-stage">{tNode(feed.items.length ? <ReadingLayout historyKey="models" saveFor={item => ({ kind: 'models', item })} imageFor={item => item} items={feed.items} itemKey={item => item.id} label={t("읽을 모델 소식 선택")} renderPreview={item => <ModelPreview item={item}/>} renderDetail={item => <ModelDetail item={item}/>}/> : <div className="cp-empty"><h2>{tNode(feed.collecting ? t("새 모델 소식을 모으고 있어요.") : t("아직 표시할 모델 소식이 없어요."))}</h2><p>{t("출처 수집 상태를 확인하거나 새로고침해주세요.")}</p></div>)}</div>)}
    {tNode(feed && <details className="models-sources"><summary>{t("수집 출처와 요약·강조 기준 보기")}</summary><p>{t("서버가 켜져 있으면 15분마다 확인해요. 공식 발표, 출시 추적 사이트 기록, 저장소 생성, API 등록은 서로 다른 사건이에요. 날짜가 확인되는 최근 자료를 기준으로 최대 24개 항목을 보여줘요.")}</p><ul>{tNode(feed.sources.map(source => <li key={source.id}><a href={source.url} target="_blank" rel="noreferrer">{tNode(source.name)}</a><span>{tNode(t(statusNames[source.status]))} · {tNode(source.count)}{t("건")}{tNode(source.checkedAt ? ` · ${time(source.checkedAt)}` : '')}</span></li>))}</ul><p>{t("한국어 설명은 수집 자료를 바탕으로 정리해요. 강조는 AI가 설명에 실제로 있는 핵심 구절을 고르며 내용이 바뀌면 다시 생성해요. 개발사의 성능 주장은 독립 평가와 구분하며, 비교 근거가 없으면 달라진 점을 단정하지 않아요. Artificial Analysis의 별도 API는 연결하지 않았어요.")}</p></details>)}
  </section>;
}
function headline(item: ModelNews) {
    const dated = item.evidence.filter(e => e.date).sort((a, b) => Date.parse(b.date!) - Date.parse(a.date!));
    return dated.find(e => e.kind === 'announcement') || dated[0];
}
function ModelPreview({ item }: {
    item: ModelNews;
}) {
    const event = headline(item);
    return <><span className="cp-reader-item-heading"><strong>{tNode(item.name.replace(/^(?:introducing|announcing|meet)\s+/i, ''))}</strong></span><span className="cp-reader-excerpt" lang={getLanguage()}>{tNode(item.brief?.useCase || (item.briefingStatus === 'pending' ? t("수집한 자료를 한국어로 정리하고 있어요.") : t("한국어 요약이 지연되고 있어요. 상세에서 원문을 확인할 수 있어요.")))}</span><span className="cp-reader-item-meta"><span className="cp-identity">{tNode(t(makers[item.maker.toLowerCase()]) || item.maker)}</span><span>{tNode(event ? `${t(modelEventLabels[event.kind])} · ${day(event.date!)}` : t(modelEventLabels[item.evidence[0]?.kind]) || t("등록 정보"))}</span></span></>;
}
export function ModelDetail({ item, snapshot = false }: {
    item: ModelNews;
    snapshot?: boolean;
}) {
    const event = headline(item);
    const brief = item.brief;
    const text = (value: string) => <HighlightedText text={value} emphasis={item.emphasis}/>;
    return <div className="cp-detail cp-model-detail" data-model={item.id}>
    <header className="cp-detail-title"><div><span className="cp-identity">{tNode(t(makers[item.maker.toLowerCase()]) || item.maker)}</span><h2>{tNode(item.name.replace(/^(?:introducing|announcing|meet)\s+/i, ''))}</h2><p className="cp-model-event">{tNode(event ? <>{tNode(t(modelEventLabels[event.kind]))} · {tNode(event.dateLabel)} · <time dateTime={event.date!}>{tNode(day(event.date!))}</time></> : t("날짜 미확인"))}</p></div></header>
    {tNode(brief ? <section className="cp-prose"><h3>{t("어떤 모델인가요?")}</h3><p lang={getLanguage()}>{tNode(text(brief.summary))}</p><EmphasisNote emphasis={item.emphasis}/></section> : <p className="cp-prose">{tNode(snapshot ? t("저장할 때 한국어 설명이 준비되지 않았어요. 아래 출처에서 원문을 확인할 수 있어요.") : item.briefingStatus === 'pending' ? t("수집 자료를 한국어로 정리하고 있어요. 완료되면 이 화면에 반영돼요.") : t("한국어 요약이 지연되고 있어요. 아래 출처에서 원문을 확인할 수 있어요."))}</p>)}
    <RepresentativeImageView item={item} title={item.name}/>
    {tNode(brief && <><section className="cp-prose"><h3>{t("이럴 때 써요")}</h3><p lang={getLanguage()}>{tNode(text(brief.useCase))}</p></section><section className="cp-prose"><h3>{t("달라진 점")}</h3><p>{tNode(brief.changes ? text(brief.changes) : t("이전 모델과의 차이를 확인할 만한 비교 자료는 아직 부족해요."))}</p></section>{tNode(brief.caveat && <section className="cp-prose"><h3>{t("읽기 전에 확인해요")}</h3><p>{tNode(text(brief.caveat))}</p></section>)}</>)}
    {tNode((item.context !== null || item.inputPrice !== null || item.outputPrice !== null || item.license) && <dl className="cp-facts">
      {tNode(item.context !== null && <div><dt>{t("OpenRouter 컨텍스트")}</dt><dd>{tNode(item.context.toLocaleString(localeCode()))}{" " + t("토큰")}</dd></div>)}
      {tNode((item.inputPrice !== null || item.outputPrice !== null) && <div><dt>{t("OpenRouter 가격 · 100만 토큰")}</dt><dd>{t("입력") + " "}{tNode(item.inputPrice !== null ? `$${item.inputPrice}` : t("미제공"))}{" " + t("/ 출력") + " "}{tNode(item.outputPrice !== null ? `$${item.outputPrice}` : t("미제공"))}</dd></div>)}
      {tNode(item.license && <div><dt>{t("저장소 라이선스 표기")}</dt><dd>{tNode(item.license)}</dd></div>)}
    </dl>)}
    {tNode((item.apiUrl || item.weightsUrl) && <div className="model-links">{tNode(item.apiUrl && <a className="cp-button" href={item.apiUrl} target="_blank" rel="noreferrer">{t("API 등록 정보")}</a>)}{tNode(item.weightsUrl && <a className="cp-button" href={item.weightsUrl} target="_blank" rel="noreferrer">{t("모델 저장소")}</a>)}</div>)}
    <section className="cp-model-evidence"><h3>{t("출처·날짜 확인 ·") + " "}{tNode(item.evidence.length)}{t("건")}</h3><ul>{tNode(item.evidence.map(evidence => <li key={evidence.id}><div className="cp-identity"><strong>{tNode(t(modelEventLabels[evidence.kind]))}</strong><span>{tNode(t(sourceNames[evidence.source]) || evidence.source.replace('hf:', 'Hugging Face · '))} · {tNode(evidence.date ? day(evidence.date) : t("날짜 미확인"))}</span></div><a href={evidence.url} target="_blank" rel="noreferrer">{tNode(evidence.title)}</a><span className="cp-evidence-date">{tNode(evidence.dateLabel)}{tNode(brief?.sourceIds.includes(evidence.id) && t(" · 한국어 요약 근거"))}</span></li>))}</ul><p>{t("까치 최초 확인:") + " "}{tNode(time(item.firstSeenAt))}{t(". 위 날짜는 출처에 기록된 날짜이며, 실제 공개 시점과 다를 수 있어요.")}</p></section>
  </div>;
}
