'use client';
import {useStatus, SettingsButton} from './ai-settings';
import {Demo, savedDemo} from './demo';
import type {Status} from '@/lib/ai/providers';
import { t, tNode } from '@/lib/i18n/ui';
import { useEffect, useState } from 'react';
import { Bird, GitFork as Github, Globe2, Newspaper, Sparkles, Star, SlidersHorizontal, BellPlus } from 'lucide-react';
import SavedBriefing from './saved-briefing';
import { SavedProvider, useSaved } from './saved-context';
import GithubBriefing from './github-briefing';
import ModelsBriefing from './models-briefing';
import IssuesBriefing from './issues-briefing';
import NewsBriefing from './news-briefing';
import TopicsBriefing from './topics-briefing';
import ReposBriefing from './repos-briefing';
import { LanguageControl, LanguageProvider, useLanguage } from './i18n-context';
const paths = { github: '/', models: '/models', issues: '/issues', news: '/news', topics: '/topics', repos: '/repos', saved: '/saved' } as const;
const titles = { github: 'GitHub Trending', models: 'Model Updates', issues: 'AI Briefing', news: 'News Briefing', topics: '관심 분야', repos: '관심 저장소', saved: '스크랩' } as const;
type View = keyof typeof paths;
const currentView = (): View => (Object.keys(paths) as View[]).find(view => paths[view] === window.location.pathname) || 'github';
export default function Dashboard() {
    return <LanguageProvider><LocalizedDashboard /></LanguageProvider>;
}
function LocalizedDashboard() {
    const { language } = useLanguage();
    const {status,error}=useStatus();
    if (!status) return error ? <button onClick={()=>location.reload()}>{t('다시 확인')}</button> : null;
    return <SavedProvider key={language} demo={status.demo}><DashboardContent status={status}/></SavedProvider>;
}
function DashboardContent({status}:{status:Status}) {
    const [ids,update]=useState(savedDemo);
    const saved = useSaved();
    const count=status.demo?ids.length:saved.items.length;
    const [view, setView] = useState<View>(currentView);
    useEffect(() => {
        const back = () => setView(currentView());
        window.addEventListener('popstate', back);
        return () => window.removeEventListener('popstate', back);
    }, []);
    useEffect(() => { document.title = t("{0} · 까치", titles[view]); }, [view]);
    function navigate(next: View, event: React.MouseEvent<HTMLAnchorElement>) {
        if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0)
            return;
        event.preventDefault();
        window.history.pushState(null, '', paths[next]);
        window.dispatchEvent(new PopStateEvent('popstate', { state: window.history.state }));
        setView(next);
        window.scrollTo(0, 0);
    }
    return <div className="app-shell simple-shell reading-mode">
    <a className="skip-to-content" href="#main">{t("본문으로 건너뛰기")}</a>
    <header className="simple-header">
      <a className="simple-brand" href="/" onClick={event => navigate('github', event)} aria-label={t("까치 홈")}><span className="brand-mark"><Bird size={19}/></span><span>{t("까치")}</span></a>
      <nav aria-label={t("주 메뉴")}>
        <a href="/" onClick={event => navigate('github', event)} aria-current={view === 'github' ? 'page' : undefined}><Github size={16}/><span>GitHub Trending</span></a>
        <a href="/models" onClick={event => navigate('models', event)} aria-current={view === 'models' ? 'page' : undefined}><Sparkles size={16}/><span>{t('Model Updates')}</span></a>
        <a href="/issues" onClick={event => navigate('issues', event)} aria-current={view === 'issues' ? 'page' : undefined}><Newspaper size={16}/><span>{t('AI Briefing')}</span></a>
        <a href="/news" onClick={event => navigate('news', event)} aria-current={view === 'news' ? 'page' : undefined}><Globe2 size={16}/><span>{t('News Briefing')}</span></a>
        <a href="/topics" onClick={event => navigate('topics', event)} aria-current={view === 'topics' ? 'page' : undefined}><SlidersHorizontal size={16}/><span>{t('관심 분야')}</span></a>
        <a href="/repos" onClick={event => navigate('repos', event)} aria-current={view === 'repos' ? 'page' : undefined}><BellPlus size={16}/><span>{t('관심 저장소')}</span></a>

      </nav>
      <LanguageControl />
      <SettingsButton status={status}/>
      <a className="cp-saved-link" href="/saved" onClick={event => navigate('saved', event)} aria-current={view === 'saved' ? 'page' : undefined} aria-label={t("스크랩{0}", (saved.ready||status.demo) ? t(" {0}개", count) : '')}><Star size={17} aria-hidden="true"/><span>{t("스크랩")}</span>{tNode(count > 0 && <small>{tNode(count)}</small>)}</a>
    </header>
    <main id="main" className="main-content" tabIndex={-1}>
      {status.demo && !['remote','ports'].includes(view) ? <Demo status={status} view={view} label={titles[view]} ids={ids} update={update}/> : tNode(view === 'saved' ? <SavedBriefing /> : view === 'models' ? <ModelsBriefing /> : view === 'issues' ? <IssuesBriefing /> : view === 'news' ? <NewsBriefing /> : view === 'topics' ? <TopicsBriefing /> : view === 'repos' ? <ReposBriefing /> : <GithubBriefing />)}
    </main>
  </div>;
}
