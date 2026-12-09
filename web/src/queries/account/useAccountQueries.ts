import { useQuery } from "@tanstack/react-query";
import { authSession } from "@/services/auth";
import type { ListedSession, Preferences, Profile, SelfData } from "@/services/auth/types";
import { useAuthStore } from "@/store/auth.store";

/*
 * Account-scoped server state. Every key carries the verified user id, the coordinator drops the whole cache on any
 * sign-out or account change, and a response that arrives after the generation moved is rejected there, so another
 * customer's data can neither be shown nor cached under the wrong key.
 */
const read = <T>(path: "/api/v1/users/me" | "/api/v1/auth/sessions", as: string | undefined) => async (): Promise<T> => {
  const auth = authSession();
  if (!auth) throw new Error("unavailable");
  return (await auth.authedGet(path, as)) as T;
};

export const accountKey = (userId: string | undefined, part: "self" | "sessions") => ["account", userId, part] as const;

export function useSelf() {
  const id = useAuthStore((s) => s.user?.id);
  return useQuery({ queryKey: accountKey(id, "self"), queryFn: read<SelfData>("/api/v1/users/me", id), enabled: !!id, retry: false });
}

export function useSessions() {
  const id = useAuthStore((s) => s.user?.id);
  return useQuery({ queryKey: accountKey(id, "sessions"), queryFn: read<ListedSession[]>("/api/v1/auth/sessions", id), enabled: !!id, retry: false, staleTime: 0 });
}

export type { ListedSession, Preferences, Profile };
