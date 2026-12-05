import { useEffect, useRef } from "react";
import type { MonsterAura } from "../lib/api";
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

const AURA_PALETTES: Record<
  MonsterAura,
  {
    primary: [string, string];
    secondary: [string, string];
    hotRatio: number;
    mode: "rise" | "fall" | "spark" | "mist";
  }
> = {
  fire: {
    primary: ["rgba(255,236,190,1)", "rgba(222,172,92,0.55)"],
    secondary: ["rgba(255,214,170,1)", "rgba(232,104,64,0.55)"],
    hotRatio: 0.35,
    mode: "rise",
  },
  blast: {
    primary: ["rgba(255,222,172,1)", "rgba(232,104,64,0.62)"],
    secondary: ["rgba(255,192,130,1)", "rgba(248,118,54,0.68)"],
    hotRatio: 0.52,
    mode: "rise",
  },
  ice: {
    primary: ["rgba(238,248,255,1)", "rgba(136,204,248,0.55)"],
    secondary: ["rgba(216,238,255,1)", "rgba(92,166,222,0.5)"],
    hotRatio: 0.4,
    mode: "fall",
  },
  thunder: {
    primary: ["rgba(255,246,192,1)", "rgba(242,202,88,0.65)"],
    secondary: ["rgba(222,246,255,1)", "rgba(122,212,255,0.58)"],
    hotRatio: 0.45,
    mode: "spark",
  },
  water: {
    primary: ["rgba(226,246,255,1)", "rgba(96,178,228,0.54)"],
    secondary: ["rgba(240,236,214,1)", "rgba(148,204,228,0.48)"],
    hotRatio: 0.35,
    mode: "mist",
  },
  dragon: {
    primary: ["rgba(255,196,214,1)", "rgba(214,72,98,0.62)"],
    secondary: ["rgba(255,214,186,1)", "rgba(176,74,148,0.55)"],
    hotRatio: 0.5,
    mode: "rise",
  },
  effluvia: {
    primary: ["rgba(234,242,212,1)", "rgba(166,188,106,0.52)"],
    secondary: ["rgba(224,208,166,1)", "rgba(150,144,98,0.48)"],
    hotRatio: 0.4,
    mode: "mist",
  },
  poison: {
    primary: ["rgba(238,208,255,1)", "rgba(180,104,226,0.58)"],
    secondary: ["rgba(214,242,198,1)", "rgba(132,192,118,0.5)"],
    hotRatio: 0.42,
    mode: "rise",
  },
};

/**
 * Ambient monster/forge particles drawn on a canvas. Adapts color and drift to the monster's
 * elemental aura, pauses off-screen or when hidden, and yields cleanly to reduced motion.
 */
export function EmberField({
  density = 1,
  className = "",
  aura = "fire",
}: {
  density?: number;
  className?: string;
  aura?: MonsterAura;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const reduced = usePrefersReducedMotion();

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || reduced) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const palette = AURA_PALETTES[aura] ?? AURA_PALETTES.fire;

    // Pre-rendered glow sprites keep each animation frame cheap.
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
    const primarySprite = sprite(palette.primary[0], palette.primary[1]);
    const secondarySprite = sprite(palette.secondary[0], palette.secondary[1]);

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
      const falling = palette.mode === "fall";
      const spark = palette.mode === "spark";
      const mist = palette.mode === "mist";
      const max = spark ? 1.8 + Math.random() * 2.4 : mist ? 5 + Math.random() * 5 : 4 + Math.random() * 5;
      const vy = falling
        ? 12 + Math.random() * 24
        : spark
          ? -(26 + Math.random() * 44)
          : mist
            ? -(8 + Math.random() * 18)
            : -(14 + Math.random() * 36);
      return {
        x: Math.random() * w,
        y: anywhere ? Math.random() * h : falling ? -8 : h + 8,
        vx: (Math.random() - 0.5) * (spark ? 20 : 12),
        vy,
        r: (mist ? 1.2 : 0.8) + Math.random() * (spark ? 1.8 : 2.2),
        life: anywhere ? Math.random() * max : 0,
        max,
        phase: Math.random() * Math.PI * 2,
        hot: Math.random() < palette.hotRatio,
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
      const falling = palette.mode === "fall";
      const swayAmp = palette.mode === "spark" ? 18 : 10;
      const swayFreq = palette.mode === "spark" ? 4.2 : 2.2;
      for (let i = 0; i < embers.length; i++) {
        const e = embers[i];
        e.life += dt;
        e.phase += dt * swayFreq;
        e.x += (e.vx + Math.sin(e.phase) * swayAmp) * dt;
        e.y += e.vy * dt;
        const outOfBounds = falling ? e.y > h + 10 : e.y < -10;
        if (e.life > e.max || outOfBounds) {
          embers[i] = spawn(false);
          continue;
        }
        const k = e.life / e.max;
        const alpha = Math.min(1, k * 4) * (1 - k) * (0.65 + 0.35 * Math.sin(e.phase * 3));
        const size = e.r * 6 * (1 - k * 0.5);
        ctx.globalAlpha = Math.max(0, alpha);
        ctx.drawImage(e.hot ? secondarySprite : primarySprite, e.x - size / 2, e.y - size / 2, size, size);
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
  }, [reduced, density, aura]);

  if (reduced) return null;
  return <canvas ref={ref} className={`ember-field ${className}`} aria-hidden="true" />;
}
