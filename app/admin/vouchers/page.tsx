"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Plus,
  Pencil,
  Trash2,
  Power,
  Search,
  ChevronLeft,
  ChevronRight,
  Loader2,
  RefreshCw,
} from "lucide-react";
import { toast } from "sonner";

import { AdminSidebar } from "@/components/AdminSidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { formatPHP } from "@/lib/utils";

type VoucherStatus =
  | "active"
  | "scheduled"
  | "expired"
  | "disabled"
  | "used_up";

type DiscountType = "percent" | "fixed";

type Voucher = {
  id: number;
  code: string;
  description: string | null;
  discount_type: DiscountType;
  discount_value: number | string;
  max_discount: number | string | null;
  min_spend: number | string;
  new_customers_only: boolean;
  usage_limit: number | null;
  // Plain "YYYY-MM-DD" strings (no timezone shifting).
  starts_on: string | null;
  expires_on: string | null;
  is_active: boolean;
  redemptions_count: number;
  total_discounted: number | string | null;
  status: VoucherStatus;
};

// Everything in the form is held as a string/boolean and converted to the
// API's types in buildPayload().
type FormState = {
  code: string;
  description: string;
  discount_type: DiscountType;
  discount_value: string;
  max_discount: string;
  min_spend: string;
  usage_limit: string;
  starts_on: string;
  expires_on: string;
  new_customers_only: boolean;
  is_active: boolean;
};

const EMPTY_FORM: FormState = {
  code: "",
  description: "",
  discount_type: "percent",
  discount_value: "",
  max_discount: "",
  min_spend: "",
  usage_limit: "",
  starts_on: "",
  expires_on: "",
  new_customers_only: false,
  is_active: true,
};

const STATUS_LABELS: Record<VoucherStatus, string> = {
  active: "Active",
  scheduled: "Scheduled",
  expired: "Expired",
  disabled: "Disabled",
  used_up: "Used up",
};

const STATUS_STYLES: Record<VoucherStatus, string> = {
  active: "bg-green-50 text-green-700 border-green-200",
  scheduled: "bg-sky-50 text-sky-700 border-sky-200",
  expired: "bg-red-50 text-red-600 border-red-200",
  disabled: "bg-moss-50 text-moss-600 border-moss-200",
  used_up: "bg-amber-50 text-amber-700 border-amber-200",
};

const FILTER_OPTIONS = [
  { value: "all", label: "All statuses" },
  ...(Object.keys(STATUS_LABELS) as VoucherStatus[]).map((value) => ({
    value,
    label: STATUS_LABELS[value],
  })),
];

function StatusBadge({ status }: { status: VoucherStatus }) {
  return (
    <span
      className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${STATUS_STYLES[status]}`}
    >
      {STATUS_LABELS[status]}
    </span>
  );
}

// "2026-12-31" -> "Dec 31, 2026" without going through UTC (avoids the
// off-by-one-day shift you get from new Date("2026-12-31")).
function formatDay(d: string) {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y, m - 1, day).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function discountLabel(v: Voucher) {
  const value = Number(v.discount_value);
  if (v.discount_type === "percent") {
    const base = `${value}% off`;
    return v.max_discount != null
      ? `${base}, up to ${formatPHP(Number(v.max_discount))}`
      : base;
  }
  return `${formatPHP(value)} off`;
}

function validityLabel(v: Voucher) {
  if (v.starts_on && v.expires_on) {
    return `${formatDay(v.starts_on)} – ${formatDay(v.expires_on)}`;
  }
  if (v.starts_on) return `From ${formatDay(v.starts_on)}`;
  if (v.expires_on) return `Until ${formatDay(v.expires_on)}`;
  return "No expiry";
}

function usageLabel(v: Voucher) {
  return v.usage_limit != null
    ? `${v.redemptions_count} / ${v.usage_limit} used`
    : `${v.redemptions_count} used`;
}

function toForm(v: Voucher): FormState {
  return {
    code: v.code,
    description: v.description ?? "",
    discount_type: v.discount_type,
    discount_value: String(Number(v.discount_value)),
    max_discount: v.max_discount != null ? String(Number(v.max_discount)) : "",
    min_spend: Number(v.min_spend) > 0 ? String(Number(v.min_spend)) : "",
    usage_limit: v.usage_limit != null ? String(v.usage_limit) : "",
    starts_on: v.starts_on ?? "",
    expires_on: v.expires_on ?? "",
    new_customers_only: v.new_customers_only,
    is_active: v.is_active,
  };
}

function numOrNull(value: string): number | null {
  const trimmed = value.trim();
  if (trimmed === "") return null;
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null;
}

function buildPayload(f: FormState) {
  return {
    code: f.code.trim().toUpperCase(),
    description: f.description.trim() || null,
    discount_type: f.discount_type,
    discount_value: numOrNull(f.discount_value),
    // A max discount only makes sense for percentage vouchers.
    max_discount:
      f.discount_type === "percent" ? numOrNull(f.max_discount) : null,
    min_spend: numOrNull(f.min_spend) ?? 0,
    usage_limit: numOrNull(f.usage_limit),
    starts_on: f.starts_on || null,
    expires_on: f.expires_on || null,
    new_customers_only: f.new_customers_only,
    is_active: f.is_active,
  };
}

function FieldError({ message }: { message?: string }) {
  if (!message) return null;
  return <p className="text-[11px] text-red-600">{message}</p>;
}

export default function AdminVouchersPage() {
  const [vouchers, setVouchers] = useState<Voucher[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");

  // create / edit dialog
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Voucher | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [isSaving, setIsSaving] = useState(false);

  // delete confirmation
  const [deleteTarget, setDeleteTarget] = useState<Voucher | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  // row-level quick enable/disable
  const [togglingId, setTogglingId] = useState<number | null>(null);

  async function fetchVouchers() {
    setIsLoading(true);
    setLoadError(null);
    try {
      const res = await fetch("/api/admin/vouchers", { cache: "no-store" });
      if (!res.ok) throw new Error("Failed to load vouchers");
      const data = await res.json();
      const list: Voucher[] = Array.isArray(data)
        ? data
        : Array.isArray(data?.vouchers)
          ? data.vouchers
          : [];
      setVouchers(list);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Failed to load vouchers";
      setLoadError(message);
      toast.error(message);
    } finally {
      setIsLoading(false);
    }
  }

  useEffect(() => {
    fetchVouchers();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return vouchers.filter((v) => {
      if (statusFilter !== "all" && v.status !== statusFilter) return false;
      if (!q) return true;
      return (
        v.code.toLowerCase().includes(q) ||
        (v.description ?? "").toLowerCase().includes(q)
      );
    });
  }, [vouchers, search, statusFilter]);

  // Pagination — 10 rows per page
  const PAGE_SIZE = 10;
  const [page, setPage] = useState(1);
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));

  useEffect(() => {
    setPage(1);
  }, [search, statusFilter]);

  useEffect(() => {
    if (page > totalPages) setPage(totalPages);
  }, [page, totalPages]);

  const paginated = useMemo(() => {
    const start = (page - 1) * PAGE_SIZE;
    return filtered.slice(start, start + PAGE_SIZE);
  }, [filtered, page]);

  const rangeStart = filtered.length === 0 ? 0 : (page - 1) * PAGE_SIZE + 1;
  const rangeEnd = Math.min(page * PAGE_SIZE, filtered.length);

  // ---- form helpers ----

  function setField<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((prev) => ({ ...prev, [key]: value }));
    setFieldErrors((prev) => {
      if (!prev[key]) return prev;
      const next = { ...prev };
      delete next[key];
      return next;
    });
  }

  function openCreate() {
    setEditing(null);
    setForm(EMPTY_FORM);
    setFieldErrors({});
    setFormOpen(true);
  }

  function openEdit(voucher: Voucher) {
    setEditing(voucher);
    setForm(toForm(voucher));
    setFieldErrors({});
    setFormOpen(true);
  }

  async function handleSave() {
    const errs: Record<string, string> = {};
    if (!form.code.trim()) errs.code = "Code is required.";
    if (numOrNull(form.discount_value) === null) {
      errs.discount_value = "Enter the discount amount.";
    }
    if (Object.keys(errs).length > 0) {
      setFieldErrors(errs);
      return;
    }

    setIsSaving(true);
    try {
      const res = await fetch(
        editing ? `/api/admin/vouchers/${editing.id}` : "/api/admin/vouchers",
        {
          method: editing ? "PUT" : "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(buildPayload(form)),
        },
      );
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (res.status === 422 && data?.errors) {
          const mapped: Record<string, string> = {};
          for (const [key, messages] of Object.entries(
            data.errors as Record<string, string[]>,
          )) {
            mapped[key] = messages[0];
          }
          setFieldErrors(mapped);
          toast.error("Please fix the highlighted fields");
        } else {
          toast.error(data?.message ?? "Failed to save voucher");
        }
        return;
      }

      const saved: Voucher = data.voucher;
      setVouchers((prev) =>
        editing
          ? prev.map((v) => (v.id === saved.id ? saved : v))
          : [saved, ...prev],
      );
      toast.success(
        editing
          ? `Voucher ${saved.code} updated`
          : `Voucher ${saved.code} created`,
      );
      setFormOpen(false);
    } catch {
      toast.error("Could not reach the server. Please try again.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggleActive(voucher: Voucher) {
    setTogglingId(voucher.id);
    try {
      const res = await fetch(`/api/admin/vouchers/${voucher.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !voucher.is_active }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message ?? "Failed to update voucher");

      const saved: Voucher = data.voucher;
      setVouchers((prev) => prev.map((v) => (v.id === saved.id ? saved : v)));
      toast.success(
        saved.is_active
          ? `Voucher ${saved.code} enabled`
          : `Voucher ${saved.code} disabled`,
      );
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to update voucher",
      );
    } finally {
      setTogglingId(null);
    }
  }

  async function handleDelete() {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      const res = await fetch(`/api/admin/vouchers/${deleteTarget.id}`, {
        method: "DELETE",
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(data?.message ?? "Failed to delete voucher");

      setVouchers((prev) => prev.filter((v) => v.id !== deleteTarget.id));
      toast.success(`Voucher ${deleteTarget.code} deleted`);
      setDeleteTarget(null);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete voucher",
      );
    } finally {
      setIsDeleting(false);
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-moss-50/40 md:flex-row">
      <AdminSidebar />

      <main className="flex-1 px-6 py-6 md:px-8 md:py-8">
        <div className="mb-6 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h1 className="font-display text-2xl font-semibold text-moss-900">
              Vouchers
            </h1>
            <p className="text-sm text-muted-foreground">
              {vouchers.length} vouchers total.
            </p>
          </div>
          <div className="flex gap-2">
            <Button
              variant="outline"
              onClick={fetchVouchers}
              className="gap-1.5"
              disabled={isLoading}
            >
              <RefreshCw
                className={`h-4 w-4 ${isLoading ? "animate-spin" : ""}`}
              />
              Refresh
            </Button>
            <Button onClick={openCreate} className="gap-1.5">
              <Plus className="h-4 w-4" />
              New voucher
            </Button>
          </div>
        </div>

        {/* Filters */}
        <div className="mb-4 flex flex-col gap-3 sm:flex-row sm:items-center">
          <div className="relative flex-1 sm:max-w-xs">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              placeholder="Search by code or description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-9"
            />
          </div>
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="sm:w-48">
              <SelectValue placeholder="Filter by status" />
            </SelectTrigger>
            <SelectContent>
              {FILTER_OPTIONS.map((opt) => (
                <SelectItem key={opt.value} value={opt.value}>
                  {opt.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        {isLoading && (
          <div className="flex items-center justify-center gap-2 rounded-2xl border border-moss-200 bg-white py-10 text-sm text-muted-foreground shadow-sm">
            <Loader2 className="h-4 w-4 animate-spin" />
            Loading vouchers...
          </div>
        )}

        {!isLoading && loadError && (
          <div className="rounded-2xl border border-moss-200 bg-white py-10 text-center text-sm text-red-600 shadow-sm">
            {loadError}
          </div>
        )}

        {!isLoading && !loadError && filtered.length === 0 && (
          <div className="rounded-2xl border border-moss-200 bg-white py-10 text-center text-sm text-muted-foreground shadow-sm">
            {vouchers.length === 0
              ? "No vouchers yet. Create your first one."
              : "No vouchers match your search."}
          </div>
        )}

        {!isLoading && !loadError && filtered.length > 0 && (
          <div className="overflow-hidden rounded-2xl border border-moss-200 bg-white shadow-sm">
            {/* Table — md and up */}
            <div className="hidden overflow-x-auto md:block">
              <Table>
                <TableHeader>
                  <TableRow className="border-b border-moss-200 bg-moss-50 hover:bg-moss-50">
                    <TableHead>Code</TableHead>
                    <TableHead>Discount</TableHead>
                    <TableHead>Min. spend</TableHead>
                    <TableHead>Who can use it</TableHead>
                    <TableHead>Usage</TableHead>
                    <TableHead>Validity</TableHead>
                    <TableHead>Status</TableHead>
                    <TableHead className="text-right">Actions</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {paginated.map((v) => (
                    <TableRow
                      key={v.id}
                      className="border-b border-moss-100 last:border-0 hover:bg-moss-50/70"
                    >
                      <TableCell className="max-w-[200px]">
                        <p className="font-mono text-sm font-semibold text-moss-900">
                          {v.code}
                        </p>
                        {v.description && (
                          <p className="truncate text-[11px] text-muted-foreground">
                            {v.description}
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-moss-900">
                          {discountLabel(v)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">
                          {Number(v.min_spend) > 0
                            ? formatPHP(Number(v.min_spend))
                            : "None"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">
                          {v.new_customers_only
                            ? "New customers only"
                            : "Everyone"}
                        </span>
                      </TableCell>
                      <TableCell>
                        <p className="text-xs text-moss-900">{usageLabel(v)}</p>
                        {Number(v.total_discounted ?? 0) > 0 && (
                          <p className="text-[11px] text-muted-foreground">
                            {formatPHP(Number(v.total_discounted))} given
                          </p>
                        )}
                      </TableCell>
                      <TableCell>
                        <span className="text-xs text-muted-foreground">
                          {validityLabel(v)}
                        </span>
                      </TableCell>
                      <TableCell>
                        <StatusBadge status={v.status} />
                      </TableCell>
                      <TableCell>
                        <div className="flex items-center justify-end gap-1">
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-moss-600 hover:text-moss-900"
                            onClick={() => handleToggleActive(v)}
                            disabled={togglingId === v.id}
                            aria-label={
                              v.is_active
                                ? `Disable ${v.code}`
                                : `Enable ${v.code}`
                            }
                            title={v.is_active ? "Disable" : "Enable"}
                          >
                            {togglingId === v.id ? (
                              <Loader2 className="h-4 w-4 animate-spin" />
                            ) : (
                              <Power
                                className={`h-4 w-4 ${
                                  v.is_active ? "text-green-600" : ""
                                }`}
                              />
                            )}
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-moss-600 hover:text-moss-900"
                            onClick={() => openEdit(v)}
                            aria-label={`Edit ${v.code}`}
                            title="Edit"
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            size="icon"
                            variant="ghost"
                            className="h-8 w-8 text-moss-600 hover:text-red-600"
                            onClick={() => setDeleteTarget(v)}
                            aria-label={`Delete ${v.code}`}
                            title="Delete"
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>

            {/* Card list — below md */}
            <div className="divide-y divide-moss-100 md:hidden">
              {paginated.map((v) => (
                <div key={v.id} className="flex flex-col gap-2 px-4 py-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="font-mono text-sm font-semibold text-moss-900">
                        {v.code}
                      </p>
                      <p className="text-xs text-moss-700">
                        {discountLabel(v)}
                      </p>
                    </div>
                    <StatusBadge status={v.status} />
                  </div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                    <span>
                      Min.{" "}
                      {Number(v.min_spend) > 0
                        ? formatPHP(Number(v.min_spend))
                        : "none"}
                    </span>
                    <span>
                      {v.new_customers_only ? "New customers" : "Everyone"}
                    </span>
                    <span>{usageLabel(v)}</span>
                    <span>{validityLabel(v)}</span>
                  </div>
                  <div className="flex gap-2 pt-1">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5"
                      onClick={() => handleToggleActive(v)}
                      disabled={togglingId === v.id}
                    >
                      <Power className="h-3.5 w-3.5" />
                      {v.is_active ? "Disable" : "Enable"}
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5"
                      onClick={() => openEdit(v)}
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      Edit
                    </Button>
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 gap-1.5 text-red-600 hover:text-red-700"
                      onClick={() => setDeleteTarget(v)}
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Delete
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            {/* Pagination */}
            <div className="flex flex-col items-center justify-between gap-3 border-t border-moss-100 px-4 py-3 sm:flex-row">
              <p className="text-xs text-muted-foreground">
                Showing{" "}
                <span className="font-medium text-moss-800">
                  {rangeStart}–{rangeEnd}
                </span>{" "}
                of{" "}
                <span className="font-medium text-moss-800">
                  {filtered.length}
                </span>{" "}
                vouchers
              </p>

              <div className="flex flex-wrap items-center justify-center gap-1.5">
                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  disabled={page === 1}
                  aria-label="Previous page"
                >
                  <ChevronLeft className="h-4 w-4" />
                </Button>

                {Array.from({ length: totalPages }, (_, i) => i + 1).map(
                  (pageNum) => (
                    <Button
                      key={pageNum}
                      size="icon"
                      variant={pageNum === page ? "default" : "outline"}
                      className="h-8 w-8 text-xs"
                      onClick={() => setPage(pageNum)}
                    >
                      {pageNum}
                    </Button>
                  ),
                )}

                <Button
                  variant="outline"
                  size="icon"
                  className="h-8 w-8"
                  onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  disabled={page === totalPages}
                  aria-label="Next page"
                >
                  <ChevronRight className="h-4 w-4" />
                </Button>
              </div>
            </div>
          </div>
        )}
      </main>

      {/* Create / Edit dialog */}
      <Dialog
        open={formOpen}
        onOpenChange={(open) => !open && !isSaving && setFormOpen(false)}
      >
        <DialogContent className="flex max-h-[88vh] max-w-lg flex-col gap-0 overflow-hidden p-0">
          <DialogHeader className="border-b border-moss-100 px-6 py-4">
            <DialogTitle>
              {editing ? `Edit ${editing.code}` : "New voucher"}
            </DialogTitle>
            <DialogDescription>
              {editing
                ? "Changes apply to future orders only."
                : "Customers enter this code at checkout."}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 overflow-y-auto px-6 py-4">
            <div className="grid gap-1.5">
              <Label htmlFor="v-code">Code</Label>
              <Input
                id="v-code"
                value={form.code}
                onChange={(e) => setField("code", e.target.value.toUpperCase())}
                placeholder="e.g. WC2QSTORE"
                className="font-mono uppercase"
                maxLength={50}
              />
              <FieldError message={fieldErrors.code} />
            </div>

            <div className="grid gap-1.5">
              <Label htmlFor="v-desc">
                Description{" "}
                <span className="text-muted-foreground">(optional)</span>
              </Label>
              <Input
                id="v-desc"
                value={form.description}
                onChange={(e) => setField("description", e.target.value)}
                placeholder="Internal note, e.g. Sign-up promo"
                maxLength={255}
              />
              <FieldError message={fieldErrors.description} />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="v-type">Discount type</Label>
                <Select
                  value={form.discount_type}
                  onValueChange={(v) =>
                    setField("discount_type", v as DiscountType)
                  }
                >
                  <SelectTrigger id="v-type">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="percent">Percentage (%)</SelectItem>
                    <SelectItem value="fixed">Fixed amount (₱)</SelectItem>
                  </SelectContent>
                </Select>
                <FieldError message={fieldErrors.discount_type} />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="v-value">
                  {form.discount_type === "percent"
                    ? "Percent off"
                    : "Peso off"}
                </Label>
                <Input
                  id="v-value"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={form.discount_value}
                  onChange={(e) => setField("discount_value", e.target.value)}
                  placeholder={form.discount_type === "percent" ? "20" : "200"}
                />
                <FieldError message={fieldErrors.discount_value} />
              </div>
            </div>

            {form.discount_type === "percent" && (
              <div className="grid gap-1.5">
                <Label htmlFor="v-max">
                  Maximum discount (₱){" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="v-max"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={form.max_discount}
                  onChange={(e) => setField("max_discount", e.target.value)}
                  placeholder="e.g. 200 (the cap)"
                />
                <FieldError message={fieldErrors.max_discount} />
              </div>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="v-min">
                  Minimum spend (₱){" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="v-min"
                  type="number"
                  inputMode="decimal"
                  min={0}
                  step="any"
                  value={form.min_spend}
                  onChange={(e) => setField("min_spend", e.target.value)}
                  placeholder="e.g. 1000"
                />
                <FieldError message={fieldErrors.min_spend} />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="v-limit">
                  Total uses{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="v-limit"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  step={1}
                  value={form.usage_limit}
                  onChange={(e) => setField("usage_limit", e.target.value)}
                  placeholder="Unlimited"
                />
                <FieldError message={fieldErrors.usage_limit} />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="v-start">
                  Starts on{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="v-start"
                  type="date"
                  value={form.starts_on}
                  onChange={(e) => setField("starts_on", e.target.value)}
                />
                <FieldError message={fieldErrors.starts_on} />
              </div>

              <div className="grid gap-1.5">
                <Label htmlFor="v-end">
                  Expires on{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="v-end"
                  type="date"
                  value={form.expires_on}
                  min={form.starts_on || undefined}
                  onChange={(e) => setField("expires_on", e.target.value)}
                />
                <FieldError message={fieldErrors.expires_on} />
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-moss-100 bg-moss-50/60 p-3">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-green-600"
                checked={form.new_customers_only}
                onChange={(e) =>
                  setField("new_customers_only", e.target.checked)
                }
              />
              <span className="text-sm">
                <span className="font-medium text-moss-900">
                  New customers only
                </span>
                <span className="block text-xs text-muted-foreground">
                  Only customers with no previous orders can use this code.
                </span>
              </span>
            </label>

            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-moss-100 bg-moss-50/60 p-3">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 accent-green-600"
                checked={form.is_active}
                onChange={(e) => setField("is_active", e.target.checked)}
              />
              <span className="text-sm">
                <span className="font-medium text-moss-900">Active</span>
                <span className="block text-xs text-muted-foreground">
                  Turn off to stop accepting this code without deleting it.
                </span>
              </span>
            </label>
          </div>

          <DialogFooter className="border-t border-moss-100 px-6 py-4">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFormOpen(false)}
              disabled={isSaving}
            >
              Cancel
            </Button>
            <Button onClick={handleSave} disabled={isSaving}>
              {isSaving && <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />}
              {editing ? "Save changes" : "Create voucher"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog
        open={!!deleteTarget}
        onOpenChange={(open) => !open && !isDeleting && setDeleteTarget(null)}
      >
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Delete voucher?</DialogTitle>
            <DialogDescription>
              {deleteTarget && (
                <>
                  <span className="font-mono font-semibold">
                    {deleteTarget.code}
                  </span>{" "}
                  will be removed permanently. If customers have already used
                  it, disable it instead.
                </>
              )}
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              onClick={() => setDeleteTarget(null)}
              disabled={isDeleting}
            >
              Cancel
            </Button>
            <Button
              type="button"
              variant="destructive"
              onClick={handleDelete}
              disabled={isDeleting}
            >
              {isDeleting && (
                <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
              )}
              Delete
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
