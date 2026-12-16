import { useEffect, useRef } from "react";

/**
 * Moths fluttering inside their container (position: relative).
 * Erratic flight with wing flaps, short glides and a soft pull toward the cursor,
 * like moths to a candle. No re-renders: everything runs through refs + rAF.
 */

type Palette = { fore: string; hind: string; mark: string };

const PALETTES: Palette[] = [
  { fore: "#d9c79f", hind: "#bfa982", mark: "#6b5640" }, // ivory
  { fore: "#c9b6d6", hind: "#a68cba", mark: "#4b2f63" }, // lilac
  { fore: "#e3d6bb", hind: "#cdb48d", mark: "#7438a8" }, // ivory with purple eyespot
  { fore: "#b8a58c", hind: "#9c8669", mark: "#3a2f22" }, // brown
];

function MothSvg({ p }: { p: Palette }) {
  return (
    <svg viewBox="0 0 64 48" aria-hidden="true">
      <g className="wings">
        {/* hind wings */}
        <path d="M32 24C26 30 16 40 12 44c-4 3-9 0-7-5 3-7 14-13 27-15Z" fill={p.hind} />
        <path d="M32 24c6 6 16 16 20 20 4 3 9 0 7-5-3-7-14-13-27-15Z" fill={p.hind} />
        {/* forewings */}
        <path d="M32 22C26 10 12 2 5 5-1 8 1 19 9 23c7 3 16 2 23-1Z" fill={p.fore} />
        <path d="M32 22c6-12 20-20 27-17 6 3 4 14-4 18-7 3-16 2-23-1Z" fill={p.fore} />
        {/* markings */}
        <circle cx="15" cy="14" r="3.4" fill={p.mark} opacity=".85" />
        <circle cx="49" cy="14" r="3.4" fill={p.mark} opacity=".85" />
        <path d="M10 19c6 1 12 1 18-1M54 19c-6 1-12 1-18-1" stroke={p.mark} strokeWidth="1" fill="none" opacity=".5" />
      </g>
      {/* body and antennae */}
      <ellipse cx="32" cy="26" rx="2.6" ry="11" fill="#3a2f22" />
      <path d="M31 16c-2-5-6-9-9-10M33 16c2-5 6-9 9-10" stroke="#3a2f22" strokeWidth="1.1" fill="none" strokeLinecap="round" />
    </svg>
  );
}

type State = { x: number; y: number; vx: number; vy: number; wander: number; speed: number; glide: number; el: HTMLDivElement };

export function Moths({ count = 6 }: { count?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const nodes = useRef<(HTMLDivElement | null)[]>([]);

  useEffect(() => {
    const host = box.current?.parentElement;
    if (!host || !box.current) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    const n = window.innerWidth < 640 ? Math.ceil(count / 2) : count;

    let W = host.clientWidth, H = host.clientHeight;
    const ro = new ResizeObserver(() => { W = host.clientWidth; H = host.clientHeight; });
    ro.observe(host);

    const moths: State[] = nodes.current.slice(0, n).flatMap((el, i) => {
      if (!el) return [];
      el.style.display = "";
      const a = Math.random() * Math.PI * 2;
      return [{
        x: W * (0.15 + 0.7 * Math.random()), y: H * (0.1 + 0.7 * Math.random()),
        vx: Math.cos(a), vy: Math.sin(a), wander: a,
        speed: 45 + Math.random() * 55 + i * 3, glide: 0, el,
      }];
    });
    nodes.current.slice(n).forEach((el) => el && (el.style.display = "none"));

    const place = (m: State) => {
      const ang = (Math.atan2(m.vy, m.vx) * 180) / Math.PI + 90;
      m.el.style.transform = `translate(${m.x}px, ${m.y}px) rotate(${ang}deg)`;
    };

    if (reduce) { moths.forEach(place); return () => ro.disconnect(); }

    // The cursor acts as the "candle"
    let px = -1, py = -1, lastMove = 0;
    const onMove = (e: PointerEvent) => {
      const r = host.getBoundingClientRect();
      px = e.clientX - r.left; py = e.clientY - r.top; lastMove = performance.now();
    };
    host.addEventListener("pointermove", onMove);

    let visible = true;
    const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; });
    io.observe(host);

    let raf = 0, last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!visible) return;
      const lured = now - lastMove < 2500 && px >= 0;

      for (const m of moths) {
        // erratic heading
        m.wander += (Math.random() - 0.5) * 6 * dt;
        let tx = Math.cos(m.wander), ty = Math.sin(m.wander);

        // candle attraction: nervous orbits rather than a straight line
        if (lured) {
          const dx = px - m.x, dy = py - m.y, d = Math.hypot(dx, dy) || 1;
          const pull = d > 70 ? 1.4 : -0.8; // too close: back off a bit
          tx += (dx / d) * pull + (-dy / d) * 0.6;
          ty += (dy / d) * pull + (dx / d) * 0.6;
        }

        // steer back inside near the edges
        const pad = 60;
        if (m.x < pad) tx += (pad - m.x) / pad * 2;
        if (m.x > W - pad) tx -= (m.x - (W - pad)) / pad * 2;
        if (m.y < pad) ty += (pad - m.y) / pad * 2;
        if (m.y > H - pad) ty -= (m.y - (H - pad)) / pad * 2;

        const tl = Math.hypot(tx, ty) || 1;
        const steer = 2.4 * dt;
        m.vx += (tx / tl - m.vx) * steer * 2;
        m.vy += (ty / tl - m.vy) * steer * 2;
        const vl = Math.hypot(m.vx, m.vy) || 1;
        m.vx /= vl; m.vy /= vl;

        // occasional short glides
        if (m.glide > 0) m.glide -= dt;
        else if (Math.random() < 0.25 * dt) m.glide = 0.3 + Math.random() * 0.5;
        m.el.classList.toggle("glide", m.glide > 0);

        const flutter = 1 + Math.sin(now / 90 + m.speed) * 0.35;
        const v = m.speed * (m.glide > 0 ? 0.7 : flutter) * (lured ? 1.25 : 1);
        m.x += m.vx * v * dt;
        m.y += m.vy * v * dt + Math.sin(now / 140 + m.speed) * 0.4; // slight bob
        place(m);
      }
    };
    raf = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      host.removeEventListener("pointermove", onMove);
    };
  }, [count]);

  return (
    <div className="moths" ref={box} aria-hidden="true">
      {Array.from({ length: count }, (_, i) => {
        const p = PALETTES[i % PALETTES.length];
        const w = 30 + ((i * 7) % 4) * 7;
        return (
          <div
            key={i}
            className="moth"
            ref={(el) => { nodes.current[i] = el; }}
            style={{ ["--w" as string]: `${w}px`, ["--flap" as string]: `${0.12 + (i % 3) * 0.035}s` }}
          >
            <MothSvg p={p} />
          </div>
        );
      })}
    </div>
  );
}