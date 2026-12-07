import { create } from "zustand";
import type { AuthState } from "@/services/auth/session";

/** Memory only: no persist middleware, and no token (the session coordinator keeps that). */
export const useAuthStore = create<AuthState>()(() => ({ status: "loading", user: null, session: null, notice: null }));
