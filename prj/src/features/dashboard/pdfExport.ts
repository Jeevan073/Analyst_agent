/**
 * Dashboard PDF export.
 *
 * Capture individual dashboard cards rather than one enormous screenshot of
 * the entire CSS grid. Each card is kept intact and flowed into a two-column
 * report layout, with page breaks between rows so headers and chart content
 * are never sliced in half.
 */

import html2canvas from 'html2canvas';
import { jsPDF } from 'jspdf';
import type { DashboardDraft } from './dashboardModel';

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
  if ([L, a, b, alpha].some((n) => !Number.isFinite(n))) return null;

  const l_ = L + 0.3963377774 * a + 0.2158037573 * b;
  const m_ = L - 0.1055613458 * a - 0.0638541728 * b;
  const s_ = L - 0.0894841775 * a - 1.291485548 * b;
  const l = l_ ** 3;
  const m = m_ ** 3;
  const s = s_ ** 3;
  const linear = [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186146 * m + 1.707614701 * s,
  ];
  const gamma = (channel: number) => {
    const clamped = Math.min(1, Math.max(0, channel));
    return clamped <= 0.0031308 ? 12.92 * clamped : 1.055 * clamped ** (1 / 2.4) - 0.055;
  };
  const [red, green, blue] = linear.map((channel) => Math.round(gamma(channel) * 255));
  return `rgba(${red}, ${green}, ${blue}, ${Math.min(1, Math.max(0, alpha))})`;
}

function sanitizeClone(doc: Document) {
  const view = doc.defaultView;
  if (!view) return;
  const elements = doc.body ? [doc.body, ...Array.from(doc.body.querySelectorAll('*'))] : [];
  for (const element of elements) {
    if (!('style' in element)) continue;
    const computed = view.getComputedStyle(element);
    for (const property of COLOR_PROPERTIES) {
      const value = computed.getPropertyValue(property);
      if (!value || !/oklab\(/i.test(value)) continue;
      const converted = oklabToRgba(value);
      if (converted) (element as HTMLElement).style.setProperty(property, converted);
    }
  }
}

async function captureCard(element: HTMLElement): Promise<HTMLCanvasElement> {
  const rect = element.getBoundingClientRect();
  const captureWidth = Math.ceil(Math.max(element.scrollWidth, rect.width));
  const captureHeight = Math.ceil(Math.max(element.scrollHeight, rect.height));

  element.setAttribute('data-dashboard-pdf-card', 'true');
  try {
    return await html2canvas(element, {
      backgroundColor: '#211c17',
      scale: 2,
      width: captureWidth,
      height: captureHeight,
      windowWidth: Math.max(document.documentElement.scrollWidth, captureWidth),
      windowHeight: Math.max(document.documentElement.scrollHeight, captureHeight),
      scrollX: 0,
      scrollY: 0,
      x: rect.left + window.scrollX,
      y: rect.top + window.scrollY,
      useCORS: true,
      logging: false,
      onclone: (clonedDocument) => {
        sanitizeClone(clonedDocument);
        const clonedCard = clonedDocument.querySelector<HTMLElement>('[data-dashboard-pdf-card="true"]');
        if (clonedCard) {
          // Dashboard cards intentionally clip overflow in the interactive
          // grid. PDF capture must expose the complete card content instead.
          clonedCard.style.setProperty('overflow', 'visible', 'important');
          clonedCard.style.setProperty('height', 'auto', 'important');
          clonedCard.style.setProperty('max-height', 'none', 'important');
          clonedCard.style.setProperty('min-height', '0', 'important');
          clonedCard.querySelectorAll<HTMLElement>(':scope > div').forEach((body) => {
            body.style.setProperty('overflow', 'visible', 'important');
            body.style.setProperty('height', 'auto', 'important');
            body.style.setProperty('min-height', '0', 'important');
          });
        }
      },
    });
  } finally {
    element.removeAttribute('data-dashboard-pdf-card');
  }
}

export async function exportDashboardToPdf(draft: DashboardDraft, gridElement: HTMLElement): Promise<void> {
  if (document.fonts?.ready) await document.fonts.ready;

  const cardElements = Array.from(gridElement.children).filter(
    (element): element is HTMLElement => element instanceof HTMLElement,
  );
  if (cardElements.length === 0) throw new Error('There are no dashboard cards to export.');

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
  const pageWidth = pdf.internal.pageSize.getWidth();
  const pageHeight = pdf.internal.pageSize.getHeight();
  const margin = 13;
  const gap = 7;
  const contentWidth = pageWidth - margin * 2;
  const columnWidth = (contentWidth - gap) / 2;
  let cursorY = margin;

  const addReportHeader = (firstPage: boolean) => {
    if (!firstPage) {
      pdf.addPage();
      cursorY = margin;
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(95, 82, 69);
      pdf.text(draft.title, margin, cursorY + 3);
      cursorY += 10;
      pdf.setDrawColor(220, 213, 202);
      pdf.line(margin, cursorY, pageWidth - margin, cursorY);
      cursorY += 7;
      return;
    }

    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(19);
    pdf.setTextColor(42, 35, 32);
    const titleLines = pdf.splitTextToSize(draft.title, contentWidth);
    pdf.text(titleLines, margin, cursorY + 5);
    cursorY += titleLines.length * 8 + 5;

    if (draft.description) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(10);
      pdf.setTextColor(92, 83, 72);
      const descriptionLines = pdf.splitTextToSize(draft.description, contentWidth);
      pdf.text(descriptionLines, margin, cursorY);
      cursorY += descriptionLines.length * 5 + 3;
    }

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(125, 116, 105);
    pdf.text(
      `Meridian dashboard report · ${draft.cards.length} cards · ${new Date().toLocaleDateString()}`,
      margin,
      cursorY + 2,
    );
    cursorY += 9;
    pdf.setDrawColor(220, 213, 202);
    pdf.line(margin, cursorY, pageWidth - margin, cursorY);
    cursorY += 8;
  };

  addReportHeader(true);

  // Capture each card independently. This prevents a page boundary from
  // cutting through a chart, card header, or KPI value.
  const captures: HTMLCanvasElement[] = [];
  for (const element of cardElements) captures.push(await captureCard(element));

  const addCardImage = (
    canvas: HTMLCanvasElement,
    x: number,
    y: number,
    width: number,
    height: number,
  ) => {
    pdf.addImage(canvas.toDataURL('image/png'), 'PNG', x, y, width, height, undefined, 'FAST');
  };

  for (let index = 0; index < captures.length; index += 2) {
    const left = captures[index];
    const right = captures[index + 1];
    const rowWidth = right ? columnWidth : contentWidth;
    const leftScale = rowWidth / (left.width / left.height);
    const rightScale = right ? columnWidth / (right.width / right.height) : 0;
    const naturalRowHeight = Math.max(leftScale, rightScale);
    const availableHeight = pageHeight - margin - cursorY;
    if (naturalRowHeight > availableHeight && cursorY > margin + 12) addReportHeader(false);

    const usableHeight = pageHeight - margin - cursorY;
    const fitScale = Math.min(1, usableHeight / naturalRowHeight);
    const leftWidth = rowWidth * fitScale;
    const leftHeight = (left.height / left.width) * leftWidth;
    addCardImage(left, margin, cursorY, leftWidth, leftHeight);

    if (right) {
      const rightWidth = columnWidth * fitScale;
      const rightHeight = (right.height / right.width) * rightWidth;
      addCardImage(right, margin + columnWidth + gap, cursorY, rightWidth, rightHeight);
    }

    cursorY += Math.max(leftHeight, right ? (right.height / right.width) * columnWidth * fitScale : 0) + gap;

  }

  // Small page numbers make multi-page reports easier to navigate.
  const pageCount = pdf.getNumberOfPages();
  for (let page = 1; page <= pageCount; page += 1) {
    pdf.setPage(page);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(130, 122, 112);
    pdf.text(`Page ${page} of ${pageCount}`, pageWidth - margin, pageHeight - 6, { align: 'right' });
  }

  const filename = draft.title.replace(/[^\w-]+/g, '_') || 'dashboard';
  pdf.save(`${filename}.pdf`);
}
