import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Practice paper desk, kept in this browser only. Nothing here is ever sent to the backend or a broker
 * (Redline is signal-only); fills use the live quotes the page reads.
 */
export type Side = "Long" | "Short";
export interface PaperPosition {
  id: string;
  symbol: string;
  side: Side;
  qty: number;
  entry: number;
  stop: number | null;
  target: number | null;
  openedAt: string;
}
export interface PaperOrder {
  id: string;
  symbol: string;
  side: Side;
  qty: number;
  limit: number;
  stop: number | null;
  target: number | null;
  createdAt: string;
}
export interface PaperClosed extends PaperPosition {
  exit: number;
  pnl: number;
  reason: string;
  closedAt: string;
  notes?: string;
  rating?: string;
}

export const START_CASH = 100_000;
/** Dollars per point. Futures are whole contracts; everything else is shares. */
export const MULT: Record<string, number> = { ES: 50, MES: 5 };
/** Simplified buying-power reserve per futures contract (practice rule, not an exchange margin). */
export const FUT_RESERVE: Record<string, number> = { ES: 15_000, MES: 1_500 };
export const mult = (s: string) => MULT[s] ?? 1;
export const reserveOf = (s: string, qty: number, price: number) => (FUT_RESERVE[s] !== undefined ? FUT_RESERVE[s]! * qty : price * qty);
export const pnlOf = (p: { side: Side; qty: number; entry: number; symbol: string }, exit: number) => (exit - p.entry) * p.qty * mult(p.symbol) * (p.side === "Long" ? 1 : -1);

interface PaperState {
  positions: PaperPosition[];
  orders: PaperOrder[];
  closed: PaperClosed[];
  open: (p: Omit<PaperPosition, "id" | "openedAt">) => void;
  place: (o: Omit<PaperOrder, "id" | "createdAt">) => void;
  cancel: (id: string) => void;
  fill: (id: string, price: number) => void;
  close: (id: string, exit: number, reason: string) => void;
  review: (id: string, notes: string, rating: string) => void;
  reset: () => void;
}

const uid = () => (crypto.randomUUID ? crypto.randomUUID() : `${Date.now()}-${Math.random()}`);

export const usePaperStore = create<PaperState>()(
  persist(
    (set) => ({
      positions: [],
      orders: [],
      closed: [],
      open: (p) => set((s) => ({ positions: [...s.positions, { ...p, id: uid(), openedAt: new Date().toISOString() }] })),
      place: (o) => set((s) => ({ orders: [...s.orders, { ...o, id: uid(), createdAt: new Date().toISOString() }] })),
      cancel: (id) => set((s) => ({ orders: s.orders.filter((o) => o.id !== id) })),
      fill: (id, price) =>
        set((s) => {
          const o = s.orders.find((x) => x.id === id);
          if (!o) return s;
          const pos: PaperPosition = { id: o.id, symbol: o.symbol, side: o.side, qty: o.qty, entry: price, stop: o.stop, target: o.target, openedAt: new Date().toISOString() };
          return { orders: s.orders.filter((x) => x.id !== id), positions: [...s.positions, pos] };
        }),
      close: (id, exit, reason) =>
        set((s) => {
          const p = s.positions.find((x) => x.id === id);
          if (!p) return s;
          const c: PaperClosed = { ...p, exit, pnl: pnlOf(p, exit), reason, closedAt: new Date().toISOString(), rating: "Not reviewed" };
          return { positions: s.positions.filter((x) => x.id !== id), closed: [c, ...s.closed] };
        }),
      review: (id, notes, rating) => set((s) => ({ closed: s.closed.map((c) => (c.id === id ? { ...c, notes: notes.slice(0, 3000), rating } : c)) })),
      reset: () => set({ positions: [], orders: [], closed: [] }),
    }),
    { name: "redline-paper-desk-v1" },
  ),
);
