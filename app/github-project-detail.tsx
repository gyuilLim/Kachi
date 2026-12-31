import { t, tNode, localeCode, getLanguage } from '@/lib/i18n/ui';
import RepresentativeImageView from './representative-image';
import { ChevronDown, Star } from 'lucide-react';
import type { TrendingPeriod, TrendingProject } from '@/lib/github/types';
import ProjectResearch from './project-research';
import HighlightedText, { EmphasisNote } from './highlighted-text';
export const periods = { daily: '오늘', weekly: '이번 주' } as const;
export const count = (value: number | null) => value === null ? t("미제공") : value.toLocaleString(localeCode());
export const checkedTime = (value: string) => new Date(value).toLocaleString(localeCode(), { timeZone: 'Asia/Seoul', month: 'long', day: 'numeric', hour: '2-digit', minute: '2-digit' });
export function Identity({ project }: {
    project: TrendingProject;
}) {
    return <span className="cp-identity"><span>{tNode(project.owner)}</span>{tNode(project.language && <span>{tNode(project.language)}</span>)}</span>;
}
export function TranslationState({ project }: {
    project: TrendingProject;
}) {
    if (!project.summary.translationStatus)
        return null;
    return <p className="cp-translation">{tNode(project.summary.translationStatus === 'pending' ? t("한국어로 번역하고 있어요.") : t("번역이 지연되고 있어요. 원문을 확인하거나 새로고침해주세요."))}</p>;
}
function ReadmeState({ project }: {
    project: TrendingProject;
}) {
    const status = project.summary.readmeStatus;
    if (status === 'pending')
        return <p className="cp-translation" role="status">{tNode(project.summary.readme ? t("README 변경 내용을 확인하고 있어요. 이전 설명을 먼저 표시해요.") : t("README를 읽고 실제 기능과 사용법을 정리하고 있어요."))}</p>;
    if (status === 'failed')
        return <p className="cp-translation">{t("README 설명 정리가 지연되고 있어요. 확인된 소개를 먼저 표시해요.")}</p>;
    if (status === 'insufficient')
        return <p className="cp-translation">{t("확인한 README에 기능·사용법 자료가 부족해 상세 설명을 만들지 못했어요.")}</p>;
    return null;
}
export function ProjectDetail({ project, period, showResearch = true, snapshot = false }: {
    project: TrendingProject;
    period: TrendingPeriod;
    showResearch?: boolean;
    snapshot?: boolean;
}) {
    const summary = project.summary;
    const details = summary.readme;
    const citations = (ids: string[]) => <span className="news-citations">{tNode(ids.map(id => { const index = details?.sources.findIndex(s => s.id === id) ?? -1; const source = details?.sources[index]; return source ? <a key={id} href={source.url} target="_blank" rel="noreferrer" aria-label={t("README 근거 {0}", index + 1)}>[{tNode(index + 1)}]</a> : null; }))}</span>;
    const prose = (claim: NonNullable<typeof details>['features'][number]) => <><HighlightedText text={claim.text} emphasis={project.emphasis}/>{tNode(citations(claim.sourceIds))}</>;
    return <div className="cp-detail" data-detail={project.fullName}>
    <div className="cp-detail-title"><div><Identity project={project}/><h2>{tNode(project.name)}</h2></div><a className="cp-button" href={project.url} target="_blank" rel="noreferrer">{t("GitHub에서 보기")}</a></div>
    <section className="cp-prose"><h3>{t("어떤 프로젝트인가요?")}</h3><p lang={getLanguage()}><HighlightedText text={summary.text} emphasis={project.emphasis}/>{tNode(details?.overview && citations(details.overview.sourceIds))}</p><EmphasisNote emphasis={project.emphasis}/>{tNode(!snapshot && <><TranslationState project={project}/><ReadmeState project={project}/></>)}</section>
    <RepresentativeImageView item={project} title={project.name}/>
    {tNode(summary.useCase && <section className="cp-prose"><h3>{t("이럴 때 써요")}</h3><p>{tNode(details?.useCase ? prose(details.useCase) : <HighlightedText text={summary.useCase} emphasis={project.emphasis}/>)}</p></section>)}
    {tNode(summary.points.length > 0 && <section className="cp-prose"><h3>{t("주요 기능")}</h3><ul>{tNode(details ? details.features.map((claim, i) => <li key={i}>{tNode(prose(claim))}</li>) : summary.points.map(point => <li key={point}><HighlightedText text={point} emphasis={project.emphasis}/></li>))}</ul></section>)}
    {tNode(details?.workflow && <section className="cp-prose"><h3>{t("어떻게 사용하나요?")}</h3><p>{tNode(prose(details.workflow))}</p></section>)}
    {tNode(!!details?.examples.length && <section className="cp-prose"><h3>{t("활용 예시")}</h3><ul>{tNode(details.examples.map((claim, i) => <li key={i}>{tNode(prose(claim))}</li>))}</ul></section>)}
    {tNode(details && <section className="cp-prose"><h3>{t("필요 조건")}</h3>{tNode(details.requirements.length ? <ul>{tNode(details.requirements.map((claim, i) => <li key={i}>{tNode(prose(claim))}</li>))}</ul> : <p>{t("확인한 README 자료에서 구체적인 실행 환경·계정 요건을 확인하지 못했어요.")}</p>)}</section>)}
    {tNode(!!details?.caveats.length && <section className="cp-prose"><h3>{t("알아둘 점")}</h3><ul>{tNode(details.caveats.map((claim, i) => <li key={i}>{tNode(prose(claim))}</li>))}</ul></section>)}
    {tNode(!details && summary.translation && summary.translation.text !== summary.text && <section className="cp-prose"><h3>{t("소개 전문 번역")}</h3><p lang={getLanguage()}><HighlightedText text={summary.translation.text} emphasis={project.emphasis}/></p></section>)}
    <dl className="cp-facts"><div><dt>{tNode(t(periods[period]))}{" " + t("늘어난 별")}</dt><dd>{tNode(project.starsGained === null ? t("집계 미제공") : `+${count(project.starsGained)}`)}</dd></div><div><dt>{t("전체 별")}</dt><dd><Star size={14} aria-hidden="true"/>{tNode(count(project.stars))}</dd></div><div><dt>{t("Trending 순위")}</dt><dd>{tNode(project.rank)}{t("위")}</dd></div>{tNode(project.forks !== null && <div><dt>{t("포크")}</dt><dd>{tNode(count(project.forks))}</dd></div>)}</dl>
    <div className="cp-detail-source"><span>{tNode(details ? t("{0} README 기반 정리 · {1}", checkedTime(summary.reviewedAt!), details.sha.slice(0, 7)) : summary.reviewedAt ? t("{0} README 검토", summary.reviewedAt) : summary.translation ? t("{0} 소개 번역", summary.translation.translatedAt.slice(0, 10)) : t("작성자의 소개 · 한국어 정리 대기"))}</span><a href={summary.sourceUrl} target="_blank" rel="noreferrer">{t("README 확인")}</a></div>
    {tNode(details?.truncated && <p className="cp-translation">{t("README의 주요 문단을 발췌해 정리했어요. 추가 세부 사항은 원문에서 확인할 수 있어요.")}</p>)}
    {tNode(project.description && <details className="cp-original"><summary>{t("원문 소개 보기")}<ChevronDown size={14} aria-hidden="true"/></summary><p lang="und">{tNode(project.description)}</p></details>)}
    {tNode(showResearch && <ProjectResearch repo={project.fullName}/>)}
  </div>;
}
