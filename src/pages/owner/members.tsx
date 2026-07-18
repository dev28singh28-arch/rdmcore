import { useCallback, useEffect, useMemo, useState } from "react";
import {
  MoreHorizontal,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";
import { format, parseISO } from "date-fns";
import { PageHeader } from "@/components/shared/page-header";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { supabase } from "@/lib/supabase";
import { cn } from "@/lib/utils";

type MemberStatus = "active" | "expired";
type FilterValue = "all" | MemberStatus;

interface MemberRow {
  id: string;
  full_name: string;
  phone: string;
  membership_plan: string;
  status: string;
  expiry_date: string;
}

const FILTERS: { label: string; value: FilterValue }[] = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Expired", value: "expired" },
];

function getInitials(name: string): string {
  return name
    .split(" ")
    .filter(Boolean)
    .map((part) => part[0])
    .slice(0, 2)
    .join("")
    .toUpperCase();
}

function formatDisplayDate(date: string): string {
  try {
    return format(parseISO(date), "MMM d, yyyy");
  } catch {
    return date;
  }
}

function normalizeStatus(status: string | null | undefined): MemberStatus | null {
  const normalized = status?.trim().toLowerCase();
  return normalized === "active" || normalized === "expired" ? normalized : null;
}

function MemberStatusBadge({ status }: { status: string }) {
  const normalizedStatus = normalizeStatus(status);

  return (
    <Badge
      variant={normalizedStatus === "active" ? "default" : "secondary"}
      className={cn(
        normalizedStatus === "active" &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
        normalizedStatus === "expired" &&
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
      )}
    >
      {normalizedStatus ? `${normalizedStatus[0].toUpperCase()}${normalizedStatus.slice(1)}` : status}
    </Badge>
  );
}

function MemberActionsMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="ghost" size="icon-sm" className="text-muted-foreground">
          <MoreHorizontal className="size-4" />
          <span className="sr-only">Open member actions</span>
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-40">
        <DropdownMenuItem>
          <Eye className="size-4" />
          View
        </DropdownMenuItem>
        <DropdownMenuItem>
          <Pencil className="size-4" />
          Edit
        </DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive">
          <Trash2 className="size-4" />
          Delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

export default function OwnerMembers() {
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterValue>("all");

  const loadMembers = useCallback(async () => {
    setLoading(true);
    setLoadError(null);

    const { data, error } = await supabase
      .from("members")
      .select("id, full_name, phone, membership_plan, status, expiry_date")
      .order("full_name", { ascending: true });

    if (error) {
      setMembers([]);
      setLoadError(error.message);
      setLoading(false);
      return;
    }

    setMembers((data as MemberRow[]) ?? []);
    setLoading(false);
  }, []);

  useEffect(() => {
    void loadMembers();
  }, [loadMembers]);

  const filteredMembers = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();

    return members.filter((member) => {
      const matchesFilter = activeFilter === "all" || normalizeStatus(member.status) === activeFilter;
      const matchesSearch =
        query.length === 0 ||
        member.full_name.toLowerCase().includes(query) ||
        member.phone.includes(query) ||
        member.membership_plan.toLowerCase().includes(query);

      return matchesFilter && matchesSearch;
    });
  }, [activeFilter, members, searchQuery]);

  return (
    <div className="flex flex-1 flex-col gap-6">
      <PageHeader
        title="Members"
        description="Manage all gym members"
        action={
          <Button className="gap-2">
            <Plus className="size-4" />
            Add Member
          </Button>
        }
      />

      <Card>
        <CardContent className="flex flex-col gap-4 pt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="relative w-full sm:max-w-sm">
              <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                type="search"
                placeholder="Search by name, phone, or plan..."
                value={searchQuery}
                onChange={(event) => setSearchQuery(event.target.value)}
                className="pl-9"
              />
            </div>

            <div className="flex flex-wrap gap-2">
              {FILTERS.map((filter) => (
                <Button
                  key={filter.value}
                  variant={activeFilter === filter.value ? "default" : "outline"}
                  size="sm"
                  onClick={() => setActiveFilter(filter.value)}
                >
                  {filter.label}
                </Button>
              ))}
            </div>
          </div>

          <div className="rounded-lg border">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead className="w-[60px] pl-4">Photo</TableHead>
                  <TableHead>Name</TableHead>
                  <TableHead className="hidden md:table-cell">Phone</TableHead>
                  <TableHead className="hidden sm:table-cell">Membership Plan</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">Expiry Date</TableHead>
                  <TableHead className="w-[60px] pr-4 text-right">Actions</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {loading ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center">
                      <Spinner className="mx-auto size-5" />
                    </TableCell>
                  </TableRow>
                ) : loadError ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-sm text-destructive">
                      {loadError}
                    </TableCell>
                  </TableRow>
                ) : filteredMembers.length === 0 ? (
                  <TableRow>
                    <TableCell colSpan={7} className="h-32 text-center text-sm text-muted-foreground">
                      No members found.
                    </TableCell>
                  </TableRow>
                ) : (
                  filteredMembers.map((member) => (
                    <TableRow key={member.id}>
                      <TableCell className="pl-4">
                        <Avatar size="sm">
                          <AvatarFallback className="text-xs font-medium">{getInitials(member.full_name)}</AvatarFallback>
                        </Avatar>
                      </TableCell>
                      <TableCell>
                        <div className="min-w-0">
                          <p className="truncate font-medium text-foreground">{member.full_name}</p>
                          <p className="truncate text-xs text-muted-foreground sm:hidden">{member.membership_plan}</p>
                        </div>
                      </TableCell>
                      <TableCell className="hidden text-muted-foreground md:table-cell">{member.phone}</TableCell>
                      <TableCell className="hidden sm:table-cell">{member.membership_plan}</TableCell>
                      <TableCell><MemberStatusBadge status={member.status} /></TableCell>
                      <TableCell className="hidden text-muted-foreground lg:table-cell">{formatDisplayDate(member.expiry_date)}</TableCell>
                      <TableCell className="pr-4 text-right"><MemberActionsMenu /></TableCell>
                    </TableRow>
                  ))
                )}
              </TableBody>
            </Table>
          </div>

          {!loading && !loadError && (
            <p className="text-xs text-muted-foreground">Showing {filteredMembers.length} of {members.length} members</p>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
