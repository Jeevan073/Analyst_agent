/**
 * Dashboard PDF export.
 *
 * Builds a report from the dashboard's underlying card data. Charts are
 * rendered from their ECharts options in an isolated off-screen instance;
 * dashboard DOM screenshots are never used.
 */
import * as echarts from 'echarts/core';
import { jsPDF } from 'jspdf';
import { buildOption } from '@/features/visualization/buildOption';
import type { NormalizedResult } from '@/types/analysis';
import { CHART_LABELS } from '@/features/visualization/chartLogic';
import { getChartPayload } from './dashboardModel';
import type { DashboardCard, DashboardDraft } from './dashboardModel';
// Ensure ECharts chart types and canvas renderer are registered before PDF rendering.
import '@/features/visualization/EChart';

const PAGE_W = 210;
const PAGE_H = 297;
const MARGIN = 16;
const CONTENT_W = PAGE_W - MARGIN * 2;
const INK = [43, 36, 31] as const;
const MUTED = [112, 103, 92] as const;
const LINE = [224, 216, 204] as const;
const ACCENT = [188, 75, 38] as const;
const PDF_SURFACE = '#ffffff';
const PDF_TEXT = '#403830';
const PDF_GRID = '#e8e2da';

function textLines(pdf: jsPDF, value: string, width: number, fontSize: number): string[] {
  pdf.setFontSize(fontSize);
  return pdf.splitTextToSize(value || '', width) as string[];
}

function addHeader(pdf: jsPDF, draft: DashboardDraft, page: number) {
  pdf.setTextColor(...INK);
  pdf.setFont('helvetica', 'bold');
  pdf.setFontSize(page === 1 ? 21 : 12);
  pdf.text(page === 1 ? draft.title : draft.title, MARGIN, page === 1 ? 22 : 17);
  if (page === 1 && draft.description) {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.setTextColor(...MUTED);
    const lines = textLines(pdf, draft.description, CONTENT_W, 10);
    pdf.text(lines, MARGIN, 30);
  }
  const metaY = page === 1 ? (draft.description ? 30 + textLines(pdf, draft.description, CONTENT_W, 10).length * 5 + 3 : 31) : 22;
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text(`MERIDIAN ANALYTICS  ·  ${draft.cards.length} CARDS  ·  ${new Date().toLocaleDateString()}`, MARGIN, metaY);
  pdf.setDrawColor(...LINE);
  pdf.line(MARGIN, metaY + 5, PAGE_W - MARGIN, metaY + 5);
  return metaY + 12;
}

function applyPdfChartTheme(value: unknown, parentKey = ''): unknown {
  if (Array.isArray(value)) return value.map((item) => applyPdfChartTheme(item, parentKey));
  if (!value || typeof value !== 'object') return value;

  const source = value as Record<string, unknown>;
  const themed: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(source)) {
    themed[key] = applyPdfChartTheme(child, key);
  }

  if (parentKey === 'axisLabel' || parentKey === 'textStyle' || parentKey === 'axisName' || parentKey === 'nameTextStyle') {
    themed.color = PDF_TEXT;
    const currentSize = typeof themed.fontSize === 'number' ? themed.fontSize : 10;
    themed.fontSize = Math.max(currentSize, 12);
  }
  if (parentKey === 'axisLine' || parentKey === 'axisTick' || parentKey === 'splitLine') {
    const lineStyle = (themed.lineStyle && typeof themed.lineStyle === 'object')
      ? { ...(themed.lineStyle as Record<string, unknown>), color: PDF_GRID }
      : { color: PDF_GRID };
    themed.lineStyle = lineStyle;
  }
  if (parentKey === 'legend') {
    const textStyle: Record<string, unknown> = (themed.textStyle && typeof themed.textStyle === 'object')
      ? { ...(themed.textStyle as Record<string, unknown>), color: PDF_TEXT }
      : { color: PDF_TEXT };
    const currentSize = typeof textStyle.fontSize === 'number' ? textStyle.fontSize : 10;
    textStyle.fontSize = Math.max(currentSize, 12);
    themed.textStyle = textStyle;
  }
  return themed;
}

async function renderChartPng(card: DashboardCard): Promise<string | null> {
  const payload = getChartPayload(card.chart?.payloadKey) ?? card.chart;
  if (!payload) return null;
  const result = payload.result as NormalizedResult;
  const option = buildOption(result, payload.chartType as Parameters<typeof buildOption>[1]);
  const width = 1000;
  const height = 620;
  const host = document.createElement('div');
  host.style.cssText = `position:fixed;left:-12000px;top:0;width:${width}px;height:${height}px;background:${PDF_SURFACE};`;
  document.body.appendChild(host);
  let chart: echarts.ECharts | null = null;
  try {
    chart = echarts.init(host, undefined, { renderer: 'canvas', width, height, devicePixelRatio: 2 });
    chart.setOption({
      ...applyPdfChartTheme(option) as object,
      backgroundColor: PDF_SURFACE,
      animation: false,
    }, true);
    chart.resize({ width, height, animation: { duration: 0 } });
    return chart.getDataURL({ type: 'png', pixelRatio: 2, backgroundColor: PDF_SURFACE });
  } finally {
    chart?.dispose();
    host.remove();
  }
}

function addPageNumber(pdf: jsPDF, page: number, total: number) {
  pdf.setFont('helvetica', 'normal');
  pdf.setFontSize(8);
  pdf.setTextColor(...MUTED);
  pdf.text(`Meridian  ·  Page ${page} of ${total}`, PAGE_W - MARGIN, PAGE_H - 8, { align: 'right' });
}

export async function exportDashboardToPdf(draft: DashboardDraft, _gridElement: HTMLElement): Promise<void> {
  if (draft.cards.length === 0) throw new Error('There are no dashboard cards to export.');
  if (document.fonts?.ready) await document.fonts.ready;

  const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4', compress: true });
  const columnGap = 7;
  const columnW = (CONTENT_W - columnGap) / 2;
  const pageBottom = PAGE_H - MARGIN - 13;
  let page = 1;
  let cursorY = addHeader(pdf, draft, page);

  const nextPage = () => {
    pdf.addPage();
    page += 1;
    cursorY = addHeader(pdf, draft, page);
  };

  const titleHeight = (title: string, width: number) => {
    return Math.max(1, textLines(pdf, title, width - 12, 9).length > 2 ? 2 : textLines(pdf, title, width - 12, 9).length);
  };

  const measureCard = (card: DashboardCard, width: number): number => {
    const titleLines = titleHeight(card.title, width);
    if (card.type === 'chart') return 19 + (titleLines - 1) * 4 + width * 0.72 + 10;
    if (card.type === 'kpi') return 56;
    if (card.type === 'image') return 83;
    const bodyLines = textLines(pdf, card.text?.body ?? '', width - 14, 8).length;
    const headingLines = card.text?.heading ? textLines(pdf, card.text.heading, width - 14, 9).length : 0;
    return Math.min(105, Math.max(43, 25 + headingLines * 4.5 + bodyLines * 4));
  };

  const drawFrame = (x: number, y: number, width: number, height: number, title: string) => {
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...LINE);
    pdf.setLineWidth(0.35);
    pdf.roundedRect(x, y, width, height, 2.2, 2.2, 'FD');
    pdf.setFillColor(...ACCENT);
    pdf.roundedRect(x, y, 1.7, height, 0.8, 0.8, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(9);
    pdf.setTextColor(...INK);
    const lines = textLines(pdf, title, width - 13, 9).slice(0, 2);
    pdf.text(lines, x + 6, y + 8);
    const dividerY = y + 12 + (lines.length - 1) * 4;
    pdf.setDrawColor(...LINE);
    pdf.line(x + 6, dividerY, x + width - 5, dividerY);
    return dividerY + 4;
  };

  const drawCard = async (card: DashboardCard, x: number, y: number, width: number, height: number) => {
    const contentY = drawFrame(x, y, width, height, card.title);
    if (card.type === 'chart') {
      const chartData = getChartPayload(card.chart?.payloadKey) ?? card.chart;
      if (!chartData) {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(...MUTED);
        pdf.text('Chart data is unavailable.', x + 6, contentY + 8);
        return;
      }
      const png = await renderChartPng(card);
      if (png) {
        const chartHeight = Math.max(30, height - (contentY - y) - 10);
        pdf.addImage(png, 'PNG', x + 4, contentY, width - 8, chartHeight, undefined, 'FAST');
      }
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(...MUTED);
      const label = CHART_LABELS[chartData.chartType as keyof typeof CHART_LABELS] ?? chartData.chartType;
      pdf.text(label, x + 6, y + height - 4);
      return;
    }

    if (card.type === 'kpi') {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...MUTED);
      pdf.text(card.kpi?.label ?? card.title, x + 6, contentY + 5);
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(20);
      pdf.setTextColor(...ACCENT);
      const rawValue = card.kpi?.value ?? '—';
      const numericValue = typeof rawValue === 'string' && rawValue.trim() !== '' ? Number(rawValue.replace(/,/g, '')) : Number.NaN;
      const value = Number.isFinite(numericValue)
        ? new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 }).format(numericValue)
        : rawValue;
      pdf.text(value, x + 6, Math.min(y + height - 8, contentY + 18), { maxWidth: width - 12 });
      if (card.kpi?.unit) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(...MUTED);
        pdf.text(card.kpi.unit, x + 7 + Math.min(width - 28, pdf.getTextWidth(value)), Math.min(y + height - 8, contentY + 18));
      }
      return;
    }

    if (card.type === 'text') {
      let textY = contentY + 2;
      if (card.text?.heading) {
        pdf.setFont('helvetica', 'bold');
        pdf.setFontSize(9);
        pdf.setTextColor(...INK);
        const heading = textLines(pdf, card.text.heading, width - 13, 9);
        pdf.text(heading, x + 6, textY);
        textY += heading.length * 4 + 2;
      }
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(8);
      pdf.setTextColor(...MUTED);
      const availableLines = Math.max(1, Math.floor((y + height - textY - 5) / 4));
      pdf.text(textLines(pdf, card.text?.body ?? '', width - 13, 8).slice(0, availableLines), x + 6, textY);
      return;
    }

    const src = card.image?.src;
    if (src) {
      try {
        const image = new Image();
        image.src = src;
        await image.decode();
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d');
        if (context) {
          context.drawImage(image, 0, 0);
          const isPng = src.startsWith('data:image/png');
          const data = canvas.toDataURL(isPng ? 'image/png' : 'image/jpeg', 0.92);
          const captionSpace = card.image?.caption ? 12 : 5;
          const ratio = Math.min((width - 12) / image.naturalWidth, (height - (contentY - y) - captionSpace) / image.naturalHeight);
          const imageW = image.naturalWidth * ratio;
          const imageH = image.naturalHeight * ratio;
          pdf.addImage(data, isPng ? 'PNG' : 'JPEG', x + (width - imageW) / 2, contentY, imageW, imageH);
        }
      } catch {
        pdf.setFont('helvetica', 'italic');
        pdf.setFontSize(8);
        pdf.setTextColor(...MUTED);
        pdf.text('Image preview is unavailable.', x + 6, contentY + 8);
      }
    }
    if (card.image?.caption) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(...MUTED);
      pdf.text(card.image.caption, x + 6, y + height - 5, { maxWidth: width - 12 });
    }
  };

  // Place cards in balanced two-column rows; each card remains intact on one page.
  for (let index = 0; index < draft.cards.length; index += 2) {
    const left = draft.cards[index];
    const right = draft.cards[index + 1];
    const leftHeight = measureCard(left, columnW);
    const rightHeight = right ? measureCard(right, columnW) : 0;
    const rowHeight = Math.max(leftHeight, rightHeight);
    if (cursorY + rowHeight > pageBottom) nextPage();

    await drawCard(left, MARGIN, cursorY, columnW, leftHeight);
    if (right) await drawCard(right, MARGIN + columnW + columnGap, cursorY, columnW, rightHeight);
    cursorY += rowHeight + columnGap;
  }

  const total = pdf.getNumberOfPages();
  for (let current = 1; current <= total; current += 1) {
    pdf.setPage(current);
    addPageNumber(pdf, current, total);
  }
  const filename = draft.title.replace(/[^\\w-]+/g, '_') || 'dashboard';
  pdf.save(`${filename}.pdf`);
}
