import { useState } from "react";
import { Button } from "@/components/ui/button";
import { authSession } from "@/services/auth";
import { errorMessage } from "@/services/auth/messages";
import { useAuthStore } from "@/store/auth.store";

export default function AccountPage() {
  const { user, session } = useAuthStore();
  const [error, setError] = useState("");
  const run = (action: "logout" | "logoutAll") => {
    setError("");
    void authSession()?.[action]().catch((e: unknown) => setError(errorMessage(e)));
  };

  return (
    <div className="h-full overflow-y-auto p-6">
      <section className="rl-card max-w-lg space-y-3 p-5 text-sm">
        <h1 className="text-base font-semibold text-foreground">Account</h1>
        <p>{user?.email}</p>
        {session && <p className="text-muted-foreground">Session expires {new Date(session.expiresAt).toLocaleString()}</p>}
        <p className="text-muted-foreground">Profile, preferences, password, two-step and session management: not available yet (planned next).</p>
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex gap-2">
          <Button onClick={() => run("logout")}>Sign out</Button>
          <Button variant="outline" onClick={() => run("logoutAll")}>Sign out everywhere</Button>
        </div>
      </section>
    </div>
  );
}
