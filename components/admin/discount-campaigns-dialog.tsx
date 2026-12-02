"use client";

// File: components/admin/discount-campaigns-dialog.tsx
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { Loader2, Plus, Trash2 } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

import { BRANDS, CATEGORIES } from "@/types/product";
import { cn } from "@/lib/utils";

type ScopeType = "all" | "brand" | "category" | "tag";

type Campaign = {
  id: number;
  name: string;
  percent: number;
  scope_type: ScopeType;
  scope_value: string | null;
  starts_at: string | null; // yyyy-mm-dd
  ends_at: string | null; // yyyy-mm-dd
  is_active: boolean;
};

type FormState = {
  name: string;
  percent: string;
  scopeType: ScopeType;
  scopeValue: string;
  startsAt: string;
  endsAt: string;
};

const TAG_OPTIONS = ["Best Seller", "New", "Bundle", "Eco"];

const EMPTY_FORM: FormState = {
  name: "",
  percent: "10",
  scopeType: "all",
  scopeValue: "",
  startsAt: "",
  endsAt: "",
};

const SCOPE_LABELS: Record<ScopeType, string> = {
  all: "All products",
  brand: "A brand",
  category: "A category",
  tag: "A tag",
};

function statusOf(c: Campaign): "Live" | "Scheduled" | "Ended" | "Off" {
  if (!c.is_active) return "Off";
  // yyyy-mm-dd in Philippine time, so it lines up with the Laravel server date.
  const today = new Date().toLocaleDateString("en-CA", {
    timeZone: "Asia/Manila",
  });
  if (c.starts_at && today < c.starts_at) return "Scheduled";
  if (c.ends_at && today > c.ends_at) return "Ended";
  return "Live";
}

function fmtDate(d: string) {
  return new Date(`${d}T00:00:00`).toLocaleDateString("en-PH", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function dateLabel(c: Campaign): string {
  if (!c.starts_at && !c.ends_at) return "Every day";
  if (c.starts_at && c.ends_at) {
    return c.starts_at === c.ends_at
      ? fmtDate(c.starts_at)
      : `${fmtDate(c.starts_at)} – ${fmtDate(c.ends_at)}`;
  }
  if (c.ends_at) return `Until ${fmtDate(c.ends_at)}`;
  return `From ${fmtDate(c.starts_at!)}`;
}

function scopeLabel(c: Campaign): string {
  if (c.scope_type === "all") return "All products";
  const kind = c.scope_type.charAt(0).toUpperCase() + c.scope_type.slice(1);
  return `${kind}: ${c.scope_value}`;
}

const STATUS_STYLES: Record<string, string> = {
  Live: "bg-green-100 text-green-700",
  Scheduled: "bg-yellow-100 text-yellow-800",
  Ended: "bg-moss-100 text-moss-500",
  Off: "bg-moss-100 text-moss-500",
};

export function DiscountCampaignsDialog({
  open,
  onOpenChange,
  onChanged,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** Called after any create / toggle / delete so the page can refresh its list. */
  onChanged?: () => void;
}) {
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [isLoading, setIsLoading] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [isSaving, setIsSaving] = useState(false);
  const [confirmId, setConfirmId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await fetch("/api/admin/discount-campaigns");
      if (!res.ok) throw new Error("Failed to load discounts");
      const json = await res.json();
      const list: Campaign[] = Array.isArray(json) ? json : (json?.data ?? []);
      setCampaigns(list);
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to load discounts",
      );
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) load();
    else setConfirmId(null);
  }, [open, load]);

  const scopeOptions =
    form.scopeType === "brand"
      ? [...BRANDS]
      : form.scopeType === "category"
        ? [...CATEGORIES]
        : form.scopeType === "tag"
          ? TAG_OPTIONS
          : [];

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();

    const percent = Number(form.percent);
    if (!form.name.trim()) return toast.error("Give the discount a name.");
    if (!Number.isInteger(percent) || percent < 1 || percent > 90) {
      return toast.error("Percent must be a whole number from 1 to 90.");
    }
    if (form.scopeType !== "all" && !form.scopeValue) {
      return toast.error(`Pick which ${form.scopeType} this applies to.`);
    }
    if (form.startsAt && form.endsAt && form.startsAt > form.endsAt) {
      return toast.error("Start date must be on or before the end date.");
    }

    setIsSaving(true);
    try {
      const res = await fetch("/api/admin/discount-campaigns", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name.trim(),
          percent,
          scope_type: form.scopeType,
          scope_value: form.scopeType === "all" ? null : form.scopeValue,
          starts_at: form.startsAt || null,
          ends_at: form.endsAt || null,
          is_active: true,
        }),
      });
      if (!res.ok) throw new Error("Failed to save discount");

      toast.success("Discount saved.");
      setForm(EMPTY_FORM);
      await load();
      onChanged?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to save discount",
      );
    } finally {
      setIsSaving(false);
    }
  }

  async function handleToggle(c: Campaign) {
    // Optimistic flip, rolled back by reload on failure.
    setCampaigns((prev) =>
      prev.map((x) => (x.id === c.id ? { ...x, is_active: !x.is_active } : x)),
    );
    try {
      const res = await fetch(`/api/admin/discount-campaigns/${c.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ is_active: !c.is_active }),
      });
      if (!res.ok) throw new Error("Failed to update discount");
      onChanged?.();
    } catch (err) {
      await load();
      toast.error(
        err instanceof Error ? err.message : "Failed to update discount",
      );
    }
  }

  async function handleDelete(id: number) {
    try {
      const res = await fetch(`/api/admin/discount-campaigns/${id}`, {
        method: "DELETE",
      });
      if (!res.ok) throw new Error("Failed to delete discount");
      setCampaigns((prev) => prev.filter((c) => c.id !== id));
      setConfirmId(null);
      toast.success("Discount deleted.");
      onChanged?.();
    } catch (err) {
      toast.error(
        err instanceof Error ? err.message : "Failed to delete discount",
      );
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="flex max-h-[88vh] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="border-b border-moss-100 px-6 py-4">
          <DialogTitle>Bulk Discounts</DialogTitle>
          <DialogDescription>
            Set a percentage off for many products at once, for specific dates.
            Product prices are never changed, the discount is applied
            automatically while it is live.
          </DialogDescription>
        </DialogHeader>

        <div className="grid gap-5 overflow-y-auto px-6 py-4">
          {/* Existing campaigns */}
          <section aria-label="Existing discounts" className="grid gap-2">
            {isLoading ? (
              <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
                <Loader2 className="h-4 w-4 animate-spin" />
                Loading discounts...
              </div>
            ) : campaigns.length === 0 ? (
              <p className="rounded-xl border border-dashed border-moss-200 py-6 text-center text-sm text-muted-foreground">
                No discounts yet. Add one below.
              </p>
            ) : (
              campaigns.map((c) => {
                const status = statusOf(c);
                return (
                  <div
                    key={c.id}
                    className="flex flex-wrap items-center gap-3 rounded-xl border border-moss-200 bg-white px-4 py-3"
                  >
                    <div className="flex h-10 w-12 shrink-0 items-center justify-center rounded-lg bg-yellow-300 text-sm font-bold text-moss-950">
                      {c.percent}%
                    </div>

                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-moss-900">
                        {c.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {scopeLabel(c)} &middot; {dateLabel(c)}
                      </p>
                    </div>

                    <Badge
                      className={cn(
                        "border-transparent",
                        STATUS_STYLES[status],
                      )}
                    >
                      {status}
                    </Badge>

                    <Switch
                      checked={c.is_active}
                      onCheckedChange={() => handleToggle(c)}
                      aria-label={`${c.is_active ? "Turn off" : "Turn on"} ${c.name}`}
                    />

                    {confirmId === c.id ? (
                      <div className="flex items-center gap-1">
                        <Button
                          size="sm"
                          variant="destructive"
                          className="h-8"
                          onClick={() => handleDelete(c.id)}
                        >
                          Delete
                        </Button>
                        <Button
                          size="sm"
                          variant="outline"
                          className="h-8"
                          onClick={() => setConfirmId(null)}
                        >
                          Keep
                        </Button>
                      </div>
                    ) : (
                      <Button
                        size="icon"
                        variant="ghost"
                        className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-600"
                        onClick={() => setConfirmId(c.id)}
                        aria-label={`Delete ${c.name}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    )}
                  </div>
                );
              })
            )}
          </section>

          {/* New campaign */}
          <form
            onSubmit={handleCreate}
            className="grid gap-3 rounded-xl border border-moss-200 bg-moss-50/60 p-4"
          >
            <p className="text-sm font-medium text-moss-900">Add a discount</p>

            <div className="grid grid-cols-[1fr_7rem] gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="dc-name">Name</Label>
                <Input
                  id="dc-name"
                  value={form.name}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, name: e.target.value }))
                  }
                  placeholder="e.g. Anniversary Sale"
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="dc-percent">Percent off</Label>
                <Input
                  id="dc-percent"
                  type="number"
                  min="1"
                  max="90"
                  step="1"
                  value={form.percent}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, percent: e.target.value }))
                  }
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="dc-scope">Applies to</Label>
                <Select
                  value={form.scopeType}
                  onValueChange={(v) =>
                    setForm((f) => ({
                      ...f,
                      scopeType: v as ScopeType,
                      scopeValue: "",
                    }))
                  }
                >
                  <SelectTrigger id="dc-scope">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {(Object.keys(SCOPE_LABELS) as ScopeType[]).map((s) => (
                      <SelectItem key={s} value={s}>
                        {SCOPE_LABELS[s]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>

              {form.scopeType !== "all" && (
                <div className="grid gap-1.5">
                  <Label htmlFor="dc-scope-value">
                    {form.scopeType.charAt(0).toUpperCase() +
                      form.scopeType.slice(1)}
                  </Label>
                  <Select
                    value={form.scopeValue}
                    onValueChange={(v) =>
                      setForm((f) => ({ ...f, scopeValue: v }))
                    }
                  >
                    <SelectTrigger id="dc-scope-value">
                      <SelectValue placeholder="Choose..." />
                    </SelectTrigger>
                    <SelectContent>
                      {scopeOptions.map((o) => (
                        <SelectItem key={o} value={o}>
                          {o}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </div>
              )}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="grid gap-1.5">
                <Label htmlFor="dc-start" className="text-xs">
                  Start date{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="dc-start"
                  type="date"
                  value={form.startsAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, startsAt: e.target.value }))
                  }
                />
              </div>
              <div className="grid gap-1.5">
                <Label htmlFor="dc-end" className="text-xs">
                  End date{" "}
                  <span className="text-muted-foreground">(optional)</span>
                </Label>
                <Input
                  id="dc-end"
                  type="date"
                  min={form.startsAt || undefined}
                  value={form.endsAt}
                  onChange={(e) =>
                    setForm((f) => ({ ...f, endsAt: e.target.value }))
                  }
                />
              </div>
            </div>
            <p className="text-[11px] text-muted-foreground">
              For a one-day sale, use the same date for both. Leave both empty
              for a discount that runs every day until you turn it off. If two
              discounts overlap on a product, the bigger percent wins.
            </p>

            <div className="flex justify-end">
              <Button type="submit" disabled={isSaving} className="gap-1.5">
                {isSaving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Plus className="h-4 w-4" />
                )}
                Save discount
              </Button>
            </div>
          </form>
        </div>

        <DialogFooter className="border-t border-moss-100 px-6 py-3">
          <Button variant="outline" onClick={() => onOpenChange(false)}>
            Close
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
