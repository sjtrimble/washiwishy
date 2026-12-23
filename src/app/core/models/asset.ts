export interface Asset {
  id: string;
  /** Decides whether the picture can be printed. */
  source: 'upload' | 'paste' | 'url' | 'unsplash';
  pixelWidth: number;
  pixelHeight: number;
  /** Uploads and URL imports. */
  storagePath?: string;
  /** Unsplash photos stay hotlinked. */
  remoteUrl?: string;
  sourcePageUrl?: string;
  photographerName?: string;
  photographerUrl?: string;
}
