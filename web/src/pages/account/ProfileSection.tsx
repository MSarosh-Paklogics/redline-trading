import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { Input } from "@/components/ui/input";
import { accountKey, useSelf } from "@/queries/account/useAccountQueries";
import { authSession } from "@/services/auth";
import { errorMessage } from "@/services/auth/messages";
import type { SelfData } from "@/services/auth/types";
import { useAuthStore } from "@/store/auth.store";
import { useAction } from "@/pages/auth/useAction";

export default function ProfileSection() {
  const userId = useAuthStore((s) => s.user?.id);
  const email = useAuthStore((s) => s.user?.email);
  const qc = useQueryClient();
  const self = useSelf();
  const saved = self.data?.profile.displayName ?? "";
  const [name, setName] = useState("");
  const [ok, setOk] = useState(false);
  const { busy, error, run } = useAction();
  useEffect(() => { setName(saved); }, [saved]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const auth = authSession();
    if (!auth || !self.data) return;
    setOk(false);
    const next = name.trim();
    const profile = await run(async () => (await auth.authedWrite("/api/v1/users/me/profile", "PATCH", { displayName: next || null }, userId)) as SelfData["profile"]);
    if (profile) {
      qc.setQueryData<SelfData>(accountKey(userId, "self"), (old) => (old ? { ...old, profile } : old));
      setOk(true);
    }
  }

  return (
    <section className="rl-card max-w-lg space-y-3 p-5 text-sm" aria-labelledby="profile-h">
      <h2 id="profile-h" className="text-base font-semibold text-foreground">Profile</h2>
      <p><span className="text-muted-foreground">Email </span>{email}</p>
      {self.isPending && <p role="status" className="text-muted-foreground">Loading…</p>}
      {self.isError && (
        <p role="alert" className="text-destructive">
          {errorMessage(self.error)} <button type="button" className="underline" onClick={() => void self.refetch()}>Retry</button>
        </p>
      )}
      {self.data && (
        <form onSubmit={submit} className="space-y-2">
          <label className="block space-y-1">
            <span>Display name</span>
            <Input value={name} onChange={(e) => { setName(e.target.value); setOk(false); }} maxLength={80} />
          </label>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          {ok && <p role="status">Saved.</p>}
          <ButtonLoader type="submit" loading={busy} disabled={name.trim() === saved}>Save</ButtonLoader>
        </form>
      )}
    </section>
  );
}
