import { useEffect, useRef } from "react";
import { usePrefersReducedMotion } from "../lib/motion";

interface Ember {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  life: number;
  max: number;
  phase: number;
  hot: boolean;
}

/**
 * Embers rising from the bottom of the parent, drawn on a canvas. Pauses when off-screen or the tab
 * is hidden, and renders nothing when the system asks for reduced motion.
 */
export function EmberField({ density = 1, className = "" }: { density?: number; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    // Pre-rendered glow sprites (brass and ember) keep each frame cheap.
    const sprite = (inner: string, outer: string) => {
      const c = document.createElement("canvas");
      c.width = c.height = 32;
      const g = c.getContext("2d")!;
      const grad = g.createRadialGradient(16, 16, 0, 16, 16, 16);
      grad.addColorStop(0, inner);
      grad.addColorStop(0.35, outer);
      grad.addColorStop(1, "rgba(0,0,0,0)");
      g.fillStyle = grad;
      g.fillRect(0, 0, 32, 32);
      return c;
    };
    const brass = sprite("rgba(255,236,190,1)", "rgba(222,172,92,0.55)");
    const ember = sprite("rgba(255,214,170,1)", "rgba(232,104,64,0.55)");

    let w = 0;
    let h = 0;
    let dpr = 1;
    let embers: Ember[] = [];
    let running = false;
    let inView = false;
    let raf = 0;
    let last = 0;

    const target = () => Math.round(Math.min(80, Math.max(14, (w * h) / 9000)) * density);
    const spawn = (anywhere: boolean): Ember => {
      const max = 4 + Math.random() * 5;
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : h + 8,
        vx: (Math.random() - 0.5) * 12,
        vy: -(14 + Math.random() * 36),
        r: 0.8 + Math.random() * 2.2,
        life: anywhere ? Math.random() * max : 0,
        max,
        phase: Math.random() * Math.PI * 2,
        hot: Math.random() < 0.35,
      };
    };

    const resize = () => {
      const rect = canvas.parentElement?.getBoundingClientRect();
      if (!rect) return;
      dpr = Math.min(2, window.devicePixelRatio || 1);
      w = rect.width;
      h = rect.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const n = target();
      while (embers.length < n) embers.push(spawn(true));
      embers.length = Math.min(embers.length, n);
    };

    const frame = (t: number) => {
      if (!running) return;
      const dt = Math.min(0.05, (t - (last || t)) / 1000);
      last = t;
      ctx.clearRect(0, 0, w, h);
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt;
        e.phase += dt * 2.2;
        e.x += (e.vx + Math.sin(e.phase) * 10) * dt;
        e.y += e.vy * dt;
        if (e.life > e.max || e.y < -10) {
          embers[i] = spawn(false);
          continue;
        }
        const k = e.life / e.max;
        const alpha = Math.min(1, k * 4) * (1 - k) * (0.65 + 0.35 * Math.sin(e.phase * 3));
        const size = e.r * 6 * (1 - k * 0.5);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(e.hot ? ember : brass, e.x - size / 2, e.y - size / 2, size, size);
      }
      ctx.globalAlpha = 1;
      raf = requestAnimationFrame(frame);
    };

    const start = () => {
      if (running || document.hidden || !inView) return;
      running = true;
      last = 0;
      raf = requestAnimationFrame(frame);
    };
    const stop = () => {
      running = false;
      cancelAnimationFrame(raf);
    };

    resize();
    const ro = new ResizeObserver(resize);
    if (canvas.parentElement) ro.observe(canvas.parentElement);
    const io = new IntersectionObserver(([entry]) => {
      inView = entry.isIntersecting;
      if (inView) start();
      else stop();
    });
    io.observe(canvas);
    const onVis = () => (document.hidden ? stop() : start());
    document.addEventListener("visibilitychange", onVis);

    return () => {
      stop();
      ro.disconnect();
      io.disconnect();
      document.removeEventListener("visibilitychange", onVis);
    };
  }, [reduced, density]);

  if (reduced) return null;
  return <canvas ref={ref} className={`ember-field ${className}`} aria-hidden="true" />;
}
