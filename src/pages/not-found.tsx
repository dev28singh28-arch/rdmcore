import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { ArrowLeft, Frown } from "lucide-react";

export default function NotFoundPage() {
  const navigate = useNavigate();
  return (
    <div className="flex min-h-svh flex-col items-center justify-center gap-6 bg-background px-4">
      <div className="flex flex-col items-center gap-3 text-center">
        <div className="flex size-16 items-center justify-center rounded-full bg-muted">
          <Frown className="size-8 text-muted-foreground" />
        </div>
        <div>
          <h1 className="text-6xl font-extrabold tracking-tight text-foreground">404</h1>
          <p className="mt-2 text-lg font-medium text-foreground">Page not found</p>
          <p className="mt-1 text-sm text-muted-foreground">
            The page you're looking for doesn't exist or has been moved.
          </p>
        </div>
        <Button
          variant="outline"
          className="mt-2 gap-2"
          onClick={() => navigate(-1)}
        >
          <ArrowLeft className="size-4" />
          Go back
        </Button>
      </div>
    </div>
  );
}
