export type E29Tone = "good" | "warn" | "bad" | "info" | "purple" | "muted" | "text";
export interface E29CardView {
  key: string;
  title: string;
  headline: string;
  sentence: string;
  tone: E29Tone;
  stale: boolean;
  staleText: string | null;
  lines: string[];
  notes: string[];
  warning: string | null;
  warnings: string[];
  unavailable?: boolean;
  levels?: { price: string; name: string }[];
  events?: string[];
  eventTones?: string[];
}
export interface E29View {
  header: { text: string | null; problems: string[] };
  available: boolean;
  reason: string | null;
  updated: string | null;
  dataStale: boolean;
  dataStaleText: string | null;
  foundations: { label: string; text: string; tone: E29Tone }[];
  cards: E29CardView[];
}
export function selectEngine29PreviewView(data: unknown, opts?: { now?: number }): E29View;
export default selectEngine29PreviewView;
