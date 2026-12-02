import { useEffect, useRef, useState } from "react";
import { usePrefsStore } from "@/store/prefs.store";

/* Quiet, professional motion for the landing page: elements reveal once as they scroll into view, numbers count up
   once. Everything is off with prefers-reduced-motion or the app's reduced-motion preference. */
export function useReducedMotion() {
  const pref = usePrefsStore((s) => s.reducedMotion);
  const [os, setOs] = useState(() => window.matchMedia?.("(prefers-reduced-motion: reduce)").matches ?? false);
  useEffect(() => {
    const mq = window.matchMedia?.("(prefers-reduced-motion: reduce)");
    if (!mq) return;
    const on = () => setOs(mq.matches);
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);
  return os || pref;
}

/** Adds `data-in` to every `[data-reveal]` inside the container the first time it scrolls into view. `immediate`
    reveals on the next frame instead: above-the-fold content must not wait for the first observer callback. */
export function useReveal<T extends HTMLElement>(immediate = false) {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const root = ref.current;
    if (!root) return;
    const items = [...root.querySelectorAll<HTMLElement>("[data-reveal]")];
    if (reduced || !("IntersectionObserver" in window)) { items.forEach((el) => el.setAttribute("data-in", "")); return; }
    if (immediate) {
      const raf = requestAnimationFrame(() => items.forEach((el) => el.setAttribute("data-in", "")));
      const t = window.setTimeout(() => items.forEach((el) => el.setAttribute("data-in", "")), 120);
      return () => { cancelAnimationFrame(raf); clearTimeout(t); };
    }
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.setAttribute("data-in", ""); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.12 });
    items.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, [reduced, immediate]);
  return ref;
}

/** Counts from 0 to `target` once the element is visible (or shows it straight away with reduced motion). */
export function useCountUp(target: number | null, ms = 1400) {
  const ref = useRef<HTMLElement>(null);
  const reduced = useReducedMotion();
  const [value, setValue] = useState<number | null>(null);
  useEffect(() => {
    if (target === null) { setValue(null); return; }
    const el = ref.current;
    if (reduced || !el || !("IntersectionObserver" in window)) { setValue(target); return; }
    let raf = 0;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      io.disconnect();
      const t0 = performance.now();
      const step = (t: number) => {
        const p = Math.min(1, (t - t0) / ms), eased = 1 - Math.pow(1 - p, 3);
        setValue(Math.round(target * eased));
        if (p < 1) raf = requestAnimationFrame(step);
      };
      raf = requestAnimationFrame(step);
    }, { threshold: 0.4 });
    io.observe(el);
    return () => { io.disconnect(); cancelAnimationFrame(raf); };
  }, [target, ms, reduced]);
  return { ref, value };
}

/** Writes `--p` (0 → 1) on the element as it travels through the viewport; no React re-renders. */
export function useScrollProgress<T extends HTMLElement>(start = 1, end = 0.25) {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (reduced) { el.style.setProperty("--p", "1"); return; }
    let raf = 0;
    const update = () => {
      raf = 0;
      const r = el.getBoundingClientRect(), vh = window.innerHeight;
      const from = vh * start, to = vh * end - r.height * 0.5;
      const p = Math.min(1, Math.max(0, (from - r.top) / (from - to)));
      el.style.setProperty("--p", p.toFixed(3));
    };
    const on = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    return () => { window.removeEventListener("scroll", on); window.removeEventListener("resize", on); cancelAnimationFrame(raf); };
  }, [reduced, start, end]);
  return ref;
}

/** Cycles 0..count-1 every `ms` while the element is on screen (paused off screen and with reduced motion). */
export function useCycle<T extends HTMLElement>(count: number, ms: number) {
  const ref = useRef<T>(null);
  const reduced = useReducedMotion();
  const [i, setI] = useState(0);
  const [visible, setVisible] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || !("IntersectionObserver" in window)) return;
    const io = new IntersectionObserver(([e]) => setVisible(!!e?.isIntersecting), { threshold: 0.25 });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  useEffect(() => {
    if (reduced || !visible || count < 2) return;
    const t = window.setInterval(() => setI((v) => (v + 1) % count), ms);
    return () => clearInterval(t);
  }, [reduced, visible, count, ms, i]);
  return { ref, i, setI, visible, reduced };
}
