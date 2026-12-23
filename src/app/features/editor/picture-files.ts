/** Pure rules for picture files: what is accepted, how large, and what to say when it is not. */

import { Size } from './viewport';

export type PictureType = 'jpeg' | 'png' | 'webp' | 'heic';

export const MAX_FILE_MB = 25;
/** Longest side of the on-screen copy, in pixels. */
export const SCREEN_COPY_SIDE = 2048;
/** How many bytes `pictureType` needs. */
export const SIGNATURE_BYTES = 12;

const HEIC_BRANDS = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis', 'mif1', 'msf1'];

/** A problem worth telling the person about, in words they can use. */
export class PictureError extends Error {}

/** Reads the type from the first bytes. Names and reported types are often missing or wrong. */
export function pictureType(bytes: Uint8Array): PictureType | null {
  const text = (from: number, to: number) => String.fromCharCode(...bytes.subarray(from, to));
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpeg';
  }
  if (text(0, 8) === '\x89PNG\r\n\x1a\n') {
    return 'png';
  }
  if (text(0, 4) === 'RIFF' && text(8, 12) === 'WEBP') {
    return 'webp';
  }
  if (text(4, 8) === 'ftyp' && HEIC_BRANDS.includes(text(8, 12))) {
    return 'heic';
  }
  return null;
}

export function screenCopySize({ width, height }: Size): Size {
  const scale = Math.min(SCREEN_COPY_SIDE / Math.max(width, height), 1);
  return {
    width: Math.max(Math.round(width * scale), 1),
    height: Math.max(Math.round(height * scale), 1),
  };
}

export const pictureMessages = {
  tooLarge: (name: string) => `“${name}” is too large. Pictures can be up to ${MAX_FILE_MB} MB.`,
  wrongType: (name: string) =>
    `“${name}” isn't a picture we can use. Try a JPEG, PNG or WebP file.`,
  heic: (name: string) =>
    `This browser can't open HEIC photos like “${name}”. Save it as a JPEG, or use Safari.`,
  damaged: (name: string) => `“${name}” couldn't be opened. The file may be damaged.`,
  noRoom: (name: string) => `There's no room left in this browser to save “${name}”.`,
  notSaved: (name: string) => `“${name}” couldn't be saved in this browser.`,
  webPicture: 'Save the picture first, then drop it here',
};

/**
 * Whether a drop came from a web page. Browsers often add a file too, but where the picture came
 * from decides whether it can be printed, so the address wins.
 */
export function isWebPicture(uriList: string, html: string): boolean {
  const fromWeb = (address: string) => /^(https?|data|blob):/i.test(address.trim());
  if (uriList.split(/\r?\n/).some(fromWeb)) {
    return true;
  }
  // Parsing this way runs no scripts and loads no images.
  const image = new DOMParser().parseFromString(html, 'text/html').querySelector('img[src]');
  return image !== null && !/^file:/i.test(image.getAttribute('src') ?? '');
}
