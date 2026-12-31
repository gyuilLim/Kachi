import { t, tNode, getLanguage } from '@/lib/i18n/ui';
import { useEffect, useState } from 'react';
import { readerFilter } from '@/lib/reading/history';
import { ChevronDown, CircleAlert, LoaderCircle, RefreshCw } from 'lucide-react';
import type { TrendingPeriod } from '@/lib/github/types';
import { checkedTime, count, Identity, periods, ProjectDetail } from './github-project-detail';
import { useGithubFeed } from './use-github-feed';
import ReadingLayout from './reading-layout';
export default function GithubBriefing() {
    const currentPeriod = () => readerFilter(window.history.state, window.location.pathname + window.location.search, 'github', ['daily', 'weekly'] as const, 'daily');
    const [period, setPeriod] = useState<TrendingPeriod>(currentPeriod);
    useEffect(() => {
        const back = () => {
            if (window.location.pathname === '/')
                setPeriod(currentPeriod());
        };
        window.addEventListener('popstate', back);
        return () => window.removeEventListener('popstate', back);
    }, []);
    const { feed, loading, error, notice, load } = useGithubFeed(period);
    return <section className="reading-workspace" aria-labelledby="github-heading">
    <header className="cp-heading"><div><h1 id="github-heading">GitHub Trending</h1></div><button className="cp-button" onClick={() => void load(true)} disabled={loading} aria-label={t("GitHub Trending 새로고침")}><RefreshCw size={16} className={loading ? 'spin' : ''}/><span>{tNode(loading ? t("확인 중") : t("새로고침"))}</span></button></header>
    <div className="cp-toolbar"><div className="cp-period" role="group" aria-label={t("인기 프로젝트 집계 기간")}>{tNode((['daily', 'weekly'] as const).map(value => <button key={value} aria-pressed={period === value} onClick={() => setPeriod(value)}>{tNode(t(periods[value]))}</button>))}</div><p className="cp-feed-meta">{tNode(feed && <><strong>{tNode(feed.projects.length)}{t("개 프로젝트")}</strong><span><time dateTime={feed.fetchedAt}>{tNode(checkedTime(feed.fetchedAt))}</time>{" " + (getLanguage() === 'en' ? 'checked' : t("확인"))}</span></>)}</p></div>
    {tNode((error || feed?.warning) && <div className="cp-message" role="alert"><CircleAlert size={18}/><p>{tNode(error || feed?.warning)}{tNode(error && feed && t(" 마지막으로 확인한 목록을 표시해요."))}</p><button className="cp-button" disabled={loading} onClick={() => void load()}>{t("다시 확인")}</button></div>)}
    {tNode(!!feed?.translationPending && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{tNode(feed.translationPending)}{t("개 소개를 한국어로 번역 중이에요. 완료되면 자동 반영돼요.")}</p>)}
    {tNode(!!feed?.readmePending && <p className="cp-status" role="status"><LoaderCircle size={16} className="spin"/>{tNode(feed.readmePending)}{t("개 프로젝트의 README에서 기능과 사용법을 정리하고 있어요.")}</p>)}
    {tNode(loading && !feed && <div className="cp-skeleton" role="status"><span className="sr-only">{t("프로젝트 목록을 불러오고 있어요.")}</span>{tNode([0, 1, 2].map(value => <div key={value} aria-hidden="true"><span /><span /></div>))}</div>)}
    {tNode(!loading && !feed && error && <div className="cp-empty"><h2>{t("아직 불러온 목록이 없어요.")}</h2><p>{t("다시 확인을 누르면 GitHub 목록을 가져와요.")}</p></div>)}
    {tNode(feed && <div className="cp-stage" aria-busy={loading}>{tNode(feed.projects.length ? <ReadingLayout saveFor={item => ({ kind: 'github', item, period })} imageFor={item => item} key={period} historyKey={'github:' + period} items={feed.projects} itemKey={item => item.fullName} label={t("읽을 프로젝트 선택")} renderDetail={project => <ProjectDetail project={project} period={period}/>} renderPreview={item => <>
      <span className="cp-reader-item-heading"><span className="cp-rank" aria-label={t("Trending {0}위", item.rank)}>{tNode(String(item.rank).padStart(2, '0'))}</span><strong>{tNode(item.name)}</strong></span>
      <span className="cp-reader-excerpt" lang={getLanguage()}>{tNode(item.summary.shortText || item.summary.text)}</span>
      <span className="cp-reader-item-meta"><Identity project={item}/><span>{tNode(t(periods[period]))} {tNode(item.starsGained === null ? t("별 미제공") : `+${count(item.starsGained)}`)}</span></span>
    </>}/> : <div className="cp-empty"><h2>{t("아직 표시할 프로젝트가 없어요.")}</h2><p>{t("새로고침하면 GitHub 목록을 다시 확인해요.")}</p></div>)}</div>)}
    {tNode(feed && <footer className="cp-footer"><p>{t("GitHub Trending 순서와 확인 시점의 별 수예요.")}</p><a href={feed.sourceUrl} target="_blank" rel="noreferrer">{t("GitHub Trending 원문")}</a><details><summary>{t("요약·번역·강조 기준")}<ChevronDown size={14}/></summary><p>{t("새 프로젝트의 README를 읽고 기능·사용 방식·활용 예시·필요 조건을 한국어로 정리해요. README는 기본 1시간 간격으로 다시 확인하고 내용이 바뀌면 설명을 갱신해요. 원문과 정리 시각을 상세에 표시해요. 강조는 AI가 설명에 실제로 있는 핵심 기능·용도 구절을 골라 표시하며, 내용이 바뀌면 다시 생성해요. 인기도가 품질을 뜻하지는 않아요. 최근 반응 조사는 버튼을 눌렀을 때 시작해요.")}</p></details></footer>)}
    <p className="cp-status" role="status">{tNode(notice)}</p>
  </section>;
}
