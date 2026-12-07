import { useState } from "react";
import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { authSession } from "@/services/auth";
import { errorMessage } from "@/services/auth/messages";
import { useAuthStore } from "@/store/auth.store";
import PasswordSection from "./PasswordSection";
import PreferencesSection from "./PreferencesSection";
import ProfileSection from "./ProfileSection";
import SessionsSection from "./SessionsSection";

export default function AccountPage() {
  const session = useAuthStore((s) => s.session);
  const [error, setError] = useState("");
  const run = (action: "logout" | "logoutAll") => {
    setError("");
    void authSession()?.[action]().catch((e: unknown) => setError(errorMessage(e)));
  };

  return (
    <div className="h-full space-y-4 overflow-y-auto p-6">
      <section className="rl-card max-w-lg space-y-3 p-5 text-sm">
        <h1 className="text-base font-semibold text-foreground">Account</h1>
        {session && <p className="text-muted-foreground">Session expires {new Date(session.expiresAt).toLocaleString()}</p>}
        {error && <p role="alert" className="text-destructive">{error}</p>}
        <div className="flex gap-2">
          <Button onClick={() => run("logout")}>Sign out</Button>
          <Button variant="outline" onClick={() => run("logoutAll")}>Sign out everywhere</Button>
        </div>
      </section>
      <ProfileSection />
      <PreferencesSection />
      <PasswordSection />
      <section className="rl-card max-w-lg space-y-2 p-5 text-sm" aria-labelledby="mfa-h">
        <h2 id="mfa-h" className="text-base font-semibold text-foreground">Two-step verification</h2>
        <p className="text-muted-foreground">Set up or replace your authenticator app. Turning two-step off is not offered.</p>
        <Button asChild variant="outline"><Link to="/security/two-step">Set up or replace authenticator</Link></Button>
      </section>
      <SessionsSection />
    </div>
  );
}
