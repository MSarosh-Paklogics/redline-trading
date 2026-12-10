import type { FormEvent, ReactNode } from "react";
import { Link } from "react-router-dom";
import { Input } from "@/components/ui/input";

export function AuthFrame({ title, onSubmit, children }: { title: string; onSubmit?: (e: FormEvent) => void; children: ReactNode }) {
  return (
    <main className="grid min-h-screen place-items-center bg-background p-4">
      <form onSubmit={onSubmit} className="rl-card w-full max-w-sm space-y-4 p-6">
        <h1 className="text-lg font-semibold text-foreground">{title}</h1>
        {children}
      </form>
    </main>
  );
}

export const ToLogin = () => <Link to="/login" className="block text-center text-sm underline">Back to sign in</Link>;

export const Problem = ({ text }: { text: string }) => (text ? <p role="alert" className="text-sm text-destructive">{text}</p> : null);

export function Field({ label, hint, ...props }: { label: string; hint?: string } & React.ComponentProps<"input">) {
  return (
    <label className="block space-y-1 text-sm">
      <span>{label}</span>
      <Input {...props} />
      {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
    </label>
  );
}
