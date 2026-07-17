import { useState } from "react";
import {
  MoreHorizontal,
  Plus,
  Search,
  Eye,
  Pencil,
  Trash2,
} from "lucide-react";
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
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { cn } from "@/lib/utils";

type MemberStatus = "active" | "expired";
type FilterValue = "all" | MemberStatus;

interface Member {
  id: string;
  name: string;
  phone: string;
  plan: string;
  status: MemberStatus;
  expiryDate: string;
  initials: string;
}

const MEMBERS: Member[] = [
  {
    id: "1",
    name: "Emma Wilson",
    phone: "+1 (555) 234-8910",
    plan: "Premium",
    status: "active",
    expiryDate: "Aug 14, 2026",
    initials: "EW",
  },
  {
    id: "2",
    name: "James Carter",
    phone: "+1 (555) 876-4521",
    plan: "Standard",
    status: "active",
    expiryDate: "Sep 22, 2026",
    initials: "JC",
  },
  {
    id: "3",
    name: "Sofia Martinez",
    phone: "+1 (555) 412-7789",
    plan: "Basic",
    status: "expired",
    expiryDate: "Jun 15, 2026",
    initials: "SM",
  },
  {
    id: "4",
    name: "Noah Thompson",
    phone: "+1 (555) 903-1167",
    plan: "Premium",
    status: "active",
    expiryDate: "Dec 3, 2026",
    initials: "NT",
  },
  {
    id: "5",
    name: "Aisha Kumar",
    phone: "+1 (555) 667-3344",
    plan: "Standard",
    status: "expired",
    expiryDate: "May 28, 2026",
    initials: "AK",
  },
];

const FILTERS: { label: string; value: FilterValue }[] = [
  { label: "All", value: "all" },
  { label: "Active", value: "active" },
  { label: "Expired", value: "expired" },
];

function MemberStatusBadge({ status }: { status: MemberStatus }) {
  return (
    <Badge
      variant={status === "active" ? "default" : "secondary"}
      className={cn(
        status === "active" &&
          "border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400",
        status === "expired" &&
          "border-amber-200 bg-amber-50 text-amber-700 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-400"
      )}
    >
      {status === "active" ? "Active" : "Expired"}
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
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<FilterValue>("all");

  const filteredMembers = MEMBERS.filter((member) => {
    const matchesFilter =
      activeFilter === "all" || member.status === activeFilter;
    const query = searchQuery.trim().toLowerCase();
    const matchesSearch =
      query.length === 0 ||
      member.name.toLowerCase().includes(query) ||
      member.phone.includes(query) ||
      member.plan.toLowerCase().includes(query);

    return matchesFilter && matchesSearch;
  });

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
                  <TableHead className="hidden sm:table-cell">
                    Membership Plan
                  </TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead className="hidden lg:table-cell">
                    Expiry Date
                  </TableHead>
                  <TableHead className="w-[60px] pr-4 text-right">
                    Actions
                  </TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {filteredMembers.map((member) => (
                  <TableRow key={member.id}>
                    <TableCell className="pl-4">
                      <Avatar size="sm">
                        <AvatarFallback className="text-xs font-medium">
                          {member.initials}
                        </AvatarFallback>
                      </Avatar>
                    </TableCell>
                    <TableCell>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-foreground">
                          {member.name}
                        </p>
                        <p className="truncate text-xs text-muted-foreground sm:hidden">
                          {member.plan}
                        </p>
                      </div>
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground md:table-cell">
                      {member.phone}
                    </TableCell>
                    <TableCell className="hidden sm:table-cell">
                      {member.plan}
                    </TableCell>
                    <TableCell>
                      <MemberStatusBadge status={member.status} />
                    </TableCell>
                    <TableCell className="hidden text-muted-foreground lg:table-cell">
                      {member.expiryDate}
                    </TableCell>
                    <TableCell className="pr-4 text-right">
                      <MemberActionsMenu />
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </div>

          <p className="text-xs text-muted-foreground">
            Showing {filteredMembers.length} of {MEMBERS.length} members
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
