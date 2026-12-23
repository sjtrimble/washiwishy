import { Injectable } from '@angular/core';

import {
  MAX_FILE_MB,
  PictureError,
  SIGNATURE_BYTES,
  pictureMessages,
  pictureType,
  screenCopySize,
} from './picture-files';

export interface PreparedPicture {
  /** Size of the original as it appears, after any EXIF rotation. */
  pixelWidth: number;
  pixelHeight: number;
  /** Smaller upright copy for the screen. */
  screen: Blob;
}

/** Checks a picture file and makes its on-screen copy. The file itself is never changed. */
@Injectable({ providedIn: 'root' })
export class PictureReader {
  async read(file: File): Promise<PreparedPicture> {
    if (file.size > MAX_FILE_MB * 1024 * 1024) {
      throw new PictureError(pictureMessages.tooLarge(file.name));
    }
    // Reading fails for a dropped folder, which browsers also present as a file.
    const signature = await file
      .slice(0, SIGNATURE_BYTES)
      .arrayBuffer()
      .catch(() => new ArrayBuffer(0));
    const type = pictureType(new Uint8Array(signature));
    if (!type) {
      throw new PictureError(pictureMessages.wrongType(file.name));
    }

    const url = URL.createObjectURL(file);
    try {
      // An <img> applies EXIF rotation to both its size and its pixels. Safari also opens HEIC.
      const image = new Image();
      image.src = url;
      await image.decode();
      const keepsTransparency = type === 'png' || type === 'webp';
      return {
        pixelWidth: image.naturalWidth,
        pixelHeight: image.naturalHeight,
        screen: await this.screenCopy(image, keepsTransparency ? 'image/webp' : 'image/jpeg'),
      };
    } catch {
      throw new PictureError(pictureMessages[type === 'heic' ? 'heic' : 'damaged'](file.name));
    } finally {
      URL.revokeObjectURL(url);
    }
  }

  private async screenCopy(image: HTMLImageElement, mimeType: string): Promise<Blob> {
    const { width, height } = screenCopySize({
      width: image.naturalWidth,
      height: image.naturalHeight,
    });
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('No canvas available');
    }
    context.imageSmoothingQuality = 'high';
    context.drawImage(image, 0, 0, width, height);
    // Browsers that cannot write WebP fall back to PNG, which also keeps transparency.
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, mimeType, 0.9));
    // Safari holds on to canvas memory until the canvas is emptied.
    canvas.width = 0;
    if (!blob) {
      throw new Error('Could not make a screen copy');
    }
    return blob;
  }
}
