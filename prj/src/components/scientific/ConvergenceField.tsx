/**
 * ConvergenceField — particle-style empty state.
 * Scattered data points gently drifting toward a central node:
 * raw information converging into intelligence. Canvas-based,
 * pauses when reduced motion is preferred.
 */

import { useEffect, useRef } from 'react';

export function ConvergenceField({
  width = 320,
  height = 180,
  particles = 26,
}: {
  width?: number;
  height?: number;
  particles?: number;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = width * dpr;
    canvas.height = height * dpr;
    ctx.scale(dpr, dpr);

    const cx = width / 2;
    const cy = height / 2;
    const palette = ['var(--accent)', 'var(--ai)', 'var(--measure)', 'var(--copper)', 'var(--positive)'];
    const css = getComputedStyle(document.documentElement);
    const colors = palette.map((p) => css.getPropertyValue(p).trim() || '#bc4b26');

    const dots = Array.from({ length: particles }, (_, i) => {
      const angle = (i / particles) * Math.PI * 2 + Math.random() * 0.5;
      const radius = Math.max(width, height) * (0.45 + Math.random() * 0.25);
      return {
        x: cx + Math.cos(angle) * radius,
        y: cy + Math.sin(angle) * radius * 0.6,
        targetX: cx + Math.cos(angle) * (14 + Math.random() * 26),
        targetY: cy + Math.sin(angle) * (10 + Math.random() * 16),
        color: colors[i % colors.length],
        size: 1.4 + Math.random() * 1.8,
        phase: Math.random() * Math.PI * 2,
      };
    });

    let frame = 0;
    let raf = 0;

    function draw() {
      if (!ctx) return;
      frame += 1;
      ctx.clearRect(0, 0, width, height);

      // Central node
      ctx.beginPath();
      ctx.arc(cx, cy, 3.4, 0, Math.PI * 2);
      ctx.fillStyle = colors[0];
      ctx.globalAlpha = 0.9;
      ctx.fill();
      ctx.globalAlpha = 0.18;
      ctx.beginPath();
      ctx.arc(cx, cy, 9 + Math.sin(frame * 0.04) * 1.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.globalAlpha = 1;

      for (const dot of dots) {
        const t = reduced ? 0.65 : 0.65 + Math.sin(frame * 0.008 + dot.phase) * 0.08;
        const x = dot.x + (dot.targetX - dot.x) * t + (reduced ? 0 : Math.sin(frame * 0.01 + dot.phase) * 2.2);
        const y = dot.y + (dot.targetY - dot.y) * t + (reduced ? 0 : Math.cos(frame * 0.012 + dot.phase) * 1.8);

        ctx.globalAlpha = 0.5;
        ctx.strokeStyle = dot.color;
        ctx.lineWidth = 0.5;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(cx, cy);
        ctx.stroke();

        ctx.globalAlpha = 0.9;
        ctx.beginPath();
        ctx.arc(x, y, dot.size, 0, Math.PI * 2);
        ctx.fillStyle = dot.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;

      if (!reduced) raf = requestAnimationFrame(draw);
    }

    draw();
    return () => cancelAnimationFrame(raf);
  }, [width, height, particles]);

  return (
    <canvas
      ref={canvasRef}
      style={{ width, height }}
      aria-hidden="true"
      className="pointer-events-none"
    />
  );
}
