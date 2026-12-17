/**
 * Dashboard editor — a responsive grid workspace.
 * Cards: chart, KPI, text, image. Add, edit, resize, reorder, remove.
 * Drafts persist to localStorage. PDF export is browser-side (jsPDF) and
 * honestly labeled as such.
 */

import { useCallback, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { Button } from '@/components/common/Button';
import { Badge, DemoBadge } from '@/components/common/Badge';
import { Dialog } from '@/components/common/Dialog';
import { ErrorState, EmptyState } from '@/components/common/states';
import { useToast } from '@/components/common/Toast';
import { EChart } from '@/features/visualization/EChart';
import { buildOption } from '@/features/visualization/buildOption';
import { CHART_LABELS } from '@/features/visualization/chartLogic';
import { getChartPayload } from './dashboardModel';
import type { DashboardChartPayload } from './dashboardModel';
import {
  getDashboard,
  newCardId,
  saveDashboard,
} from './dashboardModel';
import type {
  CardSize,
  DashboardCard,
  DashboardDraft,
} from './dashboardModel';
import { exportDashboardToPdf } from './pdfExport';

const SIZE_LABELS: Record<CardSize, string> = {
  sm: 'Small',
  md: 'Medium',
  wide: 'Wide',
  lg: 'Large',
};

// Twelve-column layout supports four compact KPIs, two wide charts, or
// three medium visualizations per row without leaving unused grid columns.
const SIZE_CLASS: Record<CardSize, string> = {
  sm: 'col-span-6 md:col-span-3',
  // Medium and wide cards both occupy half the desktop canvas so charts
  // retain enough width for axis labels, legends and tooltips.
  md: 'col-span-12 md:col-span-6',
  wide: 'col-span-12 md:col-span-6',
  lg: 'col-span-12',
};

export default function DashboardEditorPage() {
  const { dashboardId = '' } = useParams();
  const { toast } = useToast();
  const [draft, setDraft] = useState<DashboardDraft | null>(() => getDashboard(dashboardId));
  const [addOpen, setAddOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [missingPayload, setMissingPayload] = useState(false);
  const gridRef = useRef<HTMLDivElement>(null);

  const update = useCallback((mutate: (current: DashboardDraft) => DashboardDraft) => {
    setDraft((current) => {
      if (!current) return current;
      const next = mutate(current);
      saveDashboard(next);
      return next;
    });
  }, []);

  const cards = draft?.cards ?? [];

  const addCard = useCallback(
    (card: DashboardCard) => {
      update((current) => ({ ...current, cards: [...current.cards, card] }));
      setAddOpen(false);
    },
    [update],
  );

  const moveCard = useCallback(
    (index: number, direction: -1 | 1) => {
      update((current) => {
        const next = [...current.cards];
        const target = index + direction;
        if (target < 0 || target >= next.length) return current;
        [next[index], next[target]] = [next[target], next[index]];
        return { ...current, cards: next };
      });
    },
    [update],
  );

  const resizeCard = useCallback(
    (cardId: string, size: CardSize) => {
      update((current) => ({
        ...current,
        cards: current.cards.map((card) => (card.id === cardId ? { ...card, size } : card)),
      }));
    },
    [update],
  );

  const removeCard = useCallback(
    (cardId: string) => {
      update((current) => ({ ...current, cards: current.cards.filter((card) => card.id !== cardId) }));
    },
    [update],
  );

  const renameCard = useCallback(
    (cardId: string, title: string) => {
      update((current) => ({
        ...current,
        cards: current.cards.map((card) => (card.id === cardId ? { ...card, title } : card)),
      }));
    },
    [update],
  );

  const handleExportPdf = useCallback(async () => {
    if (!draft || !gridRef.current) return;
    setExporting(true);
    try {
      await exportDashboardToPdf(draft, gridRef.current);
      toast('PDF exported (browser-side rendering)', 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'PDF export failed', 'error');
    } finally {
      setExporting(false);
    }
  }, [draft, toast]);

  if (!draft) {
    return (
      <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
        <ErrorState
          title="Dashboard not found"
          message="No local draft exists with that id. Dashboards are stored per-browser."
        />
        <div className="text-center">
          <Link to="/dashboards" className="text-sm font-medium text-accent hover:underline">
            ← Back to Dashboards
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto w-full max-w-[1760px] px-4 pb-16 sm:px-6 lg:px-8 2xl:px-10">
      {/* Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-4 pt-6">
        <div className="min-w-0">
          <input
            value={draft.title}
            onChange={(event) => {
              const title = event.target.value;
              setDraft((current) => (current ? { ...current, title } : current));
            }}
            onBlur={() => update((current) => ({ ...current }))}
            aria-label="Dashboard title"
            className="w-full max-w-md truncate rounded border border-transparent bg-transparent font-display text-2xl text-text hover:border-border focus:border-accent focus:outline-none"
          />
          <p className="mono-readout mt-0.5 text-[11px] text-text-3">
            local draft · {cards.length} card{cards.length === 1 ? '' : 's'} · saved {new Date(draft.updatedAt).toLocaleTimeString('en-US')}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="secondary" size="sm" onClick={() => setAddOpen(true)}>
            <svg viewBox="0 0 14 14" className="size-3.5" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M7 2v10M2 7h10" strokeLinecap="round" />
            </svg>
            Add card
          </Button>
          <Button variant="secondary" size="sm" onClick={handleExportPdf} loading={exporting}>
            Export PDF
          </Button>
        </div>
      </div>

      {draft.description && (
        <p className="pb-4 text-sm text-text-2">{draft.description}</p>
      )}

      <DashboardOverview cards={cards} />

      {/* Grid */}
      {cards.length === 0 ? (
        <div className="rounded-lg border border-dashed border-border">
          <EmptyState
            title="An empty canvas"
            description="Add charts from the AI Analyst, or place KPI cards, notes and images directly here."
            showField={false}
            action={<Button onClick={() => setAddOpen(true)}>Add your first card</Button>}
          />
        </div>
      ) : (
        <div
          ref={gridRef}
          className="grid grid-cols-12 auto-rows-[minmax(132px,auto)] items-stretch gap-4 xl:gap-5"
          aria-label="Dashboard cards"
        >
          {cards.map((card, index) => (
            <DashboardCardView
              key={card.id}
              card={card}
              index={index}
              total={cards.length}
              onMove={moveCard}
              onResize={resizeCard}
              onRemove={removeCard}
              onRename={renameCard}
              onMissingPayload={() => setMissingPayload(true)}
            />
          ))}
        </div>
      )}

      <AddCardDialog
        open={addOpen}
        onClose={() => setAddOpen(false)}
        onAdd={addCard}
        existingDrafts={cards.some((card) => card.type === 'chart')}
      />

      <Dialog open={missingPayload} onClose={() => setMissingPayload(false)} title="Chart data unavailable">
        <p className="text-sm text-text-2">
          This chart's full data payload lives in the session that created it and is no
          longer in memory. Remove the card and re-add the chart from the AI Analyst to
          restore its data.
        </p>
      </Dialog>
    </div>
  );
}

/* ================= Card view ================= */

function DashboardCardView({
  card,
  index,
  total,
  onMove,
  onResize,
  onRemove,
  onRename,
  onMissingPayload,
}: {
  card: DashboardCard;
  index: number;
  total: number;
  onMove: (index: number, direction: -1 | 1) => void;
  onResize: (cardId: string, size: CardSize) => void;
  onRemove: (cardId: string) => void;
  onRename: (cardId: string, title: string) => void;
  onMissingPayload: () => void;
}) {
  const [editingTitle, setEditingTitle] = useState(false);

  return (
    <section
      className={`${card.type === 'chart' && card.size === 'sm' ? 'col-span-12 md:col-span-6' : SIZE_CLASS[card.size]} ${card.type === 'kpi' ? 'self-start' : 'self-stretch'} flex min-w-0 flex-col overflow-hidden rounded-xl border border-border/80 bg-surface shadow-1 transition-shadow duration-200 hover:shadow-2`}
      aria-label={`Card: ${card.title}`}
    >
      <header className="flex min-h-12 items-center justify-between gap-2 border-b border-border/70 bg-surface-2/35 px-4 py-2.5">
        {editingTitle ? (
          <input
            autoFocus
            value={card.title}
            onChange={(event) => onRename(card.id, event.target.value)}
            onBlur={() => setEditingTitle(false)}
            onKeyDown={(event) => event.key === 'Enter' && setEditingTitle(false)}
            aria-label="Card title"
            className="w-full rounded border border-accent/50 bg-surface px-1.5 py-0.5 text-[13px] text-text outline-none"
          />
        ) : (
          <button
            onClick={() => setEditingTitle(true)}
            title="Click to edit card title"
            className="min-w-0 flex-1 whitespace-normal break-words text-left text-[13.5px] font-medium leading-snug text-text hover:text-accent line-clamp-2"
          >
            {card.title}
          </button>
        )}
        <div className="flex shrink-0 items-center gap-0.5">
          <CardMenu
            card={card}
            onResize={(size) => onResize(card.id, size)}
          />
          <button
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            aria-label={`Move ${card.title} earlier`}
            className="rounded p-1 text-text-3 hover:bg-surface-2 hover:text-text disabled:opacity-30"
          >
            <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="m2.5 7.5 3.5-3 3.5 3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            aria-label={`Move ${card.title} later`}
            className="rounded p-1 text-text-3 hover:bg-surface-2 hover:text-text disabled:opacity-30"
          >
            <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
              <path d="m2.5 4.5 3.5 3 3.5-3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
          </button>
          <button
            onClick={() => onRemove(card.id)}
            aria-label={`Remove ${card.title}`}
            className="rounded p-1 text-text-3 hover:bg-caution-soft hover:text-caution"
          >
            <svg viewBox="0 0 12 12" className="size-3" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <path d="M2 2l8 8M10 2l-8 8" strokeLinecap="round" />
            </svg>
          </button>
        </div>
      </header>
      <div className="min-h-0 min-w-0 flex-1 p-3.5 sm:p-4">
        <CardBodyView card={card} onMissingPayload={onMissingPayload} />
      </div>
    </section>
  );
}

function CardMenu({ card, onResize }: { card: DashboardCard; onResize: (size: CardSize) => void }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="relative">
      <button
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        aria-label={`Resize ${card.title}`}
        className="rounded p-1 text-text-3 hover:bg-surface-2 hover:text-text"
      >
        <svg viewBox="0 0 12 12" className="size-3" fill="currentColor" aria-hidden="true">
          <circle cx="2" cy="6" r="1.1" />
          <circle cx="6" cy="6" r="1.1" />
          <circle cx="10" cy="6" r="1.1" />
        </svg>
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-10" onClick={() => setOpen(false)} aria-hidden="true" />
          <div role="menu" className="absolute right-0 z-20 mt-1 w-28 rounded-md border border-border bg-surface py-1 shadow-2">
            {(Object.keys(SIZE_LABELS) as CardSize[]).map((size) => (
              <button
                key={size}
                role="menuitem"
                onClick={() => {
                  onResize(size);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between px-2.5 py-1.5 text-left text-[12.5px] hover:bg-surface-2 ${
                  card.size === size ? 'font-medium text-accent' : 'text-text-2'
                }`}
              >
                {SIZE_LABELS[size]}
                {card.size === size && (
                  <svg viewBox="0 0 12 12" className="size-3" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                    <path d="m2 6.5 2.5 2.5L10 3.5" strokeLinecap="round" strokeLinejoin="round" />
                  </svg>
                )}
              </button>
            ))}
          </div>
        </>
      )}
    </div>
  );
}

function CardBodyView({ card, onMissingPayload }: { card: DashboardCard; onMissingPayload: () => void }) {
  switch (card.type) {
    case 'kpi': {
      const tone = card.kpi?.tone ?? 'measure';
      const toneClass = tone === 'positive' ? 'bg-positive' : tone === 'accent' ? 'bg-accent' : tone === 'ai' ? 'bg-ai' : tone === 'neutral' ? 'bg-text-3' : 'bg-measure';
      const valueClass = tone === 'positive' ? 'text-positive' : tone === 'accent' ? 'text-accent' : tone === 'ai' ? 'text-ai' : tone === 'neutral' ? 'text-text' : 'text-measure';
      return (
        <div className="flex min-h-32 flex-col justify-start">
          <div className={`h-1 w-10 rounded-full ${toneClass}`} />
          <div className="mt-4 min-w-0">
            <p className="truncate text-[11px] font-semibold uppercase tracking-[0.12em] text-text-3">{card.kpi?.label ?? card.title}</p>
            <p className={`mt-2 truncate font-display text-[clamp(1.8rem,3vw,2.5rem)] leading-none tabular-nums ${valueClass}`} title={card.kpi?.value ?? '—'}>
              {card.kpi?.value ?? '—'}
              {card.kpi?.unit && <span className="ml-1.5 text-sm font-normal text-text-3">{card.kpi.unit}</span>}
            </p>
          </div>
        </div>
      );
    }

    case 'text':
      return (
        <div className="px-1 py-1">
          {card.text?.heading && (
            <h4 className="font-display text-[15px] text-text">{card.text.heading}</h4>
          )}
          <p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-text-2">
            {card.text?.body}
          </p>
        </div>
      );

    case 'image':
      return <ImageCardBody card={card} />;

    case 'chart':
      return <ChartCardBody card={card} onMissingPayload={onMissingPayload} />;

    default:
      return null;
  }
}

function ImageCardBody({ card }: { card: DashboardCard }) {
  const [failed, setFailed] = useState(false);
  const src = card.image?.src;
  return (
    <figure>
      {src && !failed ? (
        <img
          src={src}
          alt={card.image?.caption || card.title}
          onError={() => setFailed(true)}
          className="max-h-56 w-full rounded-md border border-border object-contain"
        />
      ) : (
        <div className="flex h-28 items-center justify-center rounded-md border border-dashed border-border text-[12px] text-text-3">
          Image preview expired (session-only)
        </div>
      )}
      {card.image?.caption && (
        <figcaption className="mt-1.5 text-center text-[11.5px] text-text-3">
          {card.image.caption}
        </figcaption>
      )}
    </figure>
  );
}

function ChartCardBody({ card, onMissingPayload }: { card: DashboardCard; onMissingPayload: () => void }) {
  // Prefer the live session payload, then fall back to the serialized chart
  // stored in the dashboard draft so charts survive a page refresh.
  const payload: DashboardChartPayload | undefined =
    getChartPayload(card.chart?.payloadKey) ?? card.chart;

  const option = useMemo(() => {
    if (!payload) return null;
    const result = {
      kind: payload.result.kind,
      title: payload.result.title,
      value: payload.result.value,
      labels: payload.result.labels,
      series: payload.result.series,
      isTimeSeries: payload.result.isTimeSeries,
      meta: payload.result.meta,
      warnings: payload.result.warnings,
    } as Parameters<typeof buildOption>[0];
    return buildOption(result, payload.chartType as Parameters<typeof buildOption>[1]);
  }, [payload]);

  if (!payload || !option) {
    return (
      <button
        onClick={onMissingPayload}
        className="flex h-full w-full flex-col items-center justify-center gap-2 rounded-md border border-dashed border-border py-6 text-center"
      >
        <svg width="30" height="30" viewBox="0 0 30 30" fill="none" aria-hidden="true">
          <circle cx="15" cy="15" r="11" stroke="var(--border-strong)" strokeDasharray="3 4" />
          <path d="M11 19l4-8 4 5" stroke="var(--text-3)" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
        <span className="text-[12px] text-text-3">Chart data out of session — click to learn more</span>
      </button>
    );
  }

  const chartHeight = card.size === 'sm' ? 310 : card.size === 'md' ? 360 : card.size === 'wide' ? 380 : 420;

  return (
    <div className="flex h-full min-h-56 min-w-0 flex-col">
      <div className="flex flex-wrap items-center gap-1.5 pb-2">
        {payload.result.meta.source === 'demo' ? <DemoBadge /> : <Badge tone="positive">Live</Badge>}
        <Badge>{CHART_LABELS[payload.chartType as keyof typeof CHART_LABELS] ?? payload.chartType}</Badge>
      </div>
      <div className="min-h-[260px] min-w-0 flex-1 overflow-hidden rounded-md">
        <EChart option={option} height={chartHeight} ariaLabel={`${card.title} chart`} />
      </div>
    </div>
  );
}

/* ================= Add card dialog ================= */

function AddCardDialog({
  open,
  onClose,
  onAdd,
  existingDrafts,
}: {
  open: boolean;
  onClose: () => void;
  onAdd: (card: DashboardCard) => void;
  existingDrafts: boolean;
}) {
  const { toast } = useToast();
  const [mode, setMode] = useState<'kpi' | 'text' | 'image'>('kpi');
  const [kpiLabel, setKpiLabel] = useState('Key metric');
  const [kpiValue, setKpiValue] = useState('');
  const [kpiTone, setKpiTone] = useState<'neutral' | 'measure' | 'accent' | 'positive' | 'ai'>('measure');
  const [textHeading, setTextHeading] = useState('');
  const [textBody, setTextBody] = useState('');
  const [imageCaption, setImageCaption] = useState('');
  const [imageSrc, setImageSrc] = useState<string | null>(null);
  const imageInputRef = useRef<HTMLInputElement>(null);

  function reset() {
    setKpiLabel('Key metric');
    setKpiValue('');
    setTextHeading('');
    setTextBody('');
    setImageCaption('');
    setImageSrc(null);
  }

  function submit() {
    if (mode === 'kpi') {
      if (!kpiValue.trim()) {
        toast('Enter a value for the KPI card', 'error');
        return;
      }
      onAdd({
        id: newCardId(),
        type: 'kpi',
        size: 'sm',
        title: kpiLabel.trim() || 'KPI',
        kpi: { label: kpiLabel.trim() || 'Key metric', value: kpiValue.trim(), tone: kpiTone },
      });
    } else if (mode === 'text') {
      onAdd({
        id: newCardId(),
        type: 'text',
        size: 'md',
        title: textHeading.trim() || 'Note',
        text: { heading: textHeading.trim(), body: textBody.trim() },
      });
    } else {
      if (!imageSrc) {
        toast('Choose a PNG or JPG image first', 'error');
        return;
      }
      onAdd({
        id: newCardId(),
        type: 'image',
        size: 'md',
        title: imageCaption.trim() || 'Image',
        image: { src: imageSrc, caption: imageCaption.trim() },
      });
    }
    reset();
  }

  function handleImageFile(files: FileList | null) {
    const file = files?.[0];
    if (!file) return;
    if (!['image/png', 'image/jpeg'].includes(file.type)) {
      toast('Only PNG and JPG images are supported', 'error');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast('Image exceeds 5 MB', 'error');
      return;
    }
    setImageSrc(URL.createObjectURL(file));
  }

  return (
    <Dialog
      open={open}
      onClose={onClose}
      title="Add card"
      footer={
        <>
          <Button variant="ghost" onClick={onClose}>Cancel</Button>
          <Button onClick={submit}>Add to dashboard</Button>
        </>
      }
    >
      {/* Card kind tabs */}
      <div role="tablist" aria-label="Card type" className="mb-4 flex gap-1.5">
        {(['kpi', 'text', 'image'] as const).map((kind) => (
          <button
            key={kind}
            role="tab"
            aria-selected={mode === kind}
            onClick={() => setMode(kind)}
            className={`rounded-full border px-3 py-1.5 text-[13px] ${
              mode === kind
                ? 'border-accent bg-accent-soft font-medium text-accent'
                : 'border-border text-text-2 hover:border-border-strong'
            }`}
          >
            {kind === 'kpi' ? 'KPI card' : kind === 'text' ? 'Text block' : 'Image'}
          </button>
        ))}
      </div>

      {mode === 'kpi' && (
        <div className="space-y-3">
          <label className="block text-[13px] font-medium text-text-2" htmlFor="kpi-label">
            Label
            <input
              id="kpi-label"
              value={kpiLabel}
              onChange={(event) => setKpiLabel(event.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
              placeholder="Total revenue"
            />
          </label>
          <label className="block text-[13px] font-medium text-text-2" htmlFor="kpi-value">
            Value
            <input
              id="kpi-value"
              value={kpiValue}
              onChange={(event) => setKpiValue(event.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 font-mono text-sm text-text"
              placeholder="62,018.65"
            />
          </label>
          <fieldset>
            <legend className="text-[13px] font-medium text-text-2">Tone</legend>
            <div className="mt-1.5 flex gap-1.5">
              {(['neutral', 'measure', 'accent', 'positive', 'ai'] as const).map((tone) => (
                <button
                  key={tone}
                  type="button"
                  aria-pressed={kpiTone === tone}
                  onClick={() => setKpiTone(tone)}
                  className={`rounded-full border px-2.5 py-1 text-[12px] capitalize ${
                    kpiTone === tone ? 'border-accent bg-accent-soft text-accent' : 'border-border text-text-2'
                  }`}
                >
                  {tone}
                </button>
              ))}
            </div>
          </fieldset>
          <p className="text-xs text-text-3">
            For metrics computed from real data, add them via the AI Analyst's chart panel
            instead — hand-typed values are not verified analytics.
          </p>
        </div>
      )}

      {mode === 'text' && (
        <div className="space-y-3">
          <label className="block text-[13px] font-medium text-text-2" htmlFor="text-heading">
            Heading (optional)
            <input
              id="text-heading"
              value={textHeading}
              onChange={(event) => setTextHeading(event.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
              placeholder="Key findings"
            />
          </label>
          <label className="block text-[13px] font-medium text-text-2" htmlFor="text-body">
            Body
            <textarea
              id="text-body"
              rows={5}
              value={textBody}
              onChange={(event) => setTextBody(event.target.value)}
              className="mt-1 w-full resize-y rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
              placeholder="Notes, key findings, section descriptions…"
            />
          </label>
        </div>
      )}

      {mode === 'image' && (
        <div className="space-y-3">
          <div
            role="button"
            tabIndex={0}
            aria-label="Choose a PNG or JPG image"
            onClick={() => imageInputRef.current?.click()}
            onKeyDown={(event) => {
              if (event.key === 'Enter' || event.key === ' ') {
                event.preventDefault();
                imageInputRef.current?.click();
              }
            }}
            className="flex cursor-pointer flex-col items-center justify-center rounded-lg border-2 border-dashed border-border px-4 py-6 hover:border-border-strong"
          >
            {imageSrc ? (
              <img src={imageSrc} alt="Selected preview" className="max-h-40 rounded-md border border-border" />
            ) : (
              <>
                <svg width="34" height="34" viewBox="0 0 34 34" fill="none" aria-hidden="true">
                  <rect x="4" y="6" width="26" height="22" rx="2" stroke="var(--border-strong)" />
                  <circle cx="12" cy="14" r="2.4" fill="var(--measure)" />
                  <path d="m8 24 6-7 5 5 4-3 3 3" stroke="var(--copper)" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                <p className="mt-2 text-[13px] text-text-2">Choose a PNG or JPG (max 5 MB)</p>
              </>
            )}
            <input
              ref={imageInputRef}
              type="file"
              accept="image/png,image/jpeg"
              className="sr-only"
              onChange={(event) => handleImageFile(event.target.files)}
            />
          </div>
          <label className="block text-[13px] font-medium text-text-2" htmlFor="img-caption">
            Caption
            <input
              id="img-caption"
              value={imageCaption}
              onChange={(event) => setImageCaption(event.target.value)}
              className="mt-1 w-full rounded-md border border-border bg-surface px-3 py-2 text-sm text-text"
              placeholder="Figure 1 — regional comparison"
            />
          </label>
          <p className="text-xs leading-relaxed text-text-3">
            Images preview from your browser session. They are not uploaded to the backend —
            after a page refresh the card keeps its caption and shows a placeholder.
          </p>
        </div>
      )}

      {existingDrafts && mode === 'kpi' && (
        <p className="mt-3 rounded-md border border-border bg-surface-2/60 px-3 py-2 text-xs text-text-2">
          Tip: charts you add from the AI Analyst carry their live data automatically.
        </p>
      )}
    </Dialog>
  );
}


/* ================= Executive overview ================= */

function DashboardOverview({ cards }: { cards: DashboardCard[] }) {
  const chartCards = cards.filter((card) => card.type === 'chart' && card.chart);
  const firstPayload = chartCards
    .map((card) => getChartPayload(card.chart?.payloadKey) ?? card.chart)
    .find((payload) => payload?.result.kind === 'series' && payload.result.series.length > 0);
  const values = firstPayload?.result.series[0].values.filter(
    (value): value is number => typeof value === 'number' && Number.isFinite(value),
  ) ?? [];
  const labels = firstPayload?.result.labels ?? [];
  const points = labels.map((label, index) => ({ label, value: firstPayload?.result.series[0].values[index] }))
    .filter((point): point is { label: string; value: number } => typeof point.value === 'number' && Number.isFinite(point.value));
  const total = values.reduce((sum, value) => sum + value, 0);
  const highest = points.reduce<{ label: string; value: number } | null>((best, point) => !best || point.value > best.value ? point : best, null);
  const lowest = points.reduce<{ label: string; value: number } | null>((best, point) => !best || point.value < best.value ? point : best, null);
  const format = (value: number) => value.toLocaleString('en-US', { maximumFractionDigits: 2 });
  const metrics = [
    { label: 'Visualizations', value: String(chartCards.length), detail: 'Charts in this workspace', tone: 'accent' },
    { label: 'Categories', value: String(labels.length), detail: firstPayload?.result.meta.groupBy ? 'By ' + firstPayload.result.meta.groupBy : 'In the first chart', tone: 'neutral' },
    { label: highest ? 'Top category' : 'Total value', value: highest ? highest.label : values.length ? format(total) : '—', detail: highest ? format(highest.value) : values.length ? 'Sum of first chart values' : 'Add a chart to see metrics', tone: 'positive' },
    { label: lowest ? 'Lowest category' : 'Dataset', value: lowest ? lowest.label : firstPayload?.result.meta.datasetName ?? '—', detail: lowest ? format(lowest.value) : 'Source of chart data', tone: 'measure' },
  ] as const;
  return (
    <section className="mb-6" aria-label="Dashboard overview">
      <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-accent">Executive overview</p>
          <h2 className="mt-1 font-display text-lg text-text">Your data at a glance</h2>
        </div>
        <p className="text-[11px] text-text-3">Metrics are calculated from the first available chart</p>
      </div>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {metrics.map((metric) => (
          <div key={metric.label} className="min-w-0 rounded-xl border border-border/80 bg-surface px-4 py-3.5 shadow-1">
            <p className="truncate text-[10px] font-semibold uppercase tracking-[0.12em] text-text-3">{metric.label}</p>
            <p className={`mt-2 truncate font-display text-[23px] leading-tight tabular-nums ${metric.tone === 'accent' ? 'text-accent' : metric.tone === 'positive' ? 'text-positive' : metric.tone === 'measure' ? 'text-measure' : 'text-text'}`} title={metric.value}>{metric.value}</p>
            <p className="mt-1 truncate text-[11px] text-text-3" title={metric.detail}>{metric.detail}</p>
          </div>
        ))}
      </div>
    </section>
  );
}
