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
const GAP = 8;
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
  }
  if (parentKey === 'axisLine' || parentKey === 'axisTick' || parentKey === 'splitLine') {
    const lineStyle = (themed.lineStyle && typeof themed.lineStyle === 'object')
      ? { ...(themed.lineStyle as Record<string, unknown>), color: PDF_GRID }
      : { color: PDF_GRID };
    themed.lineStyle = lineStyle;
  }
  if (parentKey === 'legend') {
    const textStyle = (themed.textStyle && typeof themed.textStyle === 'object')
      ? { ...(themed.textStyle as Record<string, unknown>), color: PDF_TEXT }
      : { color: PDF_TEXT };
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
  let page = 1;
  let cursorY = addHeader(pdf, draft, page);
  const pageBottom = PAGE_H - MARGIN - 8;

  const nextPage = () => {
    pdf.addPage();
    page += 1;
    cursorY = addHeader(pdf, draft, page);
  };

  const ensureSpace = (height: number) => {
    if (cursorY + height > pageBottom) nextPage();
  };

  const addCardFrame = (x: number, y: number, width: number, height: number, title: string) => {
    pdf.setFillColor(255, 255, 255);
    pdf.setDrawColor(...LINE);
    pdf.roundedRect(x, y, width, height, 2.5, 2.5, 'FD');
    pdf.setFillColor(...ACCENT);
    pdf.roundedRect(x, y, 2, height, 1, 1, 'F');
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(10);
    pdf.setTextColor(...INK);
    const titleLines = textLines(pdf, title, width - 12, 10).slice(0, 2);
    pdf.text(titleLines, x + 7, y + 9);
    pdf.setDrawColor(...LINE);
    pdf.line(x + 6, y + 13 + (titleLines.length - 1) * 4.5, x + width - 6, y + 13 + (titleLines.length - 1) * 4.5);
  };

  const addKpi = (card: DashboardCard, x: number, width: number) => {
    const height = 43;
    ensureSpace(height);
    const top = cursorY;
    addCardFrame(x, top, width, height, card.title);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(8);
    pdf.setTextColor(...MUTED);
    pdf.text(card.kpi?.label ?? card.title, x + 7, top + 22);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(22);
    pdf.setTextColor(...ACCENT);
    const value = card.kpi?.value ?? '—';
    pdf.text(value, x + 7, top + 34, { maxWidth: width - 14 });
    if (card.kpi?.unit) {
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(9);
      pdf.setTextColor(...MUTED);
      pdf.text(card.kpi.unit, x + 8 + Math.min(width - 35, pdf.getTextWidth(value)), top + 34);
    }
    cursorY = top + height + GAP;
  };

  const addText = (card: DashboardCard, x: number, width: number) => {
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    const body = card.text?.body ?? '';
    const lines = textLines(pdf, body, width - 14, 9);
    const headingLines = card.text?.heading ? textLines(pdf, card.text.heading, width - 14, 11) : [];
    const height = Math.max(35, 18 + headingLines.length * 5 + lines.length * 4.5);
    ensureSpace(Math.min(height, 230));
    const top = cursorY;
    addCardFrame(x, top, width, Math.min(height, 230), card.title);
    let y = top + 21;
    if (headingLines.length) {
      pdf.setFont('helvetica', 'bold');
      pdf.setFontSize(10);
      pdf.setTextColor(...INK);
      pdf.text(headingLines, x + 7, y);
      y += headingLines.length * 4.5 + 2;
    }
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(9);
    pdf.setTextColor(...MUTED);
    const visibleLines = lines.slice(0, Math.max(1, Math.floor((Math.min(height, 230) - (y - top) - 6) / 4.5)));
    pdf.text(visibleLines, x + 7, y);
    cursorY = top + Math.min(height, 230) + GAP;
  };

  const addChart = async (card: DashboardCard, x: number, width: number) => {
    const chartData = getChartPayload(card.chart?.payloadKey) ?? card.chart;
    const titleLines = textLines(pdf, card.title, width - 12, 10).slice(0, 2);
    const chartHeight = width * 0.62;
    const chartTop = 19 + (titleLines.length - 1) * 4.5;\n    const height = chartTop + chartHeight + 8;
    ensureSpace(height);
    const top = cursorY;
    addCardFrame(x, top, width, height, card.title);
    if (!chartData) {
      pdf.setFont('helvetica', 'italic');
      pdf.setFontSize(9);
      pdf.setTextColor(...MUTED);
      pdf.text('Chart data is not available in this browser session.', x + 7, top + chartTop + 8);
    } else {
      const png = await renderChartPng(card);
      if (png) {
        pdf.addImage(png, 'PNG', x + 5, top + chartTop, width - 10, chartHeight, undefined, 'FAST');
      }
      pdf.setFont('helvetica', 'normal');
      pdf.setFontSize(7);
      pdf.setTextColor(...MUTED);
      const label = CHART_LABELS[chartData.chartType as keyof typeof CHART_LABELS] ?? chartData.chartType;
      pdf.text(label, x + 7, top + height - 4);
    }
    cursorY = top + height + GAP;
  };

  // Full-width report cards keep charts, KPIs and notes readable in print.
  for (const card of draft.cards) {
    if (card.type === 'chart') {
      await addChart(card, MARGIN, CONTENT_W);
    } else if (card.type === 'kpi') {
      addKpi(card, MARGIN, CONTENT_W);
    } else if (card.type === 'text') {
      addText(card, MARGIN, CONTENT_W);
    } else if (card.type === 'image') {
      const height = 76;
      ensureSpace(height);
      const top = cursorY;
      addCardFrame(MARGIN, top, CONTENT_W, height, card.title);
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
            const format = src.startsWith('data:image/png') ? 'PNG' : 'JPEG';
            const data = canvas.toDataURL(format === 'PNG' ? 'image/png' : 'image/jpeg', 0.92);
            const ratio = Math.min((CONTENT_W - 14) / image.naturalWidth, 48 / image.naturalHeight);
            const imageW = image.naturalWidth * ratio;
            const imageH = image.naturalHeight * ratio;
            pdf.addImage(data, format, MARGIN + (CONTENT_W - imageW) / 2, top + 18, imageW, imageH);
          }
        } catch {
          pdf.setFont('helvetica', 'italic');
          pdf.setFontSize(9);
          pdf.setTextColor(...MUTED);
          pdf.text('Image preview is unavailable in this browser session.', MARGIN + 7, top + 29);
        }
      }
      if (card.image?.caption) {
        pdf.setFont('helvetica', 'normal');
        pdf.setFontSize(8);
        pdf.setTextColor(...MUTED);
        pdf.text(card.image.caption, MARGIN + 7, top + height - 5, { maxWidth: CONTENT_W - 14 });
      }
      cursorY = top + height + GAP;
    }
  }

  const total = pdf.getNumberOfPages();
  for (let current = 1; current <= total; current += 1) {
    pdf.setPage(current);
    addPageNumber(pdf, current, total);
  }
  const filename = draft.title.replace(/[^\\w-]+/g, '_') || 'dashboard';
  pdf.save(`${filename}.pdf`);
}
