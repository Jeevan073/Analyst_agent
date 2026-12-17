/**
 * Browser-side dashboard PDF export (jsPDF + html2canvas).
 * This is a frontend render — the backend's /api/exports/dashboard endpoint
 * is offered separately in Reports. Honest labeling lives in the UI copy.
 */

import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type { DashboardDraft } from './dashboardModel';

/**
 * html2canvas 1.4.x cannot parse modern CSS color functions such as the
 * `oklab()` values Tailwind v4 emits for opacity modifiers (e.g. bg-x/50).
 * Convert those computed colors to rgba() inside the cloned document.
 */
const COLOR_PROPERTIES = [
  'color',
  'background-color',
  'border-top-color',
  'border-right-color',
  'border-bottom-color',
  'border-left-color',
  'outline-color',
  'text-decoration-color',
  'caret-color',
  'column-rule-color',
  'fill',
  'stroke',
  'stop-color',
  'flood-color',
  'lighting-color',
];

function oklabToRgba(value: string): string | null {
  const match = /^oklab\(\s*([^\s]+)\s+([^\s]+)\s+([^\s/]+)(?:\s*\/\s*([^\s)]+))?\s*\)$/i.exec(value.trim());
  if (!match) return null;
  const parse = (token: string, percentScale = 1) =>
    token.endsWith('%') ? (parseFloat(token) / 100) * percentScale : parseFloat(token);
  const L = parse(match[1]);
  const a = parse(match[2], 0.4);
  const b = parse(match[3], 0.4);
  const alpha = match[4] === undefined ? 1 : parse(match[4]);
  if ([L, a, b, alpha].some((n) => Number.isNaN(n))) return null;

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;

  const lin = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ];
  const gamma = (c: number) => {
    const clamped = Math.min(1, Math.max(0, c));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  };
  const [r, g, bl] = lin.map((c) => Math.round(gamma(c) * 255));
  const aOut = Math.min(1, Math.max(0, alpha));
  return `rgba(${r}, ${g}, ${bl}, ${Number(aOut.toFixed(4))})`;
}

function sanitizeClone(doc: Document) {
  const view = doc.defaultView;
  if (!view) return;
  const elements: Element[] = doc.body ? [doc.body, ...Array.from(doc.body.querySelectorAll('*'))] : [];
  for (const element of elements) {
    if (!('style' in element)) continue;
    const computed = view.getComputedStyle(element);
    for (const property of COLOR_PROPERTIES) {
      const value = computed.getPropertyValue(property);
      if (!value || !/oklab\(/i.test(value)) continue;
      const converted = oklabToRgba(value);
      if (converted) {
        (element as HTMLElement).style.setProperty(property, converted);
      }
    }
  }
}

export async function exportDashboardToPdf(draft: DashboardDraft, gridElement: HTMLElement): Promise<void> {
  const canvas = await html2canvas(gridElement, {
    backgroundColor: getComputedStyle(document.documentElement).getPropertyValue('--bg').trim() || '#f5f1e8',
    scale: 2,
    useCORS: true,
    logging: false,
    onclone: (clonedDoc) => sanitizeClone(clonedDoc),
  });

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 12;

  // Title + description header
  let cursorY = margin;
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(16);
  pdf.setTextColor(42, 35, 32);
  pdf.text(draft.title, margin, cursorY + 4);
  cursorY += 10;

  if (draft.description) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(92, 83, 72);
    const lines = pdf.splitTextToSize(draft.description, pageWidth - margin * 2);
    pdf.text(lines, margin, cursorY + 2);
    cursorY += lines.length * 5 + 2;
  }

  pdf.setFontSize(8);
  pdf.setTextColor(138, 127, 112);
  pdf.text(
    `Meridian dashboard export · ${draft.cards.length} cards · generated ${new Date().toLocaleString('en-US')}`,
    margin,
    cursorY + 2,
  );
  cursorY += 8;

  // Grid image, scaled to fit width, paginated with clipping checks
  const contentWidth = pageWidth - margin * 2;
  const contentHeight = pageHeight - cursorY - margin;
  const imageHeight = (canvas.height * contentWidth) / canvas.width;

  const imageData = canvas.toDataURL('image/png');

  if (imageHeight <= contentHeight) {
    pdf.addImage(imageData, 'PNG', margin, cursorY, contentWidth, imageHeight, undefined, 'FAST');
  } else {
    // Multi-page: slice the canvas by proportional page bands.
    const pageContentPx = Math.floor((contentHeight / imageHeight) * canvas.height);
    let rendered = 0;
    while (rendered < canvas.height) {
      const sliceHeight = Math.min(pageContentPx, canvas.height - rendered);
      const slice = document.createElement('canvas');
      slice.width = canvas.width;
      slice.height = sliceHeight;
      const ctx = slice.getContext('2d');
      if (!ctx) throw new Error('Could not create canvas slice for PDF export.');
      ctx.drawImage(
        canvas,
        0,
        rendered,
        canvas.width,
        sliceHeight,
        0,
        0,
        canvas.width,
        sliceHeight,
      );
      if (rendered > 0) pdf.addPage();
      pdf.addImage(
        slice.toDataURL('image/png'),
        'PNG',
        margin,
        rendered === 0 ? cursorY : margin,
        contentWidth,
        (sliceHeight * contentWidth) / canvas.width,
        undefined,
        'FAST',
      );
      rendered += sliceHeight;
    }
  }

  pdf.save(`${draft.title.replace(/[^\w-]+/g, '_') || 'dashboard'}.pdf`);
}
