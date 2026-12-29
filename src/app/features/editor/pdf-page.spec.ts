import { placeOnPage } from './export-rules';
import { pdfWithPicture } from './pdf-page';

describe('pdfWithPicture', () => {
  const jpeg = new Uint8Array([0xff, 0xd8, 0x00, 0x0a, 0xff, 0xd9]);

  async function read() {
    const placement = placeOnPage({ width: 1600, height: 1200 });
    const blob = pdfWithPicture(jpeg, { width: 3000, height: 2250 }, placement);
    // One character for each byte, so positions in the text are positions in the file.
    const text = await new Promise<string>((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.readAsBinaryString(blob);
    });
    return { blob, text };
  }

  it('is one Letter page with the whole picture inside the margins', async () => {
    const { blob, text } = await read();
    expect(blob.type).toBe('application/pdf');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain('/Count 1');
    expect(text).toContain('/MediaBox [0 0 792 612]');
    expect(text).toContain('/Width 3000 /Height 2250');
    expect(text).toContain('1 g 0 0 792 612 re f q 720 0 0 540 36 36 cm /Board Do Q');
    expect(text).toContain(String.fromCharCode(...jpeg));
  });

  it('points to where every object starts', async () => {
    const { text } = await read();
    const table = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(table, table + 8)).toBe('xref\n0 6');
    const starts = [...text.slice(table).matchAll(/(\d{10}) 00000 n \n/g)].map(([, at]) => +at);
    expect(starts).toHaveLength(5);
    starts.forEach((at, i) => {
      const start = `${i + 1} 0 obj`;
      expect(text.slice(at, at + start.length)).toBe(start);
    });
  });
});
