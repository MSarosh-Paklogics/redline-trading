import { REDLINE_ORIGIN } from "@/app/config/redline";
import { queryClient } from "@/app/providers/queryClient";
import { useAuthStore } from "@/store/auth.store";
import { createCall } from "./client";
import { CHANNEL_NAME, META_KEY, createSession, type AuthSession, type Deps } from "./session";

function supportedStorage(): Storage | null {
  try {
    localStorage.setItem(`${META_KEY}-probe`, "1");
    localStorage.removeItem(`${META_KEY}-probe`);
    return localStorage;
  } catch {
    return null;
  }
}

function build(): AuthSession | null {
  const storage = REDLINE_ORIGIN ? supportedStorage() : null;
  if (!REDLINE_ORIGIN || !storage || !navigator.locks || typeof BroadcastChannel === "undefined") {
    useAuthStore.setState({ status: "unsupported" });
    return null;
  }
  const session = createSession({
    call: createCall(REDLINE_ORIGIN),
    storage,
    locks: { request: (name, task) => navigator.locks.request(name, task) as ReturnType<typeof task> },
    channel: new BroadcastChannel(CHANNEL_NAME) as unknown as Deps["channel"],
    emit: (patch) => useAuthStore.setState(patch),
    reset: () => {
      void queryClient.cancelQueries();
      queryClient.clear();
    },
  });
  // a dropped broadcast is covered by the storage event, and by the checks around every request
  window.addEventListener("storage", (e) => {
    if (e.key === META_KEY || e.key === null) session.sync();
  });
  void session.restore();
  return session;
}

let instance: AuthSession | null | undefined;
/** One per page load, so StrictMode double effects cannot start a second restoration. */
export function authSession(): AuthSession | null {
  if (instance === undefined) instance = build();
  return instance;
}
