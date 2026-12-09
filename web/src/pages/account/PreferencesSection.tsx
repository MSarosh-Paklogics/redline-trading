import { useEffect, useState, type FormEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ButtonLoader } from "@/components/common/ButtonLoader";
import { Input } from "@/components/ui/input";
import { accountKey, useSelf } from "@/queries/account/useAccountQueries";
import { authSession } from "@/services/auth";
import { errorMessage } from "@/services/auth/messages";
import type { Preferences, SelfData } from "@/services/auth/types";
import { useAuthStore } from "@/store/auth.store";
import { useAction } from "@/pages/auth/useAction";

const ZONE = /^(UTC|GMT|[A-Za-z_]+(\/[A-Za-z0-9_+-]+)+)$/;

/** Account preferences held by the backend. Local trading preferences (Settings page) are separate and untouched. */
export default function PreferencesSection() {
  const userId = useAuthStore((s) => s.user?.id);
  const qc = useQueryClient();
  const self = useSelf();
  const saved = self.data?.preferences;
  const [theme, setTheme] = useState<Preferences["theme"]>("system");
  const [zone, setZone] = useState("");
  const [ok, setOk] = useState(false);
  const { busy, error, setError, run } = useAction();
  useEffect(() => {
    if (saved) { setTheme(saved.theme); setZone(saved.timeZone ?? ""); }
  }, [saved]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    const auth = authSession();
    if (!auth || !saved) return;
    const timeZone = zone.trim() || null;
    if (timeZone && !ZONE.test(timeZone)) return setError("Use a time zone like Europe/London, UTC or GMT.");
    const patch: Partial<Preferences> = {};
    if (theme !== saved.theme) patch.theme = theme;
    if (timeZone !== saved.timeZone) patch.timeZone = timeZone;
    if (!Object.keys(patch).length) return;
    setOk(false);
    const preferences = await run(async () => (await auth.authedWrite("/api/v1/users/me/preferences", "PATCH", patch, userId)) as Preferences);
    if (preferences) {
      qc.setQueryData<SelfData>(accountKey(userId, "self"), (old) => (old ? { ...old, preferences } : old));
      setOk(true);
    }
  }

  return (
    <section className="rl-card max-w-lg space-y-3 p-5 text-sm" aria-labelledby="prefs-h">
      <h2 id="prefs-h" className="text-base font-semibold text-foreground">Account preferences</h2>
      {self.isPending && <p role="status" className="text-muted-foreground">Loading…</p>}
      {self.isError && <p role="alert" className="text-destructive">{errorMessage(self.error)}</p>}
      {saved && (
        <form onSubmit={submit} className="space-y-2">
          <label className="block space-y-1">
            <span>Theme</span>
            <select value={theme} onChange={(e) => { setTheme(e.target.value as Preferences["theme"]); setOk(false); }} className="h-9 w-full rounded-md border border-input bg-transparent px-3 text-sm">
              <option value="system">System</option>
              <option value="light">Light</option>
              <option value="dark">Dark</option>
            </select>
          </label>
          <label className="block space-y-1">
            <span>Time zone</span>
            <Input value={zone} onChange={(e) => { setZone(e.target.value); setOk(false); }} maxLength={64} placeholder="Region/City, UTC or GMT; empty for none" />
          </label>
          {error && <p role="alert" className="text-destructive">{error}</p>}
          {ok && <p role="status">Saved.</p>}
          <ButtonLoader type="submit" loading={busy}>Save</ButtonLoader>
        </form>
      )}
    </section>
  );
}
