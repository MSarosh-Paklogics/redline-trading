import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { authSession } from "@/services/auth";
import { useAuthStore } from "@/store/auth.store";
import MfaEnroll from "./MfaEnroll";

/**
 * Public route on purpose: confirming a factor ends every session, and the recovery codes must stay on screen after
 * the guarded layout would have redirected. Starting still needs a verified session; once started the page latches.
 */
export default function TwoStepPage() {
  const status = useAuthStore((s) => s.status);
  const [started, setStarted] = useState(false);
  useEffect(() => { authSession(); }, []);
  useEffect(() => { if (status === "authenticated") setStarted(true); }, [status]);

  if (started) return <MfaEnroll />;
  return (
    <main className="grid min-h-screen place-items-center bg-background text-sm text-muted-foreground">
      {status === "loading" ? <p role="status">Checking your session…</p> : (
        <p>Sign in first. <Link to="/login" state={{ from: "/account" }} className="underline">Go to sign in</Link></p>
      )}
    </main>
  );
}
