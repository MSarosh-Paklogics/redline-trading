import type { IChartApi, ISeriesApi, Logical } from "lightweight-charts";
import { toast } from "sonner";
import type { Bar } from "@/shared/types/market";

interface HostOptions {
  frame: () => HTMLElement | null;
  rail: () => HTMLElement | null;
  api: () => { chart: IChartApi; series: ISeriesApi<"Candlestick">; bars: Bar[] } | null;
  symbol: () => string;
  tf: () => string;
  volume: () => boolean;
  setVolume: (on: boolean) => void;
}

export const ENGINES_EVENT = "redline:engines-updated";

let loading: Promise<unknown> | null = null;

/**
 * The 48 drawing tools are the shared chart-drawings.js (repo root, geometry unit-tested by npm test); they run only
 * while a chart host is mounted. The engine read and the indicators are React (EngineParts, indicators/).
 */
export function loadChartTools() {
  installBridge();
  loading ??= (async () => {
    await import("../../../../backend-api.js");
    await import("../../../../chart-drawings.js");
  })();
  return loading;
}

/** Lets the shared modules map bar time / price to pixels on the Lightweight Chart. */
export function installDrawHost(o: HostOptions) {
  let mounted = true;
  const host: RedlineDrawHost = {
    active: () => mounted,
    tf: () => o.tf(),
    symbol: () => o.symbol(),
    frame: o.frame,
    rail: o.rail,
    volume: o.volume,
    setVolume: o.setVolume,
    view: () => {
      const a = o.api();
      const f = o.frame();
      if (!a || !f || a.bars.length < 2) return null;
      const ts = a.chart.timeScale();
      return {
        frame: f,
        W: f.clientWidth,
        H: f.clientHeight,
        key: o.symbol(),
        all: a.bars.map((b) => ({ t: b.time, o: b.open, h: b.high, l: b.low, c: b.close, v: b.volume })),
        box: { x0: 0, x1: ts.width(), y0: 0, y1: f.clientHeight - ts.height() },
      };
    },
    kToX: (k) => o.api()?.chart.timeScale().logicalToCoordinate(k as Logical) ?? NaN,
    xToK: (x) => o.api()?.chart.timeScale().coordinateToLogical(x) ?? 0,
    pToY: (p) => o.api()?.series.priceToCoordinate(p) ?? NaN,
    yToP: (y) => o.api()?.series.coordinateToPrice(y) ?? NaN,
  };
  window.redlineDrawHost = host;
  return () => {
    mounted = false;
    window.redlineDrawings?.setTool(null);
    document.querySelector(".ci-menu")?.remove();
    const tv = document.querySelector<HTMLElement>(".tvp");
    if (tv) tv.hidden = true;
    if (window.redlineDrawHost === host) delete window.redlineDrawHost;
  };
}

/**
 * Globals the shared vanilla modules use from app.js: dialogs, toast, esc, render, and the page
 * building helpers panel() / stat() / btn() / icon() with the same markup (stat() without the
 * decorative sparkline, which is not data).
 */
export function installBridge() {
  if (window.redlineHosted) return;
  window.redlineHosted = true;
  const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
  window.esc = esc;
  const g = window as unknown as Record<string, unknown>;
  g.icon = () => "";
  g.panel = (title: string, body: string, action = "", sub = "") =>
    `<section class="panel"><div class="panel-head"><div><div class="panel-title">${title}</div>${sub ? `<div class="panel-sub">${sub}</div>` : ""}</div>${action}</div>${body}</section>`;
  g.stat = (label: string, value: string, change: string, note: string, _ico = "", color = "up") =>
    `<div class="stat"><div class="stat-label">${label}</div><div class="stat-value">${value}</div><div class="stat-bottom"><span class="${color}">${change}</span><span>${note}</span></div></div>`;
  g.btn = (label: string, action = "", primary = false) => `<button class="btn${primary ? " primary" : ""}" ${action ? `data-action="${action}"` : ""}>${label}</button>`;
  g.head = (title: string, subtitle: string) => `<div class="page-head"><div><h1>${title}</h1><p>${subtitle}</p></div></div>`;
  window.render = () => window.dispatchEvent(new Event(ENGINES_EVENT));
  window.toast = (m) => toast(m);
  const dialog = () => document.getElementById("modal") as HTMLDialogElement | null;
  window.openModal = (title, body, footer = "") => {
    const d = dialog();
    if (!d) throw new Error("#modal is missing");
    if (d.open) d.close();
    d.innerHTML = `<div class="modal-head"><h2>${title}</h2><button type="button" class="icon-btn" data-action="modal-close" aria-label="Close dialog">✕</button></div><div class="modal-body">${body}</div>${footer ? `<div class="modal-footer">${footer}</div>` : ""}`;
    d.showModal();
    d.onclick = (e) => {
      const t = e.target as HTMLElement;
      if (t.closest('[data-action="modal-close"]') || t === d) d.close();
    };
    return d;
  };
  window.closeModal = () => dialog()?.close();
}

/** The React app shows market open/closed instead of "LIVE BACKEND" labels; strip them from hosted vanilla HTML. */
export function cleanHosted(html: string): string {
  return html
    .replace(/<span class="pill[^"]*">\s*LIVE BACKEND\s*<\/span>/g, "")
    .replace(/\s*·\s*LIVE BACKEND/g, "")
    .replace(/LIVE BACKEND\s*·\s*/g, "")
    .replace(/LIVE SIGNAL BOARD/g, "SIGNAL BOARD");
}
