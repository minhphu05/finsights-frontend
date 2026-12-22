'use client';

import { useEffect, useRef } from 'react';
import { CategoryScale, Chart, LineController, LineElement, LinearScale, PointElement, Tooltip } from 'chart.js';
import { number } from '@/lib/data';

/** Mirrors ChartSpec of finsights-ai-service: the values come from a tool, not from the model. */
export type ChartSpec = { type: 'line'; title: string; x: string[]; series: { name: string; data: (number | null)[] }[] };

Chart.register(CategoryScale, LineController, LineElement, LinearScale, PointElement, Tooltip);

// Dates arrive as YYYY-MM-DD; slicing avoids timezone shifts from `new Date`.
const day = (date: string) => `${date.slice(8, 10)}/${date.slice(5, 7)}`;
const fullDay = (date: string) => `${day(date)}/${date.slice(0, 4)}`;

export default function ChatChart({ spec }: { spec: ChartSpec }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const period = `${fullDay(spec.x[0] ?? '')} – ${fullDay(spec.x[spec.x.length - 1] ?? '')}`;

  useEffect(() => {
    if (!canvas.current) return;
    const instance = new Chart<'line', (number | null)[], string>(canvas.current, {
      type: 'line',
      data: { labels: spec.x, datasets: spec.series.map((series) => ({ label: series.name, data: series.data, borderWidth: 2, pointRadius: 0, pointHoverRadius: 4 })) },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? false : { duration: 600 },
        interaction: { mode: 'index', intersect: false },
        plugins: { tooltip: { displayColors: false, callbacks: { title: (items) => fullDay(items[0]?.label ?? ''), label: (item) => `${item.dataset.label}: ${number(Number(item.parsed.y), 2)}` } } },
        scales: {
          x: { grid: { display: false }, ticks: { maxTicksLimit: 6, maxRotation: 0, callback: (value) => day(spec.x[Number(value)] ?? '') } },
          y: { ticks: { maxTicksLimit: 5, callback: (value) => number(Number(value), 0) } },
        },
      },
    });
    const paint = () => {
      const styles = getComputedStyle(instance.canvas);
      const grid = styles.getPropertyValue('--chart-grid').trim() || '#444';
      instance.data.datasets.forEach((dataset) => { dataset.borderColor = styles.color; dataset.pointHoverBackgroundColor = styles.color; });
      const { x, y } = instance.options.scales ?? {};
      if (x?.ticks) x.ticks.color = styles.color;
      if (y?.ticks) y.ticks.color = styles.color;
      if (y) y.grid = { color: grid };
      instance.update('none');
    };
    paint();
    const theme = new MutationObserver(paint);
    theme.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => { theme.disconnect(); instance.destroy(); };
  }, [spec]);

  return (
    <figure className="m-0 border border-solid border-foreground/20 p-3 text-market-accent">
      <figcaption className="mb-3 flex flex-wrap justify-between gap-2 text-[11px] text-foreground/70"><strong className="font-medium text-foreground">{spec.title}</strong><span>{period}</span></figcaption>
      <div className="relative h-[220px]"><canvas ref={canvas} role="img" aria-label={`Biểu đồ ${spec.title}, ${period}`} /></div>
    </figure>
  );
}
