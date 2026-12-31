export interface TextHighlight { text: string; phrases: string[] }
export interface ReadingEmphasis { status: 'pending' | 'completed' | 'failed'; texts: TextHighlight[] }

/** Exact substrings, once each. Model-provided HTML never enters the renderer. */
export function emphasisRanges(text: string, phrases: string[]) {
  const ranges = [...new Set(phrases)].flatMap(phrase => {
    if (phrase.trim().length < 2) return [];
    const start = text.indexOf(phrase);
    return start < 0 ? [] : [{ start, end: start + phrase.length }];
  }).sort((a, b) => a.start - b.start || b.end - a.end);
  return ranges.filter((range, index) => index === 0 || range.start >= Math.max(...ranges.slice(0, index).map(previous => previous.end)));
}
