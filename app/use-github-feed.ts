import { t, apiUrl } from '@/lib/i18n/ui';
import { useCallback, useEffect, useRef, useState } from 'react';
import type { GithubFeed, TrendingPeriod } from '@/lib/github/types';
export function useGithubFeed(period: TrendingPeriod) {
    const [feed, setFeed] = useState<GithubFeed | null>(null);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState('');
    const [notice, setNotice] = useState('');
    const mounted = useRef(true);
    const controller = useRef<AbortController | null>(null);
    const foreground = useRef(false);
    const selectedPeriod = useRef(period);
    selectedPeriod.current = period;
    const load = useCallback(async (refresh = false, quiet = false) => {
        if (quiet && (foreground.current || controller.current !== null))
            return;
        controller.current?.abort();
        const request = new AbortController();
        controller.current = request;
        const requestedPeriod = selectedPeriod.current;
        if (!quiet) {
            foreground.current = true;
            setLoading(true);
            setError('');
            setNotice('');
        }
        try {
            const response = await fetch(apiUrl(refresh ? '/api/github' : `/api/github?period=${requestedPeriod}`), {
                cache: 'no-store', signal: request.signal,
                ...(refresh ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ period: requestedPeriod }) } : {}),
            });
            const result = await response.json() as GithubFeed & {
                error?: string;
            };
            if (!response.ok)
                throw new Error(result.error || t("프로젝트 목록을 가져오지 못했어요."));
            if (mounted.current && !request.signal.aborted && selectedPeriod.current === requestedPeriod) {
                setFeed(result);
                setError('');
                if (refresh && !result.stale)
                    setNotice(t("GitHub 목록을 확인했어요."));
            }
        }
        catch (e) {
            if (mounted.current && !request.signal.aborted)
                setError(e instanceof Error ? e.message : t("GitHub에 연결하지 못했어요."));
        }
        finally {
            if (controller.current === request) {
                controller.current = null;
                foreground.current = false;
                if (mounted.current)
                    setLoading(false);
            }
        }
    }, []);
    useEffect(() => {
        mounted.current = true;
        void load();
        return () => { mounted.current = false; controller.current?.abort(); };
    }, [load, period]);
    const current = feed?.period === period ? feed : null;
    useEffect(() => {
        if (!current)
            return;
        const update = () => { if (!document.hidden)
            void load(false, true); };
        const timer = setInterval(update, current.translationPending || current.readmePending || current.highlightPending || current.imagePending || current.localizationPending ? 3000 : 60000);
        document.addEventListener('visibilitychange', update);
        return () => { clearInterval(timer); document.removeEventListener('visibilitychange', update); };
    }, [current, load]);
    return { feed: current, loading, error, notice, load };
}
