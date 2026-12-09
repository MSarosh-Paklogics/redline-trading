import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/common/ConfirmDialog";
import { Button } from "@/components/ui/button";
import { useSessions } from "@/queries/account/useAccountQueries";
import { authSession } from "@/services/auth";
import { RedlineError } from "@/services/auth/client";
import { errorMessage } from "@/services/auth/messages";
import { useAuthStore } from "@/store/auth.store";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const when = (iso: string) => new Date(iso).toLocaleString();

export default function SessionsSection() {
  const userId = useAuthStore((s) => s.user?.id);
  const sessions = useSessions();
  const [revoking, setRevoking] = useState<string | null>(null);
  const [note, setNote] = useState("");
  const running = useRef(false);

  async function revoke(id: string) {
    const auth = authSession();
    if (!auth || running.current || !UUID.test(id)) return;
    running.current = true;
    setRevoking(id);
    setNote("");
    try {
      await auth.authedWrite(`/api/v1/auth/sessions/${id}`, "DELETE", {}, userId);
      setNote("Session ended.");
    } catch (e) {
      // an unknown outcome is never shown as success: the refreshed list is the evidence
      setNote(e instanceof RedlineError && e.status === 0 ? "No confirmed answer. The list below shows what is current." : errorMessage(e));
    } finally {
      running.current = false;
      setRevoking(null);
      void sessions.refetch();
    }
  }

  return (
    <section className="rl-card max-w-lg space-y-3 p-5 text-sm" aria-labelledby="sess-h">
      <h2 id="sess-h" className="text-base font-semibold text-foreground">Signed-in devices</h2>
      {sessions.isPending && <p role="status" className="text-muted-foreground">Loading…</p>}
      {sessions.isError && (
        <p role="alert" className="text-destructive">
          {errorMessage(sessions.error)} <button type="button" className="underline" onClick={() => void sessions.refetch()}>Retry</button>
        </p>
      )}
      {sessions.data?.length === 0 && <p className="text-muted-foreground">No other sessions.</p>}
      <ul className="space-y-2">
        {sessions.data?.map((s) => (
          <li key={s.id} className="flex items-center justify-between gap-3 border-b pb-2">
            <div>
              <p>{s.deviceLabel ?? "Unnamed device"}{s.isCurrent && <strong className="ml-2 text-xs">This device</strong>}</p>
              <p className="text-xs text-muted-foreground">Signed in {when(s.createdAt)} · last refreshed {when(s.lastRefreshedAt)}</p>
            </div>
            {!s.isCurrent && (
              <ConfirmDialog
                trigger={<Button variant="outline" size="sm" disabled={revoking !== null}>{revoking === s.id ? "Ending…" : "End session"}</Button>}
                title="End this session?"
                description="That device is signed out immediately."
                confirmLabel="End session"
                onConfirm={() => void revoke(s.id)}
              />
            )}
          </li>
        ))}
      </ul>
      {note && <p role="status">{note}</p>}
    </section>
  );
}
