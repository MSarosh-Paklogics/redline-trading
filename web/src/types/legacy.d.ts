// Shared vanilla modules from the repo root (drawing tools, indicators, engine read, backend adapter),
// loaded for their side effects on the Lightweight Chart page.
declare module "*chart-drawings.js";
declare module "*chart-indicators.js";
declare module "*chart-engines.js";
declare module "*backend-api.js";

interface RedlineDrawView {
  frame: HTMLElement;
  W: number;
  H: number;
  key: string;
  all: { t: number; o: number; h: number; l: number; c: number; v: number }[];
  box: { x0: number; x1: number; y0: number; y1: number };
}

interface RedlineDrawHost {
  active: () => boolean;
  tf: () => string;
  symbol: () => string;
  frame: () => HTMLElement | null;
  rail: () => HTMLElement | null;
  view: () => RedlineDrawView | null;
  kToX: (k: number) => number;
  xToK: (x: number) => number;
  pToY: (p: number) => number;
  yToP: (y: number) => number;
  volume: () => boolean;
  setVolume: (on: boolean) => void;
}

interface Window {
  redlineHosted?: boolean;
  redlineDrawHost?: RedlineDrawHost;
  redlineDrawings?: { setTool: (id: string | null) => void };
  redlineIndicators?: { toggle: () => void; redraw: () => void };
  redlineChart?: { model: unknown; load: () => Promise<unknown>; panel: () => string };
  openModal?: (title: string, body: string, footer?: string) => HTMLDialogElement;
  closeModal?: () => void;
  toast?: (message: string) => void;
  esc?: (value: unknown) => string;
  render?: () => void;
}
declare module "*engine22-cards.js";
declare module "*market-xray.js";
declare module "*xray-sections.js";
declare module "*cockpit-cluster.js";
declare module "*market-pulse.js";
declare module "*dashboard-board.js";
declare module "*live-quotes.js";
declare module "*journal-live.js";
declare module "*journal-real.js";
declare module "*strategies-live.js";
declare module "*engine11-history.js";
