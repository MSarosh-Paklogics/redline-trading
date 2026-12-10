import "../../../../engine22-cards.js";

/** Brian's current Engine 22 card chain, shared with the vanilla Strategies page (repo root engine22-cards.js). */
export interface E22Row {
  label: string;
  value: string;
  touched?: boolean;
}
export interface E22Level {
  label?: string;
  key?: string;
  price?: number | string | null;
  status?: string;
  nearest?: boolean;
  priority?: string;
}
export interface E22FibGroup {
  key: string;
  title: string;
  levels: E22Level[];
  note?: string | null;
}
export interface E22State {
  degree: string;
  label: string;
  active: boolean;
  badge: string;
  direction: string;
  subtitle: string;
  headline: string;
  fibTitle?: string;
  fibGroups?: E22FibGroup[];
  hideLegacyFib?: boolean;
  hideV3Shadow?: boolean;
  rows: E22Row[];
  levels: E22Level[];
  rules: string[];
}
export interface E22Risk {
  status: string;
  statusTone: "up" | "down" | "warn" | "muted";
  warnValue: string;
  warnDetail: string;
  refTitle: string;
  refText: string;
  refBasis: string;
  evidence: string;
  tag?: string;
  boxes?: { title: string; price: string; text: string; red: boolean }[];
}
export interface E22V3 {
  activeWave?: string;
  dataStatus?: string;
  lifecycle?: string;
  sourceTimeframe?: string;
  swingHighCount?: number;
  swingLowCount?: number;
}
export interface E22Cards {
  degreeOrder: (ws: unknown) => string[];
  ownerState: (cw: unknown, degree: string) => E22State | null;
  v3For: (ws: unknown, degree: string) => E22V3 | null;
  legacyFib: (ws: unknown, degree: string, state: E22State | null) => { title: string; rows: E22Row[] } | null;
  touch: (level: E22Level) => { labels: string[]; hit: boolean };
  riskStrip: (ws: unknown, degree: string) => E22Risk;
  toneFor: (degree: string, state: E22State | null) => "short" | "long" | "watch" | "wait";
  showRules: (degree: string) => boolean;
  wavePrice: (v: unknown) => string;
}

export const e22 = (window as unknown as { redlineEngine22Cards: E22Cards }).redlineEngine22Cards;
