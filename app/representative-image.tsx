import { t, tNode } from '@/lib/i18n/ui';
import { useState } from 'react';
import { Image as ImageIcon } from 'lucide-react';
import type { IllustratedItem, RepresentativeImage } from '@/lib/images/types';
const labels: Record<RepresentativeImage['kind'], string> = { readme: 'README 이미지', article: '원문 대표 이미지', 'model-card': '모델 카드 이미지', paper: '논문 그림' };
function Media({ item, title = '', thumbnail = false }: {
    item: IllustratedItem;
    title?: string;
    thumbnail?: boolean;
}) {
    const [failed, setFailed] = useState(false);
    const image = item.image;
    if (failed || !image && item.imageStatus !== 'pending')
        return null;
    if (thumbnail)
        return <span className="cp-image-thumb" aria-hidden="true">{tNode(image ? <img src={image.url} alt="" width={image.width} height={image.height} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}/> : <ImageIcon size={22}/>)}</span>;
    return <figure className="cp-representative-image">{tNode(image ? <><a className="cp-image-original" href={image.sourceUrl} target="_blank" rel="noreferrer" aria-label={t("{0} 이미지 원문 열기", title)}><img src={image.url} alt={`${title} · ${labels[image.kind]}`} width={image.width} height={image.height} decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)}/></a><figcaption><a href={image.sourceUrl} target="_blank" rel="noreferrer">{tNode(labels[image.kind])} · {tNode(image.sourceName)}</a></figcaption></> : <><div className="cp-image-pending"><ImageIcon size={24} aria-hidden="true"/><span>{t("대표 이미지 확인 중")}</span></div><figcaption aria-hidden="true">&nbsp;</figcaption></>)}</figure>;
}
export default function RepresentativeImageView(props: {
    item: IllustratedItem;
    title?: string;
    thumbnail?: boolean;
}) {
    return <Media key={props.item.image?.url || props.item.imageStatus || 'missing'} {...props}/>;
}
