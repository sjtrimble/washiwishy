/** An SVG document as an address for images and CSS. */
export function patternUrl({ svg }: { svg: string }): string {
  return `data:image/svg+xml,${encodeURIComponent(svg)}`;
}
