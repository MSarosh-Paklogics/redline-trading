import { Loader2 } from "lucide-react";
import type { ComponentProps } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/shared/lib/cn";

type Props = ComponentProps<typeof Button> & {
  loading?: boolean;
  loadingText?: string;
};

export function ButtonLoader({ loading, loadingText, children, disabled, className, ...props }: Props) {
  return (
    <Button disabled={loading || disabled} className={cn(className)} {...props}>
      {loading ? (
        <>
          <Loader2 className="mr-2 h-4 w-4 animate-spin" />
          {loadingText ?? children}
        </>
      ) : (
        children
      )}
    </Button>
  );
}
