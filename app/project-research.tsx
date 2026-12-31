import { t, tNode, localeCode, getLanguage } from '@/lib/i18n/ui';
import { ArrowUpRight, Check, LoaderCircle, Search } from 'lucide-react';
import { activeStatuses, coverageLabels, sourceLabels, type ResearchClaim, type ResearchResult, type ResearchRun } from '@/lib/research/types';
import { useResearchAgent } from './use-research-agent';
const date = (value: string) => new Date(value).toLocaleString(localeCode(), { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' });
const kinds = { official: '공식 자료', firsthand: '직접 사용한 경험', discussion: '토론', promotion: '작성자 소개', unknown: '유형 미확인' };
export default function ProjectResearch({ repo }: {
    repo: string;
}) {
    const { state, connection, error, busy, loading, act, reconnect } = useResearchAgent(repo);
    const run = state?.run;
    const active = !!run && activeStatuses.has(run.status);
    const translated = getLanguage() !== 'en' || state?.localization?.status === 'completed';
    const result = translated ? run?.result : null;
    return <section className="project-research" aria-label={t("{0} 최근 반응 조사", repo)}>
    <div className="research-heading"><div><span className="research-eyebrow">LAST30DAYS</span><h3>{t("최근 30일, 무슨 이야기가 나왔을까?")}</h3></div>
      <button className="research-action" disabled={busy || loading || (!active && state?.available === false)} onClick={() => void act(active ? 'cancel' : 'start')}>
        {tNode(busy || active ? <LoaderCircle size={16} className="spin"/> : <Search size={16}/>)}{tNode(active ? t("조사 중지") : run ? t("다시 조사") : t("최근 반응 조사"))}
      </button>
    </div>
    {tNode(!run && <p className="research-muted">{t("최근 변화, 실제 사용 후기, 한계를 찾아 한국어로 정리해요. 첫 조사는 몇 분 걸릴 수 있어요.")}</p>)}
    {tNode(run && <ResearchSteps run={run}/>)}
    <div aria-live="polite" className="research-progress">{tNode(loading ? t("저장한 조사 확인 중…") : active ? <><LoaderCircle size={16} className="spin"/><span>{tNode(translated ? run.stage : getLanguage() === 'en' ? 'Updating research status…' : run.stage)}</span></> : run ? <span>{tNode(translated ? run.stage : getLanguage() === 'en' ? 'Updating research status…' : run.stage)} · {tNode(date(run.updatedAt))}</span> : null)}</div>
    {tNode(active && connection === 'live' && <span className="research-connection">{t("실시간 연결됨")}</span>)}
    {tNode((connection === 'reconnecting' || connection === 'offline') && <div className="research-reconnect" role="status"><span>{tNode(connection === 'reconnecting' ? t("연결을 복구하고 있어요. 조사는 서버에서 계속 진행돼요.") : t("실시간 연결이 끊겼어요. 다시 연결해 진행 상태를 확인해주세요."))}</span><button onClick={reconnect}>{t("다시 연결")}</button></div>)}
    {tNode((error || run?.error || state?.reason) && <p className="research-message" role="alert">{tNode(error || (translated ? run?.error || state?.reason : 'Research status is being translated.'))}</p>)}
    {tNode(active && result && !result.synthesis && <div className="research-live-evidence" role="status"><strong>{t("자료") + " "}{tNode(result.evidence.length)}{t("건을 찾았어요.")}</strong><p>{t("관련 내용을 골라 한국어로 정리하고 있어요.")}</p><div className="research-live-coverage">{tNode(result.coverage.filter(item => item.status !== 'not-enabled').map(item => <span key={item.source}>{tNode(t(sourceLabels[item.source]) || item.source)} · {tNode(t(coverageLabels[item.status]) || t("상태 확인 필요"))}</span>))}</div></div>)}
    {tNode(result && (!active || result.synthesis) && <>
      {tNode((active || run?.status === 'failed' || run?.status === 'cancelled') && result.synthesis && <p className="research-muted">{t("아래는 이전에 저장한 결과예요. 새 조사가 끝나면 바뀌어요.")}</p>)}
      <ResearchReport result={result}/>
    </>)}
  </section>;
}
function ResearchSteps({ run }: {
    run: ResearchRun;
}) {
    const steps = [['collecting', t("자료 찾기")], ['summarizing', t("한국어 정리")], ['verifying', t("근거 확인")]] as const;
    const active = activeStatuses.has(run.status);
    const current = steps.findIndex(([phase]) => phase === run.phase);
    return <ol className="research-steps" aria-label={t("조사 단계")}>{tNode(steps.map(([phase, label], index) => {
            const done = run.status === 'completed' || index < current;
            const live = active && run.status === 'running' && current === index;
            return <li key={phase} data-status={done ? 'done' : live ? 'active' : 'waiting'} aria-current={live ? 'step' : undefined}><span className="research-step-icon" aria-hidden="true">{tNode(done ? <Check size={14}/> : live ? <LoaderCircle size={14} className="spin"/> : index + 1)}</span><span>{tNode(label)}</span><span className="sr-only">{tNode(done ? t("완료") : live ? t("진행 중") : t("대기"))}</span></li>;
        }))}</ol>;
}
function ResearchReport({ result }: {
    result: ResearchResult;
}) {
    const synthesis = result.synthesis;
    const evidence = new Map(result.evidence.map(source => [source.id, source]));
    const sources = new Map(synthesis?.sources.map(source => [source.id, source]) ?? []);
    const relevant = synthesis ? result.evidence.filter(source => sources.has(source.id)) : result.evidence;
    function Claim({ claim }: {
        claim: ResearchClaim;
    }) {
        return <p className="research-claim">{tNode(claim.text)}<span className="research-citations">{tNode(claim.sourceIds.map((id, index) => {
                const source = evidence.get(id);
                return source ? <a key={`${id}-${index}`} href={source.url} target="_blank" rel="noreferrer" aria-label={t("{0} 근거: {1}", id, sources.get(id)?.title || source.title)}>[{tNode(id)}]</a> : null;
            }))}</span></p>;
    }
    return <div className="research-report">
    <div className="research-dateline">{tNode(date(result.generatedAt))}{" " + t("조사 · 최근") + " "}{tNode(result.windowDays)}{t("일 검색 · 날짜 없는 자료는 배경 설명으로만 사용")}</div>
    {tNode(result.warning && <p className="research-message" role="status">{tNode(result.warning)}</p>)}
    {tNode(synthesis ? <>
      <div className="research-overview"><Claim claim={synthesis.overview}/></div>
      <div className="research-sections">{tNode(([
                [t("최근 변화"), synthesis.changes, t("최근 변화를 확인할 수 있는 자료가 부족해요.")],
                [t("실제 사용 후기"), synthesis.experiences, t("직접 사용한 경험으로 확인할 수 있는 자료가 부족해요.")],
                [t("한계와 주의점"), synthesis.caveats, t("확인된 한계나 주의점 자료가 부족해요.")],
            ] as const).map(([title, claims, empty]) => <section key={title}><h4>{tNode(title)}</h4>{tNode(claims.length ? claims.map((claim, i) => <Claim key={i} claim={claim}/>) : <p className="research-muted">{tNode(empty)}</p>)}</section>))}</div>
      <div className="research-attention"><h4>{tNode(synthesis.attention.confirmed ? t("주목받는 이유 · 근거 확인") : t("주목받는 이유 · 직접 원인 미확인"))}</h4><Claim claim={synthesis.attention}/></div>
    </> : <p className="research-message">{tNode(result.evidence.length ? t("한국어 요약이 아직 없어요. 수집한 자료는 아래에서 확인할 수 있어요.") : t("이번 조사에서는 요약할 만한 자료를 찾지 못했어요. 언급이 없거나 아직 검색에 잡히지 않았을 수 있어요."))}</p>)}
    <details className="research-sources"><summary>{tNode(synthesis ? t("요약 근거") : t("수집한 원문"))} {tNode(relevant.length)}{t("건 · 수집 상태 보기")}</summary>
      <ul className="research-coverage">{tNode(result.coverage.map(item => <li key={item.source}><strong>{tNode(t(sourceLabels[item.source]) || item.source)}</strong><span>{tNode(t(coverageLabels[item.status]) || t("상태 확인 필요"))}</span></li>))}</ul>
      <ol className="research-source-list">{tNode(relevant.map(source => <li key={source.id}>
        <span className="research-source-meta">{tNode(source.id)} · {tNode(t(sourceLabels[source.source]) || source.source)} · {tNode(source.publishedAt || t("게시일 미확인"))}{tNode(sources.has(source.id) ? ` · ${t(kinds[sources.get(source.id)!.kind])}` : '')}</span>
        <a href={source.url} target="_blank" rel="noreferrer">{tNode(sources.get(source.id)?.title || source.title)}<ArrowUpRight size={14}/></a>
      </li>))}</ol>
      <p className="research-muted">{tNode(synthesis && t("검색에서 {0}건을 수집하고, 관련 자료 {1}건을 요약 근거로 사용했어요. ", result.evidence.length, relevant.length))}{t("공개 검색 결과가 전체 여론을 대표하지는 않아요. X와 YouTube는 아직 연결하지 않았어요.")}</p>
    </details>
  </div>;
}
