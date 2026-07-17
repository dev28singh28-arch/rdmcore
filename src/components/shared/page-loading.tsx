import { Spinner } from "@/components/ui/spinner";
import { cn } from "@/lib/utils";

interface PageLoadingProps {
  className?: string;
}

export function PageLoading({ className }: PageLoadingProps) {
  return (
    <div className={cn("flex flex-1 items-center justify-center py-20", className)}>
      <div className="flex flex-col items-center gap-3">
        <Spinner className="size-6 text-primary" />
        <p className="text-sm text-muted-foreground">Loading...</p>
      </div>
    </div>
  );
}
