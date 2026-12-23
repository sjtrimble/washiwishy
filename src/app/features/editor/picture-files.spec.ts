import { isWebPicture, pictureType, screenCopySize } from './picture-files';

const bytes = (text: string) => Uint8Array.from(text, (letter) => letter.charCodeAt(0));

describe('picture files', () => {
  it('knows types by their first bytes', () => {
    expect(pictureType(bytes('\xff\xd8\xff\xe0'))).toBe('jpeg');
    expect(pictureType(bytes('\x89PNG\r\n\x1a\n\0\0\0\0'))).toBe('png');
    expect(pictureType(bytes('RIFF\0\0\0\0WEBP'))).toBe('webp');
    expect(pictureType(bytes('\0\0\0\x18ftypheic'))).toBe('heic');
    expect(pictureType(bytes('\0\0\0\x18ftypmp42'))).toBeNull();
    expect(pictureType(bytes('<svg></svg>'))).toBeNull();
    expect(pictureType(bytes(''))).toBeNull();
  });

  it('shrinks large screen copies and never enlarges', () => {
    expect(screenCopySize({ width: 4096, height: 3072 })).toEqual({ width: 2048, height: 1536 });
    expect(screenCopySize({ width: 300, height: 200 })).toEqual({ width: 300, height: 200 });
    expect(screenCopySize({ width: 9000, height: 1 })).toEqual({ width: 2048, height: 1 });
  });

  it('recognizes drops from web pages', () => {
    expect(isWebPicture('https://example.com/a.png', '')).toBe(true);
    expect(isWebPicture('# comment\r\nhttp://example.com', '')).toBe(true);
    expect(isWebPicture('', '<img src="https://example.com/a.png">')).toBe(true);
    expect(isWebPicture('', '<meta><img src="/a.png">')).toBe(true);
  });

  it('does not mistake files from the computer for web pictures', () => {
    expect(isWebPicture('', '')).toBe(false);
    expect(isWebPicture('file:///Users/me/a.png', '')).toBe(false);
    expect(isWebPicture('', '<img src="file:///a.png">')).toBe(false);
  });
});
