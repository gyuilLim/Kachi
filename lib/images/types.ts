export type ImageStatus = 'pending' | 'ready' | 'missing' | 'failed';
export interface RepresentativeImage {
  url: string;
  sourceUrl: string;
  sourceName: string;
  kind: 'readme' | 'article' | 'model-card' | 'paper';
  width: number;
  height: number;
}
export interface IllustratedItem { image?: RepresentativeImage | null; imageStatus?: ImageStatus; localization?: import('../i18n/content.ts').ContentLocalization; emphasis?: import('../reading/emphasis.ts').ReadingEmphasis }
export interface ImageRequest { title: string; revision: string; pages: string[] }
