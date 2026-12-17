/**
 * buildOption — NormalizedResult + ChartType → ECharts option.
 * Only chart types that passed compatibility gating reach this builder.
 */

import type { EChartsCoreOption } from 'echarts/core';
import type { ChartType, NormalizedResult } from '@/types/analysis';
import { chartPalette, chartTheme } from './EChart';
import { formatNumber } from '@/utils/format';

export function buildOption(result: NormalizedResult, type: ChartType): EChartsCoreOption {
  const palette = chartPalette();
  const theme = chartTheme();
  const labels = result.labels;
  const primary = result.series[0];
  // Give the plot the available card space while reserving enough room for
  // readable axis labels. Horizontal charts need extra left room for names.
  const grid = {
    left: type === 'hbar' ? 42 : 34,
    right: type === 'hbar' ? 48 : 34,
    top: result.series.length > 1 ? 48 : 30,
    bottom: type === 'hbar' ? 30 : labels.length > 8 ? 76 : 58,
    containLabel: true,
  };

  const baseTooltip = {
    trigger: 'axis' as const,
    backgroundColor: theme.surface,
    borderColor: theme.border,
    textStyle: { color: theme.text, fontSize: 12, fontFamily: 'IBM Plex Mono, monospace' },
    valueFormatter: (value: unknown) =>
      typeof value === 'number' ? formatNumber(value) : String(value ?? '—'),
  };

  const categoryAxis = {
    type: 'category' as const,
    data: labels,
    axisLine: { lineStyle: { color: theme.border } },
    axisTick: { alignWithLabel: true, lineStyle: { color: theme.border } },
    axisLabel: {
      color: theme.text,
      fontSize: 13,
      fontWeight: 600,
      margin: 14,
      fontFamily: 'IBM Plex Mono, monospace',
      rotate: labels.length > 5 && type !== 'hbar' ? 28 : 0,
      hideOverlap: true,
      overflow: 'truncate',
      width: 132,
    },
  };

  const valueAxis = {
    type: 'value' as const,
    axisLabel: {
      color: theme.text2,
      fontSize: 13,
      margin: 14,
      fontFamily: 'IBM Plex Mono, monospace',
      formatter: (value: number) => compactNumber(value),
    },
    splitLine: { lineStyle: { color: theme.border, opacity: 0.6 } },
  };

  switch (type) {
    case 'bar':
    case 'column': {
      const horizontal = type === 'bar';
      return {
        color: palette,
        grid,
        tooltip: baseTooltip,
        legend: result.series.length > 1 ? legendStyle(theme) : undefined,
        xAxis: horizontal ? valueAxis : categoryAxis,
        yAxis: horizontal
          ? { type: 'category', data: labels, axisLine: { lineStyle: { color: theme.border } }, axisLabel: { color: theme.text, fontSize: 12, fontWeight: 500, margin: 12 } }
          : valueAxis,
        series: result.series.map((series, index) => ({
          name: series.name,
          type: 'bar' as const,
          data: series.values,
          itemStyle: { color: palette[index % palette.length], borderRadius: horizontal ? [0, 3, 3, 0] : [3, 3, 0, 0] },
          barMaxWidth: 54,
          barMinHeight: 2,
          animationDuration: 500,
        })),
      };
    }

    case 'hbar': {
      return {
        color: palette,
        grid,
        tooltip: baseTooltip,
        xAxis: valueAxis,
        yAxis: { type: 'category', data: [...labels].reverse(), axisLine: { lineStyle: { color: theme.border } }, axisLabel: { color: theme.text, fontSize: 12, fontWeight: 500, margin: 14 } },
        series: result.series.map((series) => ({
          name: series.name,
          type: 'bar' as const,
          data: [...series.values].reverse(),
          itemStyle: { color: theme.accent, borderRadius: [0, 3, 3, 0] },
          barMaxWidth: 26,
          label: {
            show: true,
            position: 'right' as const,
            color: theme.text,
            fontSize: 11,
            fontFamily: 'IBM Plex Mono, monospace',
            formatter: (params: { value: number }) => (params.value !== null ? formatNumber(params.value) : ''),
          },
          animationDuration: 500,
        })),
      };
    }

    case 'line':
    case 'area': {
      return {
        color: palette,
        grid,
        tooltip: baseTooltip,
        legend: result.series.length > 1 ? legendStyle(theme) : undefined,
        xAxis: categoryAxis,
        yAxis: valueAxis,
        series: result.series.map((series, index) => ({
          name: series.name,
          type: 'line' as const,
          data: series.values,
          smooth: 0.25,
          showSymbol: labels.length <= 24,
          symbolSize: 6,
          lineStyle: { width: 2.4, color: palette[index % palette.length] },
          itemStyle: { color: palette[index % palette.length] },
          areaOpacity: 0.14,
          ...(type === 'area'
            ? {
                areaStyle: {
                  color: {
                    type: 'linear' as const,
                    x: 0, y: 0, x2: 0, y2: 1,
                    colorStops: [
                      { offset: 0, color: palette[index % palette.length], opacity: 0.25 },
                      { offset: 1, color: palette[index % palette.length], opacity: 0.02 },
                    ],
                  },
                },
              }
            : {}),
          animationDuration: 600,
        })),
      };
    }

    case 'pie':
    case 'doughnut': {
      return {
        color: palette,
        tooltip: { ...baseTooltip, trigger: 'item' as const },
        legend: { ...legendStyle(theme), bottom: 2, top: undefined, left: 'center', width: '94%', itemGap: 14, textStyle: { color: theme.text, fontSize: 12, fontWeight: 500 } }, 
        series: [
          {
            type: 'pie' as const,
            radius: type === 'doughnut' ? ['48%', '70%'] : ['0%', '70%'],
            center: ['50%', '45%'],
            top: 8,
            bottom: 34,
            left: 8,
            right: 8,
            data: labels.map((label, index) => ({
              name: label,
              value: primary.values[index],
              itemStyle: { color: palette[index % palette.length] },
            })),
            label: {
              show: labels.length <= 6,
              position: 'inside' as const,
              color: '#ffffff',
              fontSize: 11,
              fontWeight: 700,
              formatter: (params: { percent: number }) => `${params.percent}%`,
            },
            labelLine: { show: false },
            animationDuration: 550,
          },
        ],
      };
    }

    case 'scatter':
    case 'bubble': {
      const x = result.series[0];
      const y = result.series[1];
      const size = result.series[2];
      const points = labels.map((label, index) => ({
        name: label,
        value: [
          x.values[index],
          y.values[index],
          ...(size ? [size.values[index] ?? 10] : []),
        ],
      }));
      return {
        color: palette,
        grid,
        tooltip: {
          ...baseTooltip,
          trigger: 'item' as const,
          formatter: (params: { name: string; value: number[] }) =>
            `${params.name}: x ${formatNumber(params.value[0])}, y ${formatNumber(params.value[1])}`,
        },
        xAxis: { ...valueAxis, name: x.name, nameTextStyle: { color: theme.text3, fontSize: 10 } },
        yAxis: { ...valueAxis, name: y.name, nameTextStyle: { color: theme.text3, fontSize: 10 } },
        series: [
          {
            type: 'scatter' as const,
            data: points,
            symbolSize: size
              ? (value: { value: number[] }) => Math.max(8, Math.min(38, Math.sqrt(Math.abs(value.value[2] ?? 10)) * 3))
              : 14,
            itemStyle: { color: theme.accent, opacity: 0.75 },
            animationDuration: 500,
          },
        ],
      };
    }

    case 'histogram': {
      const values = primary.values.filter((value): value is number => value !== null);
      const binCount = Math.min(12, Math.max(5, Math.ceil(Math.sqrt(values.length))));
      const min = Math.min(...values);
      const max = Math.max(...values);
      const width = (max - min) / binCount || 1;
      const bins = Array.from({ length: binCount }, (_, index) => ({
        start: min + index * width,
        count: 0,
      }));
      for (const value of values) {
        const index = Math.min(binCount - 1, Math.floor((value - min) / width));
        bins[index].count += 1;
      }
      return {
        color: palette,
        grid,
        tooltip: {
          ...baseTooltip,
          formatter: (params: { data: string }) => params.data,
        },
        xAxis: {
          type: 'category',
          data: bins.map((bin) => formatNumber(bin.start)),
          axisLine: { lineStyle: { color: theme.border } },
          axisLabel: { color: theme.text3, fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' },
          name: 'bins of ' + primary.name,
          nameTextStyle: { color: theme.text3, fontSize: 10 },
        },
        yAxis: valueAxis,
        series: [
          {
            type: 'bar' as const,
            data: bins.map((bin) => bin.count),
            itemStyle: { color: theme.measure, borderRadius: [3, 3, 0, 0] },
            barCategoryGap: '12%',
            animationDuration: 500,
          },
        ],
      };
    }

    case 'boxplot': {
      // Compute a five-number summary per series over the shared labels.
      const boxData = result.series.map((series) => {
        const values = series.values.filter((value): value is number => value !== null).sort((a, b) => a - b);
        const q = (p: number) => {
          const pos = (values.length - 1) * p;
          const base = Math.floor(pos);
          const rest = pos - base;
          return values.length === 0 ? 0 : values[base + 1] !== undefined ? values[base] + rest * (values[base + 1] - values[base]) : values[base];
        };
        const min = values[0] ?? 0;
        const max = values[values.length - 1] ?? 0;
        return [min, q(0.25), q(0.5), q(0.75), max];
      });
      return {
        color: palette,
        grid,
        tooltip: { trigger: 'item' as const, backgroundColor: theme.surface, borderColor: theme.border, textStyle: { color: theme.text, fontSize: 12 } },
        xAxis: { type: 'category', data: result.series.map((series) => series.name), axisLine: { lineStyle: { color: theme.border } }, axisLabel: { color: theme.text2, fontSize: 11 } },
        yAxis: valueAxis,
        series: [
          {
            type: 'boxplot' as const,
            data: boxData,
            itemStyle: { color: theme.surface, borderColor: theme.accent, borderWidth: 1.6 },
            animationDuration: 500,
          },
        ],
      };
    }

    case 'heatmap': {
      const seriesCount = result.series.length;
      const data: [number, number, number][] = [];
      result.series.forEach((series, y) => {
        series.values.forEach((value, x) => {
          if (value !== null) data.push([x, y, value]);
        });
      });
      const allValues = data.map((entry) => entry[2]);
      const min = Math.min(...allValues, 0);
      const max = Math.max(...allValues, 1);
      return {
        grid: { ...grid, top: 16 },
        tooltip: { ...baseTooltip, position: 'top' as const },
        xAxis: { type: 'category', data: labels, axisLine: { lineStyle: { color: theme.border } }, axisLabel: { color: theme.text3, fontSize: 10, hideOverlap: true } },
        yAxis: { type: 'category', data: result.series.map((series) => series.name), axisLine: { lineStyle: { color: theme.border } }, axisLabel: { color: theme.text2, fontSize: 11 } },
        visualMap: {
          min,
          max,
          calculable: false,
          orient: 'horizontal' as const,
          left: 'center',
          bottom: 0,
          itemHeight: 60,
          textStyle: { color: theme.text3, fontSize: 10 },
          inRange: { color: [theme.border, theme.measure, theme.accent] },
        },
        series: [
          {
            type: 'heatmap' as const,
            data,
            label: { show: seriesCount <= 5, color: theme.text, fontSize: 10, fontFamily: 'IBM Plex Mono, monospace' },
            animationDuration: 500,
          },
        ],
      };
    }

    case 'treemap': {
      return {
        color: palette,
        tooltip: {
          ...baseTooltip,
          trigger: 'item' as const,
          formatter: (params: { name: string; value: number }) =>
            `<strong>${params.name}</strong><br/>${formatNumber(params.value)}`,
        },
        series: [
          {
            type: 'treemap' as const,
            data: labels.map((label, index) => ({
              name: label,
              value: primary.values[index],
              itemStyle: { borderColor: theme.surface, borderWidth: 2, gapWidth: 3 },
            })),
            // Keep tile text concise so small rectangles remain legible.
            // The tooltip always exposes the complete category and exact value.
            label: {
              show: true,
              color: '#ffffff',
              fontSize: 12,
              fontWeight: 700,
              fontFamily: 'IBM Plex Mono, monospace',
              width: '88%',
              overflow: 'truncate',
              formatter: (params: { name: string }) => params.name,
            },
            upperLabel: { show: false },
            breadcrumb: { show: false },
            roam: false,
            nodeClick: false,
            itemStyle: { borderColor: theme.surface, borderWidth: 2, gapWidth: 3 },
            animationDuration: 550,
          },
        ],
      };
    }

    case 'funnel': {
      return {
        color: palette,
        tooltip: { ...baseTooltip, trigger: 'item' as const },
        series: [
          {
            type: 'funnel' as const,
            left: '12%',
            width: '76%',
            top: 12,
            bottom: 12,
            sort: 'descending' as const,
            gap: 3,
            data: labels.map((label, index) => ({ name: label, value: primary.values[index] ?? 0 })),
            label: {
              position: 'inside' as const,
              color: '#fdfbf5',
              fontSize: 11,
              fontFamily: 'IBM Plex Mono, monospace',
              formatter: (params: { name: string; value: number }) => `${params.name}  ${formatNumber(params.value)}`,
            },
            itemStyle: { borderColor: theme.surface, borderWidth: 2 },
            animationDuration: 550,
          },
        ],
      };
    }

    case 'waterfall': {
      let running = 0;
      const auxiliary: (number | string)[] = [];
      const deltas: number[] = [];
      const colors: string[] = [];
      const paletteCss = getComputedStyle(document.documentElement);
      const positiveColor = paletteCss.getPropertyValue('--positive').trim() || '#5f7a52';
      labels.forEach((_, index) => {
        const value = primary.values[index] ?? 0;
        auxiliary.push(running);
        deltas.push(value);
        colors.push(value >= 0 ? positiveColor : theme.caution);
        running += value;
      });
      return {
        grid,
        tooltip: baseTooltip,
        xAxis: categoryAxis,
        yAxis: valueAxis,
        series: [
          {
            type: 'bar' as const,
            data: auxiliary,
            stack: 'waterfall',
            itemStyle: { color: 'transparent' },
            emphasis: { itemStyle: { color: 'transparent' } },
            silent: true,
          },
          {
            type: 'bar' as const,
            data: deltas.map((value, index) => ({
              value,
              itemStyle: { color: colors[index], borderRadius: [2, 2, 0, 0] },
            })),
            stack: 'waterfall',
            barMaxWidth: 38,
            animationDuration: 500,
          },
        ],
      };
    }

    case 'radar': {
      return {
        color: palette,
        tooltip: baseTooltip,
        legend: result.series.length > 1 ? legendStyle(theme) : undefined,
        radar: {
          indicator: labels.map((label) => ({ name: label, max: seriesMax(result) * 1.15 })),
          axisName: { color: theme.text2, fontSize: 11 },
          splitLine: { lineStyle: { color: theme.border } },
          splitArea: { areaStyle: { color: ['transparent', 'rgba(0,0,0,0.02)'] } },
          axisLine: { lineStyle: { color: theme.border } },
        },
        series: [
          {
            type: 'radar' as const,
            data: result.series.map((series, index) => ({
              name: series.name,
              value: series.values,
              lineStyle: { color: palette[index % palette.length], width: 2 },
              itemStyle: { color: palette[index % palette.length] },
              areaStyle: { color: palette[index % palette.length], opacity: 0.08 },
            })),
            animationDuration: 550,
          },
        ],
      };
    }

    case 'combo': {
      return {
        color: palette,
        grid,
        tooltip: baseTooltip,
        legend: legendStyle(theme),
        xAxis: categoryAxis,
        yAxis: valueAxis,
        series: result.series.map((series, index) => ({
          name: series.name,
          type: index === 0 ? ('bar' as const) : ('line' as const),
          data: series.values,
          itemStyle: { color: palette[index % palette.length] },
          lineStyle: { width: 2.2, color: palette[index % palette.length] },
          smooth: 0.2,
          barMaxWidth: 34,
          animationDuration: 550,
        })),
      };
    }

    default:
      return {};
  }
}

function legendStyle(theme: ReturnType<typeof chartTheme>) {
  return {
    top: 0,
    textStyle: { color: theme.text, fontSize: 12, fontWeight: 500 },
    itemWidth: 14,
    itemHeight: 8,
  };
}

function seriesMax(result: NormalizedResult): number {
  let max = 0;
  for (const series of result.series) {
    for (const value of series.values) {
      if (value !== null && value > max) max = value;
    }
  }
  return max || 1;
}

function compactNumber(value: number): string {
  if (Math.abs(value) >= 1_000_000) return `${(value / 1_000_000).toFixed(1)}M`;
  if (Math.abs(value) >= 1_000) return `${(value / 1_000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  return formatNumber(value);
}
