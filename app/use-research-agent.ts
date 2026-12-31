import { t, apiUrl, getLanguage } from '@/lib/i18n/ui';
import { useEffect, useRef, useState } from 'react';
import type { HttpAgent } from '@ag-ui/client';
import type { ResearchState } from '@/lib/research/types';
export type ResearchConnection = 'connecting' | 'live' | 'synced' | 'reconnecting' | 'offline';
export function useResearchAgent(repo: string) {
    const [state, setState] = useState<ResearchState | null>(null);
    const [connection, setConnection] = useState<ResearchConnection>('connecting');
    const [error, setError] = useState('');
    const [loading, setLoading] = useState(true);
    const [busy, setBusy] = useState(false);
    const [revision, setRevision] = useState(0);
    const agentRef = useRef<HttpAgent | null>(null);
    const generation = useRef(0);
    const mounted = useRef(true);
    useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);
    useEffect(() => {
        let disposed = false;
        let failures = 0;
        let attempt = 0;
        let timer: ReturnType<typeof setTimeout> | undefined;
        const version = ++generation.current;
        const current = () => !disposed && version === generation.current;
        async function observe() {
            if (!current())
                return;
            const ticket = ++attempt;
            const valid = () => current() && ticket === attempt;
            let terminal = false;
            setConnection(failures ? 'reconnecting' : 'connecting');
            try {
                const { HttpAgent } = await import('@ag-ui/client');
                if (!valid())
                    return;
                const agent = new HttpAgent({ url: '/api/research/agent', threadId: `research:${repo.toLowerCase()}`, debug: false });
                agentRef.current = agent;
                await agent.runAgent({ forwardedProps: { repo } }, {
                    onRunStartedEvent: () => { if (valid())
                        setConnection('live'); },
                    onStateChanged: ({ state: snapshot }) => {
                        const next = snapshot as ResearchState;
                        if (valid() && typeof next.available === 'boolean' && 'run' in next && (!next.run || next.run.repo.toLowerCase() === repo.toLowerCase())) {
                            setState(getLanguage() !== 'ko' ? { ...next, localization: { language: getLanguage(), status: 'pending' } } : next);
                            setLoading(false);
                        }
                    },
                    onRunFinishedEvent: () => { terminal = true; if (valid())
                        setConnection('synced'); },
                    onRunErrorEvent: () => { terminal = true; if (valid())
                        setConnection('synced'); },
                });
                if (!terminal)
                    throw new Error('stream-ended');
            }
            catch {
                if (!valid())
                    return;
                if (terminal) {
                    setConnection('synced');
                    return;
                }
                setLoading(false);
                failures++;
                if (failures <= 3) {
                    setConnection('reconnecting');
                    timer = setTimeout(() => void observe(), 1000 * 2 ** (failures - 1));
                }
                else
                    setConnection('offline');
            }
        }
        const visible = () => { if (!document.hidden && current()) {
            clearTimeout(timer);
            agentRef.current?.abortRun();
            void observe();
        } };
        void observe();
        document.addEventListener('visibilitychange', visible);
        return () => { disposed = true; clearTimeout(timer); agentRef.current?.abortRun(); document.removeEventListener('visibilitychange', visible); };
    }, [repo, revision]);
    useEffect(() => {
        if (getLanguage() === 'ko' || !state) return;
        const abort = new AbortController(); let timer: ReturnType<typeof setTimeout>;
        async function localized() {
            try {
                const response = await fetch(apiUrl(`/api/research?repo=${encodeURIComponent(repo)}`), { cache: 'no-store', signal: abort.signal });
                const next = await response.json() as ResearchState;
                if (!response.ok || abort.signal.aborted) return;
                setState(next);
                if (next.localization?.status === 'pending') timer = setTimeout(() => void localized(), 3000);
            } catch { /* Keep the source run status and reconnect control. */ }
        }
        void localized(); return () => { abort.abort(); clearTimeout(timer); };
    }, [repo, state?.run?.id, state?.run?.updatedAt, state?.available]);
    async function act(action: 'start' | 'cancel') {
        generation.current++;
        agentRef.current?.abortRun();
        setBusy(true);
        setError('');
        try {
            const response = await fetch(apiUrl('/api/research'), { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(action === 'cancel' ? { action, repo, runId: state?.run?.id } : { action, repo, refresh: !!state?.run }) });
            const next = await response.json() as ResearchState & {
                error?: string;
            };
            if (!response.ok)
                throw new Error(next.error || t("조사 요청을 처리하지 못했어요."));
            if (mounted.current) {
                setState(getLanguage() !== 'ko' ? { ...next, localization: { language: getLanguage(), status: 'pending' } } : next);
                setLoading(false);
            }
        }
        catch (e) {
            if (mounted.current)
                setError(e instanceof Error ? e.message : t("조사를 시작하지 못했어요."));
        }
        finally {
            if (mounted.current) {
                setBusy(false);
                setRevision(value => value + 1);
            }
        }
    }
    return { state, connection, error, loading, busy, act, reconnect: () => setRevision(value => value + 1) };
}
