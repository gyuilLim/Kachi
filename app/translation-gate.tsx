import type { ReactNode } from 'react';
import { LoaderCircle } from 'lucide-react';
import type { IllustratedItem } from '@/lib/images/types';
import { getLanguage, t } from '@/lib/i18n/ui';

export default function TranslationGate({ item, sourceUrl, children }: { item: IllustratedItem; sourceUrl?: string; children: ReactNode }) {
  if (getLanguage() === 'ko' || !item.localization || item.localization.status === 'completed') return children;
  const pending = item.localization.status === 'pending';
  return <div className="cp-translation-gate"><p className="cp-status" role="status">{pending && <LoaderCircle size={16} className="spin" />}{pending ? t('번역 준비 중') : t('번역 지연')}</p>{sourceUrl && <a className="cp-button" href={sourceUrl} target="_blank" rel="noreferrer">{t('원문 보기')}</a>}</div>;
}
