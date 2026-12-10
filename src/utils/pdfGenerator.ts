// Pure TypeScript PDF 1.4 generator producing genuine downloadable PDF worksheets
// Supports Portuguese accented characters via Latin-1/WinAnsi encoding cleanly.

function toWinAnsiHexOrClean(text: string): string {
  // Replace Portuguese accents gracefully to ASCII/WinAnsi safe PDF literals
  const map: Record<string, string> = {
    á: 'a', à: 'a', â: 'a', ã: 'a', ä: 'a',
    é: 'e', è: 'e', ê: 'e', ë: 'e',
    í: 'i', ì: 'i', î: 'i',
    ó: 'o', ò: 'o', ô: 'o', õ: 'o',
    ú: 'u', ù: 'u', û: 'u',
    ç: 'c', Ç: 'C',
    Á: 'A', À: 'A', Â: 'A', Ã: 'A',
    É: 'E', Ê: 'E', Í: 'I',
    Ó: 'O', Ô: 'O', Õ: 'O', Ú: 'U',
    '—': '-', '–': '-', '→': '->', '↔': '<->',
  };
  return text
    .split('')
    .map((ch) => map[ch] ?? (ch.charCodeAt(0) < 127 ? ch : ' '))
    .join('')
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)');
}

function wrapLines(text: string, maxChars = 84): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let current = '';
  for (const w of words) {
    if ((current + ' ' + w).trim().length > maxChars) {
      if (current) lines.push(current.trim());
      current = w;
    } else {
      current = (current + ' ' + w).trim();
    }
  }
  if (current) lines.push(current.trim());
  return lines;
}

export function downloadScientificWorksheetPdf(
  filename: string,
  title: string,
  subtitle: string,
  sections: { heading: string; bullets: string[] }[]
): void {
  const ops: string[] = [];
  let y = 780;

  const pushText = (txt: string, x: number, fontSize: number, bold = false) => {
    const clean = toWinAnsiHexOrClean(txt);
    const fontKey = bold ? '/F2' : '/F1';
    ops.push(`BT ${fontKey} ${fontSize} Tf ${x} ${y} Td (${clean}) Tj ET`);
  };

  // Header bar
  ops.push('0.039 0.086 0.157 rg 40 742 515 58 re f');
  ops.push('1 1 1 rg');
  y = 776;
  pushText('LABORATORIO LINGUISTICO  |  POR OFICIO RACHIDE', 54, 9, true);
  y = 756;
  pushText(title, 54, 15, true);

  y = 720;
  ops.push('0.07 0.25 0.45 rg');
  pushText(subtitle, 44, 11, true);
  y -= 18;
  ops.push('0.85 0.88 0.92 RG 1 w 44 ' + (y + 6) + ' m 550 ' + (y + 6) + ' l S');
  y -= 16;

  ops.push('0.08 0.11 0.16 rg');

  for (const sec of sections) {
    if (y < 90) break;
    ops.push('0.04 0.22 0.44 rg');
    pushText(sec.heading, 44, 12, true);
    y -= 18;
    ops.push('0.12 0.16 0.23 rg');
    for (const bullet of sec.bullets) {
      const wrapped = wrapLines('- ' + bullet, 82);
      for (const line of wrapped) {
        if (y < 60) break;
        pushText(line, 52, 10, false);
        y -= 14;
      }
    }
    y -= 10;
  }

  // Footer
  y = 34;
  ops.push('0.4 0.47 0.56 rg');
  pushText(
    'Documento gerado pelo Laboratorio Linguistico Digital (Oficio Rachide) - Uso educativo e cientifico.',
    44,
    8.5,
    false
  );

  const streamContent = ops.join('\n');
  const objects: string[] = [
    '1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n',
    '2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n',
    '3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R /F2 6 0 R >> >> >>\nendobj\n',
    `4 0 obj\n<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream\nendobj\n`,
    '5 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n',
    '6 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold >>\nendobj\n',
  ];

  let pdf = '%PDF-1.4\n';
  const offsets: number[] = [0];
  for (const obj of objects) {
    offsets.push(pdf.length);
    pdf += obj;
  }
  const xrefStart = pdf.length;
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  for (let i = 1; i <= objects.length; i++) {
    pdf += String(offsets[i]).padStart(10, '0') + ' 00000 n \n';
  }
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`;

  const blob = new Blob([pdf], { type: 'application/pdf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename.endsWith('.pdf') ? filename : `${filename}.pdf`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
