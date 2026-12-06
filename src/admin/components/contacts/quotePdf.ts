// The offer as a PDF, made in the browser (an agent's iPad at the client's door needs no server for it):
// header with the logo, client and advisor, the lines with the 3D picture and configuration, totals, terms,
// signatures. jsPDF is loaded only when a PDF is made.
import type { Lang, Quote, Settings, Staff } from '@/lib/types';
import { logoSvg } from '@/components/brand/Logo';
import { lt } from '@/i18n';
import { date, money } from '@/lib/format';
import { round2 } from '@/lib/utils';
import { quoteTotals } from './model';
import { QUOTE_DOC } from './quoteDoc';

type Key = keyof (typeof QUOTE_DOC)['de'];

/** The built-in PDF fonts speak Windows-1252: spaces and signs outside it are replaced by close equivalents. */
const pdfText = (s: string) =>
  s
    .replace(/[ -​  ]/g, ' ')
    .replace(/[−‐‑]/g, '-')
    .replace(/→/g, '->')
    .replace(/[^\u0000-ÿ€‚ƒ„…†‡ˆ‰Š‹ŒŽ‘’“”•–—˜™š›œžŸ]/g, '');

const hexRgb = (hex: string): [number, number, number] => {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex.trim());
  const n = m ? parseInt(m[1], 16) : 0x8c6a3a;
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** The logo as a PNG (jsPDF draws raster images): the SVG drawn on a canvas. */
function logoPng(): Promise<{ data: string; ratio: number } | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      const w = 900, h = Math.round((w * 35.52) / 193.23);
      const c = document.createElement('canvas');
      c.width = w;
      c.height = h;
      const g = c.getContext('2d');
      if (!g) return resolve(null);
      g.drawImage(img, 0, 0, w, h);
      resolve({ data: c.toDataURL('image/png'), ratio: h / w });
    };
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(logoSvg(true, '#1c1a17'))}`;
  });
}

export interface QuotePdfInput {
  quote: Quote;
  settings: Settings;
  owner?: Staff;
  lang: Lang;
}

/** File name the client receives, e.g. "TERSUN-Oferte-Q-2026-036.pdf". */
export const quotePdfName = (q: Quote, lang: Lang) => `TERSUN-${{ sq: 'Oferta', de: 'Angebot', en: 'Quote' }[lang]}-${q.number}.pdf`;

export async function quotePdf({ quote: q, settings: s, owner, lang }: QuotePdfInput): Promise<Blob> {
  const { jsPDF } = await import('jspdf');
  const L = (k: Key, vars?: Record<string, string | number>) => pdfText(Object.entries(vars ?? {}).reduce((t, [n, v]) => t.replace(`{${n}}`, String(v)), QUOTE_DOC[lang][k]));
  const T = (v: string) => pdfText(v);
  const eur = (n: number) => T(money(n, lang));
  const day = (d: string | Date) => T(date(d, lang));

  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const W = 210, H = 297, M = 16, R = W - M;
  const brand = hexRgb(s.brandColor || '#8c6a3a');
  const ink: [number, number, number] = [28, 26, 23], soft: [number, number, number] = [92, 86, 78], muted: [number, number, number] = [138, 131, 122], line: [number, number, number] = [226, 221, 213];
  const font = (size: number, weight: 'normal' | 'bold' = 'normal', color = ink) => {
    doc.setFont('helvetica', weight);
    doc.setFontSize(size);
    doc.setTextColor(...color);
  };
  const rule = (y: number, x1 = M, x2 = R, color = line, width = 0.25) => {
    doc.setDrawColor(...color);
    doc.setLineWidth(width);
    doc.line(x1, y, x2, y);
  };
  const footer = () => {
    font(7.5, 'normal', muted);
    doc.text(T([s.legalName || s.companyName, [s.address, s.city].filter(Boolean).join(', '), s.phone, s.email].filter(Boolean).join('  ·  ')), M, H - 9);
  };
  let y = 0;
  const room = (need: number) => {
    if (y + need <= H - 18) return;
    footer();
    doc.addPage();
    doc.setFillColor(...brand);
    doc.rect(0, 0, W, 2, 'F');
    y = 16;
  };

  // brand rule + header
  doc.setFillColor(...brand);
  doc.rect(0, 0, W, 2.5, 'F');
  const logo = await logoPng();
  // pictures stored as files on the server → inline data for jsPDF
  const pictures = new Map<string, string>();
  await Promise.all(
    q.lines.map(async (ln) => {
      const src = ln.config?.image;
      if (src && !src.startsWith('data:') && !pictures.has(src)) {
        try {
          const blob = await (await fetch(src)).blob();
          pictures.set(src, await new Promise<string>((ok, no) => {
            const r = new FileReader();
            r.onload = () => ok(String(r.result));
            r.onerror = no;
            r.readAsDataURL(blob);
          }));
        } catch {
          /* unreachable picture: the line goes without it */
        }
      }
    }),
  );
  if (logo) doc.addImage(logo.data, 'PNG', M, 13, 62, 62 * logo.ratio);
  font(9.5, 'bold');
  doc.text(T(s.legalName || s.companyName), M, 32);
  font(8.5, 'normal', soft);
  doc.text(T([s.address, s.city].filter(Boolean).join(', ')), M, 36.5);
  doc.text(T(`${L('tel')} ${s.phone}  ·  ${s.email}`), M, 41);

  font(22, 'bold');
  doc.text(L('doc'), R, 20, { align: 'right' });
  font(11, 'bold', brand);
  doc.text(L('docNo', { n: q.number }), R, 26.5, { align: 'right' });
  const meta: [string, string][] = [
    [L('issued'), day(q.sentAt || q.createdAt || new Date())],
    [L('valid'), day(q.validUntil)],
    [L('version'), `v${q.version}`],
  ];
  meta.forEach(([k, v], i) => {
    font(8.5, 'normal', muted);
    doc.text(k, R - 30, 33 + i * 4.5, { align: 'right' });
    font(8.5, 'bold');
    doc.text(v, R, 33 + i * 4.5, { align: 'right' });
  });

  // client · advisor
  y = 52;
  rule(y);
  font(7.5, 'bold', muted);
  doc.text(L('client').toUpperCase(), M, y + 6);
  font(11, 'bold');
  doc.text(T(q.customer.company || q.customer.name || '-'), M, y + 11.5);
  font(9, 'normal', soft);
  let cy = y + 16;
  if (q.customer.company && q.customer.name) {
    doc.text(T(q.customer.name), M, cy);
    cy += 4.5;
  }
  const contact = [q.customer.phone, q.customer.email].filter(Boolean).join('  ·  ');
  if (contact) doc.text(T(contact), M, cy);
  if (owner) {
    font(7.5, 'bold', muted);
    doc.text(L('advisor').toUpperCase(), R, y + 6, { align: 'right' });
    font(11, 'bold');
    doc.text(T(owner.name), R, y + 11.5, { align: 'right' });
    font(9, 'normal', soft);
    doc.text(T([owner.phone, owner.email].filter(Boolean).join('  ·  ')), R, y + 16, { align: 'right' });
  }
  y += 25;
  rule(y);

  // lines
  const cPos = M, cItem = M + 9, cQty = 128, cPrice = 156, cTot = R;
  const head = () => {
    font(7.5, 'bold', muted);
    doc.text(L('pos').toUpperCase(), cPos, y + 6);
    doc.text(L('item').toUpperCase(), cItem, y + 6);
    doc.text(L('qty').toUpperCase(), cQty, y + 6, { align: 'right' });
    doc.text(L('price').toUpperCase(), cPrice, y + 6, { align: 'right' });
    doc.text(L('total').toUpperCase(), cTot, y + 6, { align: 'right' });
    y += 8.5;
    rule(y, M, R, ink, 0.5);
  };
  y += 2;
  head();
  q.lines.forEach((ln, i) => {
    const title = doc.splitTextToSize(T(ln.title), cQty - cItem - 14) as string[];
    const cfg = ln.config;
    const rows = cfg?.summary ?? [];
    const half = Math.ceil(rows.length / 2);
    const cfgH = cfg ? Math.max(cfg.image ? 46 : 0, half * 5 + 2) + 4 : 0;
    room(6 + title.length * 4.6 + cfgH + 4);
    y += 6;
    font(9, 'normal', muted);
    doc.text(String(i + 1), cPos, y);
    font(10, 'bold');
    doc.text(title, cItem, y);
    font(9.5, 'normal');
    doc.text(String(ln.qty), cQty, y, { align: 'right' });
    doc.text(eur(ln.price), cPrice, y, { align: 'right' });
    font(9.5, 'bold');
    doc.text(eur(round2(ln.qty * ln.price)), cTot, y, { align: 'right' });
    y += (title.length - 1) * 4.6;
    if (cfg) {
      y += 4;
      let x = cItem;
      if (cfg.image) {
        try {
          const pic = pictures.get(cfg.image) ?? cfg.image;
          doc.addImage(pic, pic.startsWith('data:image/png') ? 'PNG' : pic.startsWith('data:image/webp') ? 'WEBP' : 'JPEG', x, y, 58, 43.5);
          doc.setDrawColor(...line);
          doc.setLineWidth(0.25);
          doc.rect(x, y, 58, 43.5);
        } catch {
          /* a damaged picture: the line goes without it */
        }
        x += 63;
      }
      const colW = (R - x - 5) / 2;
      rows.forEach(([k, v], r) => {
        const col = r < half ? 0 : 1;
        const ry = y + 3.5 + (r % half) * 5;
        const cx0 = x + col * (colW + 5);
        font(8, 'normal', muted);
        doc.text(T(k), cx0, ry);
        font(8, 'bold');
        doc.text(doc.splitTextToSize(T(v), colW - 22)[0] as string, cx0 + colW, ry, { align: 'right' });
        rule(ry + 1.3, cx0, cx0 + colW, [238, 234, 228], 0.2);
      });
      y += cfgH - 4;
    }
    y += 4;
    rule(y);
  });

  // totals
  const tot = quoteTotals(q.lines, s.vatRate);
  room(30);
  y += 7;
  const tx = 128;
  font(9.5, 'normal', soft);
  doc.text(L('net'), tx, y);
  doc.text(eur(tot.net), R, y, { align: 'right' });
  y += 5.5;
  doc.text(L('vat', { rate: s.vatRate }), tx, y);
  doc.text(eur(tot.vat), R, y, { align: 'right' });
  y += 3;
  rule(y, tx, R, ink, 0.5);
  y += 6;
  font(12, 'bold');
  doc.text(L('grand'), tx, y);
  doc.text(eur(tot.total), R, y, { align: 'right' });

  // terms
  const terms = lt(q.terms, lang);
  if (terms) {
    const body = doc.splitTextToSize(T(terms), R - M) as string[];
    room(14 + body.length * 4.4);
    y += 13;
    font(7.5, 'bold', muted);
    doc.text(L('terms').toUpperCase(), M, y);
    y += 5;
    font(9, 'normal', soft);
    doc.text(body, M, y);
    y += body.length * 4.4;
    if (q.lines.some((x) => x.config)) {
      font(8, 'normal', muted);
      doc.text(L('note'), M, y + 1);
      y += 4;
    }
  }

  // signatures
  room(26);
  y = Math.max(y + 22, Math.min(H - 40, y + 22));
  rule(y, M, M + 70, soft, 0.3);
  rule(y, R - 70, R, soft, 0.3);
  font(8.5, 'normal', muted);
  doc.text(L('signClient'), M, y + 4.5);
  doc.text(T(L('signCompany', { name: s.companyName })), R, y + 4.5, { align: 'right' });

  // page numbers + footer on every page
  const pages = doc.getNumberOfPages();
  for (let p = 1; p <= pages; p++) {
    doc.setPage(p);
    footer();
    font(7.5, 'normal', muted);
    doc.text(`${p} / ${pages}`, R, H - 9, { align: 'right' });
  }
  doc.setProperties({ title: T(`${s.companyName} - ${L('doc')} ${q.number}`), author: T(owner?.name ?? s.companyName), creator: T(s.companyName) });
  return doc.output('blob');
}
