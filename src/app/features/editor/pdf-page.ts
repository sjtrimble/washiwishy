import { PagePlacement } from './export-rules';
import { Size } from './viewport';

/**
 * A PDF of one white page with one JPEG on it. A PDF is numbered objects, followed by a table of
 * the byte where each one starts. JPEG data goes in unchanged.
 */
export function pdfWithPicture(
  jpeg: Uint8Array<ArrayBuffer>,
  pixels: Size,
  { page, board }: PagePlacement,
): Blob {
  const encoder = new TextEncoder();
  const parts: Uint8Array<ArrayBuffer>[] = [];
  const starts: number[] = [];
  let length = 0;
  const write = (data: string | Uint8Array<ArrayBuffer>) => {
    const bytes = typeof data === 'string' ? encoder.encode(data) : data;
    parts.push(bytes);
    length += bytes.length;
  };
  const writeObject = (dictionary: string, stream?: string | Uint8Array<ArrayBuffer>) => {
    starts.push(length);
    write(`${starts.length} 0 obj\n${dictionary}\n`);
    if (stream !== undefined) {
      write('stream\n');
      write(stream);
      write('\nendstream\n');
    }
    write('endobj\n');
  };

  // Moves and stretches the picture, which is one point wide and high, to its place.
  const place = [board.width, 0, 0, board.height, board.x, board.y].map(number).join(' ');
  // A page has no color of its own, and some programs show that as black.
  const paper = `1 g 0 0 ${number(page.width)} ${number(page.height)} re f`;
  const drawing = `${paper} q ${place} cm /Board Do Q`;

  write('%PDF-1.4\n');
  // Bytes outside plain text tell other programs that this is not a text file.
  write(new Uint8Array([0x25, 0xe2, 0xe3, 0xcf, 0xd3, 0x0a]));
  writeObject('<< /Type /Catalog /Pages 2 0 R >>');
  writeObject('<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  writeObject(
    `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${number(page.width)} ${number(page.height)}] ` +
      `/Resources << /XObject << /Board 4 0 R >> >> /Contents 5 0 R >>`,
  );
  writeObject(
    `<< /Type /XObject /Subtype /Image /Width ${pixels.width} /Height ${pixels.height} ` +
      `/ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>`,
    jpeg,
  );
  writeObject(`<< /Length ${drawing.length} >>`, drawing);

  const table = length;
  const count = starts.length + 1;
  // Every line of the table must be exactly 20 bytes long.
  const lines = starts.map((start) => `${String(start).padStart(10, '0')} 00000 n \n`);
  write(`xref\n0 ${count}\n0000000000 65535 f \n${lines.join('')}`);
  write(`trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${table}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}

/** PDF does not allow numbers like 1e-7. */
const number = (value: number) => String(Number(value.toFixed(3)));
