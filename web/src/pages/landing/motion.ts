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
