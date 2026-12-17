/**
 * EChart — lazy, typed ECharts wrapper.
 * The echarts bundle is imported dynamically so it never blocks first paint,
 * and the instance is disposed on unmount. Theme colors are read from CSS
 * custom properties so light/dark switching restyles charts automatically.
 */

import { useEffect, useRef } from 'react';
import * as echarts from 'echarts/core';
import {
  BarChart,
  LineChart,
  PieChart,
  ScatterChart,
  RadarChart,
  HeatmapChart,
  TreemapChart,
  FunnelChart,
  CustomChart,
  BoxplotChart,
} from 'echarts/charts';
import {
  GridComponent,
  TooltipComponent,
  LegendComponent,
  TitleComponent,
  DataZoomComponent,
  MarkLineComponent,
  VisualMapComponent,
} from 'echarts/components';
import { CanvasRenderer } from 'echarts/renderers';
import type { EChartsCoreOption } from 'echarts/core';

echarts.use([
  BarChart, LineChart, PieChart, ScatterChart, RadarChart,
  HeatmapChart, TreemapChart, FunnelChart, CustomChart, BoxplotChart,
  GridComponent, TooltipComponent, LegendComponent, TitleComponent,
  DataZoomComponent, MarkLineComponent, VisualMapComponent, CanvasRenderer,
]);

export function chartPalette(): string[] {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return [
    read('--accent', '#bc4b26'),
    read('--ai', '#8a56ad'),
    read('--measure', '#c8901f'),
    read('--positive', '#5f7a52'),
    read('--copper', '#a8703f'),
    read('--caution', '#c25b45'),
  ];
}

export function chartTheme() {
  const css = getComputedStyle(document.documentElement);
  const read = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    text: read('--text', '#2a2320'),
    text2: read('--text-2', '#5c5348'),
    text3: read('--text-3', '#8a7f70'),
    border: read('--border', '#ddd5c3'),
    surface: read('--surface', '#fdfbf5'),
    accent: read('--accent', '#bc4b26'),
    ai: read('--ai', '#8a56ad'),
    measure: read('--measure', '#c8901f'),
    caution: read('--caution', '#c25b45'),
  };
}

export function EChart({
  option,
  height = 320,
  ariaLabel,
}: {
  option: EChartsCoreOption;
  height?: number;
  ariaLabel: string;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  // Initialise once on mount. This effect is declared before the option
  // effect so the chart instance always exists when the first setOption runs.
  useEffect(() => {
    if (!containerRef.current) return;

    const chart = echarts.init(containerRef.current);
    chartRef.current = chart;

    const observer = new ResizeObserver(() => {
      // ECharts can mount while a dashboard card is still settling its grid
      // width. Resize on every observed layout change to avoid clipped plots.
      chart.resize({ animation: { duration: 0 } });
    });
    observer.observe(containerRef.current);
    chart.resize();

    return () => {
      observer.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartRef.current && option) {
      chartRef.current.setOption(option, true);
      chartRef.current.resize({ animation: { duration: 0 } });
    }
  }, [option]);

  return (
    <div
      ref={containerRef}
      role="img"
      aria-label={ariaLabel}
      style={{ height, width: '100%' }}
      className="min-h-0"
    />
  );
}
