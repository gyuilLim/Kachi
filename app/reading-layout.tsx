import { t, tNode } from '@/lib/i18n/ui';
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';
import RepresentativeImageView from './representative-image';
import type { IllustratedItem } from '@/lib/images/types';
import { readerEntry, withReaderEntry, type ReaderEntry } from '@/lib/reading/history';
import { SaveButton } from './saved-context';
import TranslationGate from './translation-gate';
import { savedPreview } from '@/lib/saved/types';
import type { SaveInput } from '@/lib/saved/types';
export default function ReadingLayout<T>({ items, itemKey, renderPreview, renderDetail, label, imageFor, historyKey, saveFor, renderActions }: {
    items: T[];
    itemKey: (item: T) => string;
    renderPreview: (item: T) => ReactNode;
    renderDetail: (item: T) => ReactNode;
    label: string;
    imageFor?: (item: T) => IllustratedItem;
    historyKey?: string;
    saveFor?: (item: T) => SaveInput;
    renderActions?: (item: T) => ReactNode;
}) {
    const [{ page, scope }] = useState(() => ({ page: window.location.pathname + window.location.search, scope: historyKey || label }));
    const [initial] = useState(() => { const entry = readerEntry(window.history.state, page, scope); return entry && !items.some(i => itemKey(i) === entry.selected) ? { ...entry, mode: 'list' as const, selected: items[0] ? itemKey(items[0]) : '', paired: false } : entry; });
    const [selected, setSelected] = useState(() => initial?.selected || (items[0] ? itemKey(items[0]) : ''));
    const [reading, setReading] = useState(() => initial?.mode === 'detail' && items.some(i => itemKey(i) === initial.selected));
    const [navigation, setNavigation] = useState(0);
    const restoring = useRef<ReaderEntry | null>(initial);
    const layout = useRef<HTMLDivElement>(null);
    const content = useRef<HTMLDivElement>(null);
    const pane = useRef<HTMLElement>(null);
    const buttons = useRef(new Map<string, HTMLButtonElement>());
    const list = useRef<HTMLDivElement>(null);
    const item = items.find(candidate => itemKey(candidate) === selected) || items[0];
    const current = item ? itemKey(item) : '';
    const currentRef = useRef(current);
    currentRef.current = current;
    const readingRef = useRef(reading);
    readingRef.current = reading;
    const keys = useRef<string[]>([]);
    keys.current = items.map(itemKey);
    useLayoutEffect(() => {
        const oldRestoration = window.history.scrollRestoration;
        window.history.scrollRestoration = 'manual';
        window.history.replaceState(withReaderEntry(window.history.state, initial || { version: 1, page, scope, mode: 'list', selected: currentRef.current, listY: Math.max(0, window.scrollY), listScroll: Math.max(0, list.current?.scrollTop || 0) }), '');
        const pop = () => {
            if (window.location.pathname + window.location.search !== page)
                return;
            const entry = readerEntry(window.history.state, page, scope);
            // A parent filter/tab listener remounts the matching reading surface.
            if (readerEntry(window.history.state, page) && !entry)
                return;
            const found = entry && keys.current.includes(entry.selected);
            restoring.current = entry ? { ...entry, selected: found ? entry.selected : keys.current[0] || '', mode: found ? entry.mode : 'list' } : null;
            setSelected(found ? entry.selected : keys.current[0] || '');
            setReading(!!found && entry.mode === 'detail');
            setNavigation(n => n + 1);
        };
        window.addEventListener('popstate', pop);
        return () => { window.removeEventListener('popstate', pop); window.history.scrollRestoration = oldRestoration; };
    }, [page, scope, initial]);
    useLayoutEffect(() => {
        const element = layout.current;
        if (!element)
            return;
        // Include the real header, controls and any collection/error messages above us.
        const measure = () => {
            const top = `${Math.ceil(element.getBoundingClientRect().top + window.scrollY)}px`;
            if (element.style.getPropertyValue('--cp-reader-top') !== top)
                element.style.setProperty('--cp-reader-top', top);
        };
        measure();
        const observer = new ResizeObserver(measure);
        observer.observe(element.closest('.reading-workspace') || element);
        window.addEventListener('resize', measure);
        return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
    }, []);
    useLayoutEffect(() => {
        pane.current?.scrollTo(0, 0);
        const restore = restoring.current;
        restoring.current = null;
        if (restore?.mode === 'list') {
            if (list.current)
                list.current.scrollTop = restore.listScroll;
            window.scrollTo({ top: restore.listY, behavior: 'instant' });
            const button = buttons.current.get(current);
            button?.focus({ preventScroll: true });
            const bounds = button?.getBoundingClientRect();
            if (bounds && (bounds.bottom < 0 || bounds.top > window.innerHeight))
                button?.scrollIntoView({ block: 'nearest', behavior: 'instant' });
            return;
        }
        if (reading) {
            if (window.matchMedia('(max-width: 760px)').matches)
                pane.current?.scrollIntoView({ block: 'start', behavior: 'instant' });
            content.current?.focus({ preventScroll: true });
        }
    }, [reading, current, navigation]);
    function open(id: string) {
        if (window.matchMedia('(max-width: 760px)').matches) {
            const previous = readerEntry(window.history.state, page, scope);
            if (previous?.mode === 'detail')
                window.history.replaceState(withReaderEntry(window.history.state, { ...previous, selected: id }), '');
            else {
                const base: ReaderEntry = { version: 1, page, scope, mode: 'list', selected: id, listY: Math.max(0, window.scrollY), listScroll: Math.max(0, list.current?.scrollTop || 0) };
                window.history.replaceState(withReaderEntry(window.history.state, base), '');
                window.history.pushState(withReaderEntry(window.history.state, { ...base, mode: 'detail', paired: true }), '');
            }
        }
        else {
            const previous = readerEntry(window.history.state, page, scope);
            if (previous)
                window.history.replaceState(withReaderEntry(window.history.state, { ...previous, selected: id }), '');
        }
        setSelected(id);
        setReading(true);
    }
    // A desktop selection becoming a mobile detail also needs a list entry to
    // return to, without adding a history step for desktop side-by-side reading.
    useLayoutEffect(() => {
        const media = window.matchMedia('(max-width: 760px)');
        const narrow = () => { if (media.matches && readingRef.current && readerEntry(window.history.state, page, scope)?.mode !== 'detail')
            open(currentRef.current); };
        media.addEventListener('change', narrow);
        return () => media.removeEventListener('change', narrow);
    }, [page, scope]);
    function back() {
        const entry = readerEntry(window.history.state, page, scope);
        if (entry?.mode === 'detail' && entry.paired && window.history.length > 1) {
            window.history.back();
            return;
        }
        if (entry) {
            const next: ReaderEntry = { ...entry, mode: 'list', paired: false };
            window.history.replaceState(withReaderEntry(window.history.state, next), '');
            restoring.current = next;
            setNavigation(n => n + 1);
        }
        setReading(false);
        if (!entry)
            requestAnimationFrame(() => buttons.current.get(current)?.focus({ preventScroll: false }));
    }
    return <div ref={layout} className="cp-reader-layout" data-reading={reading || undefined}>
    <div ref={list} className="cp-reader-list" aria-label={label}>{tNode(items.map(candidate => {
            const id = itemKey(candidate);
            const media = imageFor?.(candidate);
            return <div key={id} className="cp-reader-row" data-actions={!!(saveFor || renderActions) || undefined}><button className="cp-reader-item" data-entry={id} aria-pressed={id === current} ref={el => { if (el)
                buttons.current.set(id, el);
            else
                buttons.current.delete(id); }} onClick={() => open(id)}><span className="cp-reader-preview" data-image={!!(media?.image || media?.imageStatus === 'pending') || undefined}><span className="cp-reader-preview-copy">{tNode(renderPreview(candidate))}</span>{tNode(media && <RepresentativeImageView item={media} thumbnail/>)}</span></button>{tNode(saveFor ? <SaveButton input={saveFor(candidate)} compact/> : renderActions?.(candidate))}</div>;
        }))}</div>
    {tNode(item && <section ref={pane} className="cp-reading-pane" aria-label={t("선택한 소식 상세")}>
      <button className="cp-reader-back cp-button" onClick={back}><ChevronLeft size={16} aria-hidden="true"/>{t("목록으로 돌아가기")}</button>
      <div ref={content} tabIndex={-1} className="cp-reader-content" key={current}>{tNode(saveFor && <div className="cp-detail-save"><SaveButton input={saveFor(item)}/></div>)}{saveFor ? <TranslationGate item={saveFor(item).item} sourceUrl={savedPreview(saveFor(item)).sourceUrl}>{renderDetail(item)}</TranslationGate> : renderDetail(item)}</div>
    </section>)}
  </div>;
}
