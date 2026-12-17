import { useMemo, useState } from 'react';
import type { EChartsCoreOption } from 'echarts/core';
import type { EdaResponse } from '@/types/api';
import { Card, CardBody, CardHeader } from '@/components/common/Card';
import { EChart, chartTheme } from '@/features/visualization/EChart';

type Mode = 'histogram' | 'boxplot' | 'bar' | 'donut' | 'scatter' | 'heatmap';

export function EdaSmartExplorer({ data, bins, onBinsChange }: { data: EdaResponse; bins: number; onBinsChange: (value: number) => void }) {
  const nums = data.numeric_summary.map(x => x.column);
  const cats = data.categorical_summary.map(x => x.column);
  const [mode, setMode] = useState<Mode>(nums.length > 1 ? 'scatter' : cats.length ? 'bar' : 'histogram');
  const [x, setX] = useState(nums[0] ?? '');
  const [y, setY] = useState(nums[1] ?? '');
  const [cat, setCat] = useState(cats[0] ?? '');
  const modes: Mode[] = [...(nums.length ? ['histogram','boxplot'] as Mode[] : []), ...(cats.length ? ['bar','donut'] as Mode[] : []), ...(nums.length > 1 ? ['scatter','heatmap'] as Mode[] : [])];
  const summary = data.numeric_summary.find(v => v.column === x);
  const dist = data.distributions[x];
  const category = data.categorical_summary.find(v => v.column === cat);
  const option = useMemo<EChartsCoreOption>(() => {
    const t = chartTheme();
    const axis = { axisLabel: { color: t.text3 }, axisLine: { lineStyle: { color: t.border } } };
    if (mode === 'histogram' && dist) return { grid: { left: 35, right: 20, top: 20, bottom: 40, containLabel: true }, tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: dist.bins.map(b => String(b.from ?? '—')), ...axis }, yAxis: { type: 'value', name: 'Records', ...axis }, series: [{ type: 'bar', data: dist.bins.map(b => b.count), itemStyle: { color: t.accent } }] };
    if (mode === 'boxplot' && summary) return { xAxis: { type: 'category', data: [x], ...axis }, yAxis: { type: 'value', ...axis }, series: [{ type: 'boxplot', data: [[summary.min,summary.q1,summary.median,summary.q3,summary.max]], itemStyle: { color: t.surface, borderColor: t.accent } }] };
    if ((mode === 'bar' || mode === 'donut') && category) {
      const values = category.top_values.slice(0,12);
      return mode === 'bar'
        ? { grid: { left: 35, right: 20, bottom: 70, containLabel: true }, tooltip: { trigger: 'axis' }, xAxis: { type: 'category', data: values.map(v => v.value), axisLabel: { color: t.text3, rotate: 25 } }, yAxis: { type: 'value', ...axis }, series: [{ type: 'bar', data: values.map(v => v.count), itemStyle: { color: t.accent } }] }
        : { tooltip: { trigger: 'item' }, legend: { bottom: 0, textStyle: { color: t.text2 } }, series: [{ type: 'pie', radius: ['40%','70%'], data: values.map(v => ({ name: v.value, value: v.count })) }] };
    }
    if (mode === 'scatter') {
      const points = data.numeric_sample.filter(r => r[x] !== null && r[y] !== null).map(r => [r[x],r[y]]);
      return { tooltip: { trigger: 'item' }, xAxis: { type: 'value', name: x, ...axis }, yAxis: { type: 'value', name: y, ...axis }, series: [{ type: 'scatter', data: points, symbolSize: 6, itemStyle: { color: t.accent, opacity: 0.55 } }] };
    }
    if (mode === 'heatmap') {
      const columns = nums.slice(0,12);
      const points: number[][] = [];
      columns.forEach((a,i) => { points.push([i,i,1]); data.correlations.forEach(p => { if(p.column_x===a && columns.includes(p.column_y)){const j=columns.indexOf(p.column_y);points.push([i,j,p.correlation],[j,i,p.correlation]);} }); });
      return { tooltip: { position: 'top' }, grid: { left: 100, bottom: 90 }, xAxis: { type: 'category', data: columns, axisLabel: { color: t.text2, rotate: 35 } }, yAxis: { type: 'category', data: columns, axisLabel: { color: t.text2 } }, visualMap: { min: -1, max: 1, calculable: true, orient: 'horizontal', bottom: 0 }, series: [{ type: 'heatmap', data: points }] };
    }
    return {};
  }, [mode,dist,summary,category,x,y,data,nums]);
  if (!modes.length) return null;
  const cls = 'mt-1 w-full rounded border border-border bg-surface-2 px-3 py-2 text-sm text-text';
  return <Card instrument><CardHeader title="Smart visualization explorer" subtitle="Chart options adapt to the available column types."/><CardBody>
    <p className="mb-3 text-xs text-text-3">Suggested for this dataset: {nums.length > 1 ? 'Scatter plot (two numeric columns)' : cats.length ? 'Category bar chart (categorical columns)' : 'Histogram (numeric distribution)'}</p>
    <div className="grid gap-3 sm:grid-cols-3">
      <label className="text-xs text-text-2">Chart type<select className={cls} value={mode} onChange={e=>setMode(e.target.value as Mode)}>{modes.map(m=><option key={m} value={m}>{({histogram:'Histogram',boxplot:'Box plot',bar:'Category bar',donut:'Donut',scatter:'Scatter plot',heatmap:'Correlation heatmap'})[m]}</option>)}</select></label>
      {['histogram','boxplot','scatter'].includes(mode) && <label className="text-xs text-text-2">X column<select className={cls} value={x} onChange={e=>setX(e.target.value)}>{nums.map(v=><option key={v}>{v}</option>)}</select></label>}
      {mode==='scatter' && <label className="text-xs text-text-2">Y column<select className={cls} value={y} onChange={e=>setY(e.target.value)}>{nums.filter(v=>v!==x).map(v=><option key={v}>{v}</option>)}</select></label>}
      {['bar','donut'].includes(mode) && <label className="text-xs text-text-2">Category column<select className={cls} value={cat} onChange={e=>setCat(e.target.value)}>{cats.map(v=><option key={v}>{v}</option>)}</select></label>}
      {mode==='histogram' && <label className="text-xs text-text-2">Bins<select className={cls} value={bins} onChange={e=>onBinsChange(Number(e.target.value))}>{[5,10,15,20,30,40,50].map(v=><option key={v}>{v}</option>)}</select></label>}
    </div>
    <EChart option={option} height={360} ariaLabel={mode+' chart'}/>
    <p className="mt-2 text-xs text-text-3">{mode==='scatter' ? 'Scatter uses up to 1,000 actual rows; records missing either value are excluded.' : mode==='heatmap' ? 'Pearson correlation for up to 12 numeric columns.' : mode==='bar'||mode==='donut' ? 'Actual frequency counts for the most common category values.' : mode==='boxplot' ? 'Five-number summary: minimum, Q1, median, Q3 and maximum.' : 'Actual frequency distribution of the selected numeric column.'}</p>
    {summary && ['histogram','boxplot','scatter'].includes(mode) && <p className="mt-2 text-xs text-text-2">{x}: mean {summary.mean ?? '—'} · median {summary.median ?? '—'} · valid rows {summary.count}</p>}
  </CardBody></Card>;
}
