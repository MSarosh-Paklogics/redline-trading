import { useRef, useState } from "react";
import { errorMessage } from "@/services/auth/messages";

/** One submit at a time (the ref closes the gap before React re-renders), with the shared error text. */
export function useAction() {
  const running = useRef(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function run<T>(task: () => Promise<T>): Promise<T | undefined> {
    if (running.current) return undefined;
    running.current = true;
    setBusy(true);
    setError("");
    try {
      return await task();
    } catch (e) {
      setError(errorMessage(e));
      return undefined;
    } finally {
      running.current = false;
      setBusy(false);
    }
  }
  return { busy, error, setError, run };
}
