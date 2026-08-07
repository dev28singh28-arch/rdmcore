import type { Client } from "@/types";

export const CURRENT_CLIENT: Client = {
  id: "fitness-hub",
  name: "Fitness Hub",
  primaryColor: "#2563EB",
};

export const APP_NAME = "RDM Core";

export const ROLE_LABELS: Record<string, string> = {
  superadmin: "Superadmin",
  owner: "Owner",
  receptionist: "Receptionist",
  trainer: "Trainer",
  member: "Member",
};

export const ROLE_COLORS: Record<string, string> = {
  superadmin: "bg-slate-100 text-slate-700 dark:bg-slate-900/30 dark:text-slate-300",
  owner: "bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-400",
  receptionist: "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400",
  trainer: "bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400",
  member: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
};
