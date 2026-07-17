import { SidebarInset, SidebarProvider } from "@/components/ui/sidebar";
import { AppSidebar } from "./app-sidebar";
import { AppHeader } from "./app-header";
import type { NavGroup } from "@/types";

interface AppLayoutProps {
  children: React.ReactNode;
  navGroups: NavGroup[];
  pageTitle?: string;
}

export function AppLayout({ children, navGroups, pageTitle }: AppLayoutProps) {
  return (
    <SidebarProvider>
      <AppSidebar navGroups={navGroups} />
      <SidebarInset>
        <AppHeader title={pageTitle} />
        <main className="flex flex-1 flex-col gap-4 p-4 md:p-6">
          {children}
        </main>
      </SidebarInset>
    </SidebarProvider>
  );
}
