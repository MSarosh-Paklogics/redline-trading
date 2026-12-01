import { AlertCircle } from "lucide-react";
import { cn } from "@/shared/lib/cn";

type Props = {
  message?: string | null;
  className?: string;
};

export function ErrorMessage({ message, className }: Props) {
  if (!message) return null;
  return (
    <div
      className={cn(
        "flex items-center gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive",
        className,
      )}
    >
      <AlertCircle className="h-4 w-4 shrink-0" />
      <span>{message}</span>
    </div>
  );
}
