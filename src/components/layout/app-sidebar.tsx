import { NavLink, useLocation } from "react-router-dom";
import { Dumbbell } from "lucide-react";
import {
  Sidebar,
  SidebarContent,
  SidebarFooter,
  SidebarGroup,
  SidebarGroupContent,
  SidebarGroupLabel,
  SidebarHeader,
  SidebarMenu,
  SidebarMenuButton,
  SidebarMenuItem,
  SidebarRail,
  SidebarSeparator,
} from "@/components/ui/sidebar";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { useAuth } from "@/lib/auth-context";
import { CURRENT_CLIENT, ROLE_LABELS, ROLE_COLORS } from "@/constants/app";
import type { NavGroup } from "@/types";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  navGroups: NavGroup[];
}

function getInitials(name: string) {
  return name
    .split(" ")
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
}

export function AppSidebar({ navGroups }: AppSidebarProps) {
  const { profile } = useAuth();
  const location = useLocation();

  return (
    <Sidebar collapsible="icon">
      {/* Brand Header */}
      <SidebarHeader className="px-3 py-4">
        <div className="flex items-center gap-2.5 px-1">
          <div className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground shadow-sm">
            <Dumbbell className="size-4" />
          </div>
          <div className="flex min-w-0 flex-col group-data-[collapsible=icon]:hidden">
            <span className="truncate text-sm font-semibold text-foreground">
              {profile?.gym_name || CURRENT_CLIENT.name}
            </span>
            <span className="truncate text-xs text-muted-foreground">
              RDM Core
            </span>
          </div>
        </div>
      </SidebarHeader>

      <SidebarSeparator />

      {/* Navigation */}
      <SidebarContent className="gap-0 py-2">
        {navGroups.map((group, i) => (
          <SidebarGroup key={i} className="py-1">
            {group.label && (
              <SidebarGroupLabel className="px-3 text-[11px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                {group.label}
              </SidebarGroupLabel>
            )}
            <SidebarGroupContent>
              <SidebarMenu>
                {group.items.map((item) => {
                  const isActive = location.pathname === item.href;
                  return (
                    <SidebarMenuItem key={item.href}>
                      <SidebarMenuButton
                        asChild
                        isActive={isActive}
                        tooltip={item.label}
                        className={cn(
                          "relative h-9 gap-3 rounded-md px-3 text-sm font-medium transition-all",
                          isActive
                            ? "bg-primary/10 text-primary hover:bg-primary/15"
                            : "text-muted-foreground hover:bg-accent hover:text-foreground"
                        )}
                      >
                        <NavLink to={item.href}>
                          <item.icon
                            className={cn(
                              "size-4 shrink-0",
                              isActive ? "text-primary" : "text-muted-foreground"
                            )}
                          />
                          <span>{item.label}</span>
                          {item.badge !== undefined && item.badge > 0 && (
                            <Badge
                              variant="default"
                              className="ml-auto h-4 min-w-4 rounded-full px-1 text-[10px] font-semibold"
                            >
                              {item.badge}
                            </Badge>
                          )}
                        </NavLink>
                      </SidebarMenuButton>
                    </SidebarMenuItem>
                  );
                })}
              </SidebarMenu>
            </SidebarGroupContent>
          </SidebarGroup>
        ))}
      </SidebarContent>

      <SidebarSeparator />

      {/* User Footer */}
      {profile && (
        <SidebarFooter className="px-3 py-3">
          <div className="flex items-center gap-2.5 px-1">
            <Avatar className="size-7 shrink-0">
              <AvatarFallback className="bg-primary/15 text-xs font-semibold text-primary">
                {getInitials(profile.full_name)}
              </AvatarFallback>
            </Avatar>
            <div className="flex min-w-0 flex-1 flex-col group-data-[collapsible=icon]:hidden">
              <span className="truncate text-xs font-semibold text-foreground">
                {profile.full_name}
              </span>
              <span
                className={cn(
                  "mt-0.5 w-fit rounded-full px-1.5 py-px text-[10px] font-medium",
                  ROLE_COLORS[profile.role]
                )}
              >
                {ROLE_LABELS[profile.role]}
              </span>
            </div>
          </div>
        </SidebarFooter>
      )}

      <SidebarRail />
    </Sidebar>
  );
}
