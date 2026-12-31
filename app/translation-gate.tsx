import type { ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { IllustratedItem } from '@/lib/images/types';
import { getLanguage } from '@/lib/i18n/ui';

export default function TranslationGate({ item, sourceUrl, children }: { item: IllustratedItem; sourceUrl?: string; children: ReactNode }) {
  if (getLanguage() !== 'en' || !item.localization || item.localization.status === 'completed') return children;
  const pending = item.localization.status === 'pending';
  return <div className="cp-translation-gate"><p className="cp-status" role="status">{pending && <LoaderCircle size={16} className="spin" />}{pending ? 'Preparing the English briefing…' : 'The English translation is delayed.'}</p><p>Sources and saved content remain available. {pending ? 'This view will update automatically.' : 'Try refreshing again shortly.'}</p>{sourceUrl && <a className="cp-button" href={sourceUrl} target="_blank" rel="noreferrer">Read source</a>}</div>;
}
