import { t, tNode } from '@/lib/i18n/ui';
import { Fragment } from 'react';
import { emphasisRanges, type ReadingEmphasis } from '@/lib/reading/emphasis';
export default function HighlightedText({ text, emphasis }: {
    text: string;
    emphasis?: ReadingEmphasis;
}) {
    const phrases = emphasis?.status === 'completed' ? emphasis.texts.find(entry => entry.text === text)?.phrases || [] : [];
    const ranges = emphasisRanges(text, phrases);
    let cursor = 0;
    return <>{tNode(ranges.map(range => {
            const before = text.slice(cursor, range.start);
            cursor = range.end;
            return <Fragment key={`${range.start}:${range.end}`}>{tNode(before)}<mark className="reading-highlight">{tNode(text.slice(range.start, range.end))}</mark></Fragment>;
        }))}{tNode(text.slice(cursor))}</>;
}
export function EmphasisNote({ emphasis }: {
    emphasis?: ReadingEmphasis;
}) {
    if (!emphasis || emphasis.status === 'completed')
        return null;
    return <p className="reading-emphasis-note" role="status">{tNode(emphasis.status === 'pending' ? t("핵심 구절을 고르고 있어요. 완료되면 이 설명에 표시돼요.") : t("핵심 강조가 지연되고 있어요. 설명은 그대로 읽을 수 있어요."))}</p>;
}
