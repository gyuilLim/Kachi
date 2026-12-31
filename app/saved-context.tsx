import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { t, tNode, apiUrl, getLanguage } from '@/lib/i18n/ui';
import { Star } from 'lucide-react';
import { savedId, savedPreview, snapshotInput, type SavedIndex, type SavedItem, type SaveInput } from '@/lib/saved/types';
type SavedContextValue = {
    items: SavedIndex[];
    ready: boolean;
    loading: boolean;
    error: string;
    pending: Set<string>;
    refresh: () => Promise<void>;
    toggle: (input: SaveInput) => Promise<void>;
    remove: (id: string) => Promise<void>;
};
const SavedContext = createContext<SavedContextValue | null>(null);
export function useSaved() { const value = useContext(SavedContext); if (!value)
    throw new Error('SavedProvider is required'); return value; }
export function SavedProvider({ children }: {
    children: ReactNode;
}) {
    const [items, setItems] = useState<SavedIndex[]>([]), [ready, setReady] = useState(false), [loading, setLoading] = useState(true);
    const [pending, setPending] = useState(new Set<string>()), [error, setError] = useState(''), [notice, setNotice] = useState('');
    const locks = useRef(new Set<string>()), version = useRef(0), mounted = useRef(true);
    const refresh = useCallback(async () => {
        if (locks.current.size)
            return;
        const revision = ++version.current;
        setLoading(true);
        try {
            const response = await fetch(apiUrl('/api/saved'), { cache: 'no-store' }), result = await response.json() as {
                items: SavedIndex[];
                error?: string;
            };
            if (!response.ok)
                throw new Error(result.error || t("스크랩 목록을 불러오지 못했어요."));
            if (mounted.current && revision === version.current) {
                setItems(result.items);
                setReady(true);
                setError('');
            }
        }
        catch (e) {
            if (mounted.current && revision === version.current)
                setError(e instanceof Error ? e.message : t("스크랩 목록을 확인하지 못했어요."));
        }
        finally {
            if (mounted.current && revision === version.current)
                setLoading(false);
        }
    }, []);
    useEffect(() => {
        mounted.current = true;
        void refresh();
        const visible = () => { if (!document.hidden)
            void refresh(); };
        document.addEventListener('visibilitychange', visible);
        return () => { mounted.current = false; version.current++; document.removeEventListener('visibilitychange', visible); };
    }, [refresh]);
    useEffect(() => { if (!items.some(item => item.localization?.status === 'pending')) return; const timer = setInterval(() => void refresh(), 3000); return () => clearInterval(timer); }, [items, refresh]);
    useEffect(() => { if (!notice)
        return; const timer = setTimeout(() => setNotice(''), 3500); return () => clearTimeout(timer); }, [notice]);
    async function mutate(id: string, input?: SaveInput) {
        if (locks.current.has(id))
            return;
        locks.current.add(id);
        version.current++;
        setPending(new Set(locks.current));
        setError('');
        setNotice('');
        try {
            const response = await fetch(apiUrl(input ? '/api/saved' : `/api/saved?id=${encodeURIComponent(id)}`), input ? { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(snapshotInput(input)) } : { method: 'DELETE' });
            const result = await response.json() as {
                item: SavedItem;
                error?: string;
            };
            if (!response.ok)
                throw new Error(result.error || t("스크랩을 변경하지 못했어요."));
            if (mounted.current) {
                if (input) {
                    const saved = result.item as SavedItem;
                    setItems(previous => [{ ...savedPreview(saved), id: saved.id, savedAt: saved.savedAt }, ...previous.filter(item => item.id !== id)].sort((a, b) => b.savedAt.localeCompare(a.savedAt) || a.id.localeCompare(b.id)));
                    setNotice(t("스크랩에 저장했어요."));
                }
                else {
                    setItems(previous => previous.filter(item => item.id !== id));
                    setNotice(t("스크랩을 해제했어요."));
                }
            }
        }
        catch (e) {
            if (mounted.current)
                setError(e instanceof Error ? e.message : t("스크랩을 변경하지 못했어요."));
        }
        finally {
            locks.current.delete(id);
            if (mounted.current) {
                setPending(new Set(locks.current));
                setLoading(false);
            }
        }
    }
    const toggle = (input: SaveInput) => mutate(savedId(input), items.some(item => item.id === savedId(input)) ? undefined : input);
    return <SavedContext.Provider value={{ items, ready, loading, error, pending, refresh, toggle, remove: id => mutate(id) }}>
    {tNode(children)}
    {tNode(error && <div className="cp-save-error" role="alert"><p>{tNode(error)}</p><button className="cp-button" onClick={() => void refresh()} disabled={loading}>{t("다시 확인")}</button></div>)}
    <div className={notice ? 'cp-save-toast' : 'sr-only'} role="status" aria-live="polite">{tNode(notice)}</div>
  </SavedContext.Provider>;
}
export function SaveButton({ input, id: existingId, title, compact = false }: {
    input?: SaveInput;
    id?: string;
    title?: string;
    compact?: boolean;
}) {
    const saved = useSaved(), id = input ? savedId(input) : existingId!;
    const active = saved.items.some(item => item.id === id), busy = saved.pending.has(id);
    const name = title || (input ? savedPreview(input).title : t("항목"));
    const label = active ? t("스크랩 해제") : getLanguage() === 'en' ? 'Save' : t("스크랩");
    return <button type="button" className={`cp-save-button${compact ? ' cp-save-compact' : ' cp-button'}`} aria-pressed={active} aria-label={`${name} ${label}`} title={busy ? t("저장 중") : label} disabled={!saved.ready || busy} onClick={() => { if (input)
        void saved.toggle(input);
    else
        void saved.remove(id); }}>
    <Star size={18} aria-hidden="true" fill={active ? 'currentColor' : 'none'}/>{tNode(!compact && <span>{tNode(busy ? t("처리 중") : active ? t("저장됨") : getLanguage() === 'en' ? 'Save' : t("스크랩"))}</span>)}
  </button>;
}
