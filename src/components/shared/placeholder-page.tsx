import { Construction } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { PageHeader } from "@/components/shared/page-header";
import { EmptyState } from "@/components/shared/empty-state";

interface PlaceholderPageProps {
  title: string;
  description?: string;
  badge?: string;
}

export function PlaceholderPage({ title, description, badge }: PlaceholderPageProps) {
  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title={title}
        description={description ?? "This section is coming in the next development iteration."}
        action={
          badge ? (
            <Badge variant="outline" className="text-xs">
              {badge}
            </Badge>
          ) : undefined
        }
      />
      <EmptyState
        icon={Construction}
        title="Under Construction"
        description="This page is scaffolded and ready for feature implementation."
      />
    </div>
  );
}
