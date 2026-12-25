const POINTS_PER_PIXEL = 0.75;
const MAX_PAGE_POINTS = 14400;

/** A one-page PDF as big as the picture, holding it as a JPEG: { blob, width, height } in, Blob out. */
export async function pdfOf(jpeg, picture) {
  const shrink = Math.min(POINTS_PER_PIXEL, MAX_PAGE_POINTS / Math.max(picture.width, picture.height));
  const pageWidth = (picture.width * shrink).toFixed(2);
  const pageHeight = (picture.height * shrink).toFixed(2);
  const drawing = `q ${pageWidth} 0 0 ${pageHeight} 0 0 cm /Map Do Q`;
  const objects = [
    ['<< /Type /Catalog /Pages 2 0 R >>'],
    ['<< /Type /Pages /Kids [3 0 R] /Count 1 >>'],
    [`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] /Contents 4 0 R /Resources << /XObject << /Map 5 0 R >> >> >>`],
    [`<< /Length ${drawing.length} >>\nstream\n${drawing}\nendstream`],
    [
      `<< /Type /XObject /Subtype /Image /Width ${jpeg.width} /Height ${jpeg.height} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.blob.size} >>\nstream\n`,
      jpeg.blob,
      '\nendstream',
    ],
  ];
  const parts = ['%PDF-1.4\n'];
  const sizeOf = (part) => (typeof part === 'string' ? part.length : part.size);
  let size = sizeOf(parts[0]);
  const offsets = [];
  objects.forEach((body, at) => {
    offsets.push(size);
    const whole = [`${at + 1} 0 obj\n`, ...body, '\nendobj\n'];
    parts.push(...whole);
    size += whole.reduce((sum, part) => sum + sizeOf(part), 0);
  });
  const table = offsets.map((offset) => `${String(offset).padStart(10, '0')} 00000 n \n`).join('');
  const count = objects.length + 1;
  parts.push(`xref\n0 ${count}\n0000000000 65535 f \n${table}trailer\n<< /Size ${count} /Root 1 0 R >>\nstartxref\n${size}\n%%EOF\n`);
  return new Blob(parts, { type: 'application/pdf' });
}
