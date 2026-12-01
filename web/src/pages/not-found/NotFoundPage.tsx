import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ROUTES } from "@/shared/constants/routes";

export default function NotFoundPage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-4 bg-background text-center">
      <p className="text-sm font-medium uppercase tracking-widest text-muted-foreground">
        404 — Page not found
      </p>
      <h1 className="text-4xl font-bold tracking-tight">You found a dead end.</h1>
      <p className="max-w-sm text-sm text-muted-foreground">
        The page you are looking for doesn't exist or has been moved.
      </p>
      <Button asChild>
        <Link to={ROUTES.ROOT}>Back to home</Link>
      </Button>
    </div>
  );
}
