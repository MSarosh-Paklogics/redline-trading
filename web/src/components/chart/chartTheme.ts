// Canvas colours for Lightweight Charts. The chart draws on a canvas, so it needs literal colours;
// they match the Redline tokens in globals.css and Brian's / TradingView's candle colours.
export const CHART_THEME = {
  background: "#0b0b0c",
  text: "#d1d4dc",
  grid: "#1e222d",
  border: "#2a2e39",
  crosshair: "#b2b5be",
  crosshairLabel: "#363a45",
  up: "#26a69a",
  down: "#ef5350",
  volumeUp: "rgba(38,166,154,0.45)",
  volumeDown: "rgba(239,83,80,0.45)",
  ema: { 10: "#ffffff", 20: "#b18ee9", 50: "#65b8ff", 200: "#ffcc00" } as Record<number, string>,
  zone: {
    institutional: "#1fd1b0",
    negotiated: "#ffb02e",
    accumulation: "#60a5fa",
    distribution: "#f87171",
  },
} as const;

export const CHART_TIMEZONE = "America/Phoenix";
