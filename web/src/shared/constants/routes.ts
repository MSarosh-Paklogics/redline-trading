export const ROUTES = {
  ROOT: "/",
  OVERVIEW: "/overview",
  CHART: "/chart",
  CHART_CLASSIC: "/chart/classic",
  XRAY: "/xray",
  SIGNALS: "/signals",
  SECTORS: "/sectors",
  STRATEGIES: "/strategies",
  STRATEGIES_FULL: "/strategies/full",
  JOURNAL: "/journal",
  ENGINES: "/engines",
  ENGINE_LEARNING: "/engine-learning",
  ENGINE_LEARNING_DETAIL: "/engine-learning/:engineId",
  METERS: "/meters",
  ENZO: "/enzo",
  SETTINGS: "/settings",
  PAPER: "/paper",
  REFERENCES: "/references",
  CONTROLS: "/controls",
} as const;

export type AppRoute = (typeof ROUTES)[keyof typeof ROUTES];
