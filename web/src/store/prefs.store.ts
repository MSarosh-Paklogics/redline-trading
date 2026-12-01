import { create } from "zustand";
import { persist } from "zustand/middleware";

/** Per-browser preferences (no account, nothing leaves the browser). */
interface PrefsState {
  displayName: string;
  reducedMotion: boolean;
  trafficLights: boolean;
  setTrafficLights: (v: boolean) => void;
  setDisplayName: (v: string) => void;
  setReducedMotion: (v: boolean) => void;
}

export const usePrefsStore = create<PrefsState>()(
  persist(
    (set) => ({
      displayName: "Brian",
      reducedMotion: false,
      trafficLights: true,
      setTrafficLights: (v) => set({ trafficLights: v }),
      setDisplayName: (v) => set({ displayName: v.slice(0, 40) }),
      setReducedMotion: (v) => set({ reducedMotion: v }),
    }),
    { name: "redline-web-prefs-v1" },
  ),
);
