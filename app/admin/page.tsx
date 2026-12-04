"use client";

import { useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import {
  Package,
  PackageX,
  Tags,
  Star,
  ArrowUpRight,
  Wallet,
  Receipt,
  TrendingUp,
  Download,
  FileSpreadsheet,
  FileText,
  ChevronDown,
} from "lucide-react";
import {
  LineChart,
  Line,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from "recharts";
import { AdminSidebar } from "@/components/AdminSidebar";
import { Badge } from "@/components/ui/badge";
import { CATEGORIES, type Product } from "@/types/product";
import { formatPHP } from "@/lib/utils";

const IMAGE_URL = process.env.NEXT_PUBLIC_IMAGE_URL ?? "";

const PIE_COLORS = [
  "#16a34a", // green-600
  "#84cc16", // lime-500
  "#f59e0b", // amber-500
  "#0ea5e9", // sky-500
  "#a855f7", // purple-500
  "#ef4444", // red-500
];

type RevenuePoint = {
  date: string;
  revenue: number;
  orders: number;
};

type BestSeller = {
  product_id: number;
  name: string;
  qty_sold: number;
  revenue: number;
};

type CategorySales = {
  category: string;
  revenue: number;
};

type Stats = {
  total_sales: number;
  total_orders: number;
  avg_order_value: number;
  revenue_series: RevenuePoint[];
  best_sellers: BestSeller[];
  sales_by_category: CategorySales[];
};

function formatShortDate(dateStr: string) {
  const d = new Date(dateStr);
  return d.toLocaleDateString("en-PH", { month: "short", day: "numeric" });
}

/* ------------------------------------------------------------------ */
/* Export (Excel / PDF)                                                */
/* ------------------------------------------------------------------ */

const EXPORT_SECTIONS = [
  { key: "summary", label: "Summary" },
  { key: "revenue", label: "Daily revenue & orders" },
  { key: "bestSellers", label: "Best sellers" },
  { key: "categorySales", label: "Sales by category" },
  { key: "catalog", label: "Products by category" },
  { key: "outOfStock", label: "Out-of-stock products" },
] as const;

type SectionKey = (typeof EXPORT_SECTIONS)[number]["key"];
type ExportFormat = "xlsx" | "pdf";
type ExportCell = string | number;

type ExportTable = {
  key: SectionKey;
  sheet: string; // Excel sheet name (max 31 chars)
  title: string; // PDF heading
  head: string[];
  rows: ExportCell[][];
  moneyCols: number[]; // columns holding PHP amounts (formatted in the PDF)
};

// jsPDF's built-in fonts have no peso sign, so exports use "PHP".
const php = (n: number) =>
  `PHP ${n.toLocaleString("en-PH", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

async function exportExcel(tables: ExportTable[]) {
  const XLSX = await import("xlsx");
  const wb = XLSX.utils.book_new();

  for (const t of tables) {
    const aoa: ExportCell[][] = [t.head, ...t.rows];
    const ws = XLSX.utils.aoa_to_sheet(aoa);
    ws["!cols"] = t.head.map((h, i) => ({
      wch: Math.min(
        42,
        Math.max(h.length, ...t.rows.map((r) => String(r[i] ?? "").length)) + 2,
      ),
    }));
    XLSX.utils.book_append_sheet(wb, ws, t.sheet.slice(0, 31));
  }

  XLSX.writeFile(wb, `analytics-${todayStamp()}.xlsx`);
}

async function exportPdf(tables: ExportTable[]) {
  const [{ jsPDF }, autoTableModule] = await Promise.all([
    import("jspdf"),
    import("jspdf-autotable"),
  ]);
  const autoTable = autoTableModule.default;

  const doc = new jsPDF({ unit: "pt", format: "a4" });
  const margin = 40;
  const pageW = doc.internal.pageSize.getWidth();
  const pageH = doc.internal.pageSize.getHeight();

  doc.setFont("helvetica", "bold");
  doc.setFontSize(18);
  doc.setTextColor(20, 83, 45);
  doc.text("Analytics Report", margin, 56);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(10);
  doc.setTextColor(100);
  doc.text(
    `Last 30 days  |  Generated ${new Date().toLocaleDateString("en-PH", {
      year: "numeric",
      month: "long",
      day: "numeric",
    })}`,
    margin,
    74,
  );

  let y = 98;

  for (const t of tables) {
    // Start a new page if the heading + a few rows would not fit.
    if (y > pageH - 120) {
      doc.addPage();
      y = 56;
    }

    doc.setFont("helvetica", "bold");
    doc.setFontSize(12);
    doc.setTextColor(20, 83, 45);
    doc.text(t.title, margin, y);
    y += 8;

    if (t.rows.length === 0) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(10);
      doc.setTextColor(120);
      doc.text("No data.", margin, y + 14);
      y += 40;
      continue;
    }

    const columnStyles: Record<number, { halign: "left" | "right" }> = {};
    t.head.forEach((_, i) => {
      if (t.moneyCols.includes(i) || typeof t.rows[0][i] === "number") {
        columnStyles[i] = { halign: "right" };
      }
    });

    autoTable(doc, {
      startY: y,
      margin: { left: margin, right: margin },
      // Cell-level styles have the highest precedence in autoTable, so set
      // alignment per cell (head and body) to keep them in the same column edge.
      head: [
        t.head.map((h, i) => ({
          content: h,
          styles: {
            halign: (columnStyles[i]?.halign ?? "left") as "left" | "right",
          },
        })),
      ],
      body: t.rows.map((r) =>
        r.map((v, i) => ({
          content:
            t.moneyCols.includes(i) && typeof v === "number"
              ? php(v)
              : String(v),
          styles: {
            halign: (columnStyles[i]?.halign ?? "left") as "left" | "right",
          },
        })),
      ),
      styles: { fontSize: 9, cellPadding: 5 },
      headStyles: { fillColor: [22, 163, 74], textColor: 255 },
      alternateRowStyles: { fillColor: [244, 248, 242] },
      columnStyles,
    });

    y =
      (doc as unknown as { lastAutoTable: { finalY: number } }).lastAutoTable
        .finalY + 28;
  }

  // Page numbers
  const pages = doc.getNumberOfPages();
  for (let i = 1; i <= pages; i++) {
    doc.setPage(i);
    doc.setFont("helvetica", "normal");
    doc.setFontSize(8);
    doc.setTextColor(140);
    doc.text(`Page ${i} of ${pages}`, pageW - margin, pageH - 24, {
      align: "right",
    });
  }

  doc.save(`analytics-${todayStamp()}.pdf`);
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export default function AdminDashboardPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [stats, setStats] = useState<Stats | null>(null);
  const [status, setStatus] = useState<"loading" | "ready" | "error">(
    "loading",
  );

  // Export menu state
  const [menuOpen, setMenuOpen] = useState(false);
  const [format, setFormat] = useState<ExportFormat>("xlsx");
  const [selected, setSelected] = useState<SectionKey[]>(
    EXPORT_SECTIONS.map((s) => s.key),
  );
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState("");
  const exportRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let cancelled = false;

    async function fetchData() {
      try {
        const [productsRes, statsRes] = await Promise.all([
          fetch("/api/products", { cache: "no-store" }),
          fetch("/api/admin/stats?days=30", { cache: "no-store" }),
        ]);

        const productsData = await productsRes.json();
        const statsData = await statsRes.json();

        if (!cancelled) {
          setProducts(
            Array.isArray(productsData.products) ? productsData.products : [],
          );
          setStats(statsRes.ok ? statsData : null);
          setStatus("ready");
        }
      } catch {
        if (!cancelled) setStatus("error");
      }
    }

    fetchData();
    return () => {
      cancelled = true;
    };
  }, []);

  // Close the export menu on outside click or Escape
  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setMenuOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  const totalProducts = products.length;
  const outOfStock = products.filter((p) => !p.inStock || p.stock <= 0).length;
  const inStock = totalProducts - outOfStock;
  const avgRating =
    totalProducts > 0
      ? products.reduce((sum, p) => sum + p.rating, 0) / totalProducts
      : 0;

  const categoryCounts = CATEGORIES.map((cat) => ({
    category: cat,
    count: products.filter((p) => p.category === cat).length,
  }));

  const lowStockOrOut = products
    .filter((p) => !p.inStock || p.stock <= 0)
    .slice(0, 5);

  const revenueSeries = (stats?.revenue_series ?? []).map((point) => ({
    ...point,
    label: formatShortDate(point.date),
  }));

  const bestSellers = stats?.best_sellers ?? [];
  const salesByCategory = stats?.sales_by_category ?? [];

  const salesStats = [
    {
      label: "Total Sales",
      value: stats ? formatPHP(stats.total_sales) : "—",
      icon: Wallet,
      accent: "bg-green-600",
    },
    {
      label: "Paid Orders",
      value: stats ? stats.total_orders : "—",
      icon: Receipt,
      accent: "bg-emerald-500",
    },
    {
      label: "Avg. Order Value",
      value: stats ? formatPHP(stats.avg_order_value) : "—",
      icon: TrendingUp,
      accent: "bg-lime-500",
    },
  ];

  const catalogStats = [
    {
      label: "Total Products",
      value: totalProducts,
      icon: Package,
      accent: "bg-sky-600",
    },
    {
      label: "In Stock",
      value: inStock,
      icon: Tags,
      accent: "bg-teal-500",
    },
    {
      label: "Out of Stock",
      value: outOfStock,
      icon: PackageX,
      accent: "bg-red-500",
    },
    {
      label: "Avg. Rating",
      value: totalProducts > 0 ? avgRating.toFixed(1) : "—",
      icon: Star,
      accent: "bg-amber-400",
    },
  ];

  /* ---------------- export helpers ---------------- */

  function buildTables(): ExportTable[] {
    return [
      {
        key: "summary",
        sheet: "Summary",
        title: "Summary",
        head: ["Metric", "Value"],
        moneyCols: [],
        rows: [
          ["Period", "Last 30 days"],
          ["Total sales", stats ? php(stats.total_sales) : "—"],
          ["Paid orders", stats ? stats.total_orders : "—"],
          ["Average order value", stats ? php(stats.avg_order_value) : "—"],
          ["Total products", totalProducts],
          ["In stock", inStock],
          ["Out of stock", outOfStock],
          [
            "Average rating",
            totalProducts > 0 ? Number(avgRating.toFixed(1)) : "—",
          ],
        ],
      },
      {
        key: "revenue",
        sheet: "Daily Revenue",
        title: "Daily revenue & orders",
        head: ["Date", "Revenue (PHP)", "Orders"],
        moneyCols: [1],
        rows: (stats?.revenue_series ?? []).map((p) => [
          p.date,
          p.revenue,
          p.orders,
        ]),
      },
      {
        key: "bestSellers",
        sheet: "Best Sellers",
        title: "Best sellers",
        head: ["Product", "Units sold", "Revenue (PHP)"],
        moneyCols: [2],
        rows: (stats?.best_sellers ?? []).map((b) => [
          b.name,
          b.qty_sold,
          b.revenue,
        ]),
      },
      {
        key: "categorySales",
        sheet: "Sales by Category",
        title: "Sales by category",
        head: ["Category", "Revenue (PHP)"],
        moneyCols: [1],
        rows: (stats?.sales_by_category ?? []).map((c) => [
          c.category,
          c.revenue,
        ]),
      },
      {
        key: "catalog",
        sheet: "Products by Category",
        title: "Products by category",
        head: ["Category", "Items", "Share (%)"],
        moneyCols: [],
        rows: categoryCounts.map(({ category, count }) => [
          category,
          count,
          totalProducts > 0 ? Math.round((count / totalProducts) * 100) : 0,
        ]),
      },
      {
        key: "outOfStock",
        sheet: "Out of Stock",
        title: "Out-of-stock products",
        head: ["Product", "Brand", "Category", "Price (PHP)", "Stock"],
        moneyCols: [3],
        rows: products
          .filter((p) => !p.inStock || p.stock <= 0)
          .map((p) => [p.name, p.brand, p.category, p.price, p.stock]),
      },
    ];
  }

  function toggleSection(key: SectionKey) {
    setSelected((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key],
    );
  }

  const allSelected = selected.length === EXPORT_SECTIONS.length;

  async function handleExport() {
    // Keep the original section order regardless of click order
    const tables = buildTables().filter((t) => selected.includes(t.key));
    if (tables.length === 0) return;

    setExporting(true);
    setExportError("");
    try {
      if (format === "xlsx") await exportExcel(tables);
      else await exportPdf(tables);
      setMenuOpen(false);
    } catch {
      setExportError("Couldn’t create the file. Please try again.");
    } finally {
      setExporting(false);
    }
  }

  /* ---------------- render ---------------- */

  if (status === "loading") {
    return (
      <div className="flex min-h-screen flex-col bg-moss-50/40 md:flex-row">
        <AdminSidebar />
        <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-8">
          <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
            {Array.from({ length: 4 }).map((_, i) => (
              <div
                key={i}
                className="h-24 animate-pulse rounded-2xl bg-moss-100 sm:h-28"
              />
            ))}
          </div>
        </main>
      </div>
    );
  }

  if (status === "error") {
    return (
      <div className="flex min-h-screen flex-col bg-moss-50/40 md:flex-row">
        <AdminSidebar />
        <main className="flex flex-1 items-center justify-center px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-8">
          <p className="text-center text-sm text-muted-foreground">
            Couldn&apos;t load dashboard data. Please refresh.
          </p>
        </main>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col bg-moss-50/40 md:flex-row">
      <AdminSidebar />

      <main className="flex-1 px-4 py-5 sm:px-6 sm:py-6 md:px-8 md:py-8">
        <div className="mb-5 flex flex-col gap-3 sm:mb-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex flex-col gap-1">
            <h1 className="font-display text-xl font-semibold text-moss-900 sm:text-2xl">
              Dashboard
            </h1>
            <p className="text-sm text-muted-foreground">
              Overview of your catalog and sales, last 30 days.
            </p>
          </div>

          {/* Export menu */}
          <div ref={exportRef} className="relative self-start">
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-haspopup="dialog"
              aria-expanded={menuOpen}
              className="inline-flex items-center gap-2 rounded-full bg-green-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-green-700 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-green-600"
            >
              <Download className="h-4 w-4" aria-hidden />
              Export
              <ChevronDown
                className={`h-4 w-4 transition-transform ${menuOpen ? "rotate-180" : ""}`}
                aria-hidden
              />
            </button>

            {menuOpen && (
              <div
                role="dialog"
                aria-label="Export analytics"
                className="absolute right-0 top-full z-20 mt-2 w-[min(20rem,calc(100vw-2rem))] rounded-2xl border border-moss-100 bg-card p-4 shadow-lg"
              >
                <p className="text-xs font-medium text-muted-foreground">
                  File type
                </p>
                <div
                  role="radiogroup"
                  aria-label="File type"
                  className="mt-2 grid grid-cols-2 gap-2"
                >
                  {(
                    [
                      {
                        value: "xlsx",
                        label: "Excel",
                        hint: ".xlsx",
                        Icon: FileSpreadsheet,
                      },
                      {
                        value: "pdf",
                        label: "PDF",
                        hint: ".pdf",
                        Icon: FileText,
                      },
                    ] as const
                  ).map(({ value, label, hint, Icon }) => {
                    const active = format === value;
                    return (
                      <button
                        key={value}
                        type="button"
                        role="radio"
                        aria-checked={active}
                        onClick={() => setFormat(value)}
                        className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-sm transition-colors ${
                          active
                            ? "border-green-600 bg-green-50 text-moss-900"
                            : "border-moss-100 text-muted-foreground hover:bg-moss-50"
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${active ? "text-green-600" : ""}`}
                          aria-hidden
                        />
                        <span className="font-medium">{label}</span>
                        <span className="ml-auto text-xs opacity-70">
                          {hint}
                        </span>
                      </button>
                    );
                  })}
                </div>

                <div className="mt-4 flex items-center justify-between">
                  <p className="text-xs font-medium text-muted-foreground">
                    Include
                  </p>
                  <button
                    type="button"
                    onClick={() =>
                      setSelected(
                        allSelected ? [] : EXPORT_SECTIONS.map((s) => s.key),
                      )
                    }
                    className="text-xs font-medium text-green-600 hover:underline"
                  >
                    {allSelected ? "Clear all" : "Select all"}
                  </button>
                </div>
                <div className="mt-2 space-y-1">
                  {EXPORT_SECTIONS.map((s) => (
                    <label
                      key={s.key}
                      className="flex cursor-pointer items-center gap-2.5 rounded-lg px-2 py-1.5 text-sm text-moss-900 hover:bg-moss-50"
                    >
                      <input
                        type="checkbox"
                        checked={selected.includes(s.key)}
                        onChange={() => toggleSection(s.key)}
                        className="h-4 w-4 accent-green-600"
                      />
                      {s.label}
                    </label>
                  ))}
                </div>

                <button
                  type="button"
                  onClick={handleExport}
                  disabled={exporting || selected.length === 0}
                  className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-full bg-green-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  <Download className="h-4 w-4" aria-hidden />
                  {exporting
                    ? "Preparing…"
                    : `Download ${format === "xlsx" ? "Excel" : "PDF"}`}
                </button>
                <p
                  role="status"
                  aria-live="polite"
                  className="mt-2 min-h-4 text-xs text-red-700"
                >
                  {exportError ||
                    (selected.length === 0
                      ? "Select at least one section."
                      : "")}
                </p>
              </div>
            )}
          </div>
        </div>

        {/* Sales stat cards */}
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3 sm:gap-4">
          {salesStats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-moss-100 bg-card p-3.5 shadow-sm sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium uppercase leading-tight tracking-wide text-muted-foreground sm:text-xs">
                  {stat.label}
                </span>
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white sm:h-8 sm:w-8 ${stat.accent}`}
                >
                  <stat.icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-xl font-semibold text-moss-900 sm:mt-3 sm:text-2xl">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Catalog stat cards */}
        <div className="mt-3 grid grid-cols-2 gap-3 sm:mt-4 sm:gap-4 lg:grid-cols-4">
          {catalogStats.map((stat) => (
            <div
              key={stat.label}
              className="rounded-2xl border border-moss-100 bg-card p-3.5 shadow-sm sm:p-5"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-medium uppercase leading-tight tracking-wide text-muted-foreground sm:text-xs">
                  {stat.label}
                </span>
                <div
                  className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-white sm:h-8 sm:w-8 ${stat.accent}`}
                >
                  <stat.icon className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                </div>
              </div>
              <p className="mt-2 font-display text-2xl font-semibold text-moss-900 sm:mt-3 sm:text-3xl">
                {stat.value}
              </p>
            </div>
          ))}
        </div>

        {/* Revenue over time */}
        <div className="mt-4 rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:mt-6 sm:p-5">
          <h2 className="font-display text-base font-semibold text-moss-900">
            Revenue (last 30 days)
          </h2>
          <div className="mt-4 h-64 w-full sm:h-72">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={revenueSeries} margin={{ left: 0, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e9e2" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  width={56}
                  tickFormatter={(v) => formatPHP(v)}
                />
                <Tooltip formatter={(value) => formatPHP(Number(value))} />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Revenue"
                  stroke="#16a34a"
                  strokeWidth={2}
                  dot={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Orders count over time */}
        <div className="mt-4 rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5">
          <h2 className="font-display text-base font-semibold text-moss-900">
            Orders per Day
          </h2>
          <div className="mt-4 h-56 w-full sm:h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueSeries} margin={{ left: 0, right: 8 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e5e9e2" />
                <XAxis
                  dataKey="label"
                  tick={{ fontSize: 11 }}
                  interval="preserveStartEnd"
                />
                <YAxis
                  tick={{ fontSize: 11 }}
                  width={32}
                  allowDecimals={false}
                />
                <Tooltip />
                <Bar
                  dataKey="orders"
                  name="Orders"
                  fill="#0ea5e9"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 lg:grid-cols-2">
          {/* Best sellers */}
          <div className="rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5">
            <h2 className="font-display text-base font-semibold text-moss-900">
              Best Sellers
            </h2>
            {bestSellers.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No paid orders yet.
              </p>
            ) : (
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart
                    data={bestSellers}
                    layout="vertical"
                    margin={{ left: 8, right: 16 }}
                  >
                    <CartesianGrid strokeDasharray="3 3" stroke="#e5e9e2" />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 11 }}
                      allowDecimals={false}
                    />
                    <YAxis
                      type="category"
                      dataKey="name"
                      tick={{ fontSize: 11 }}
                      width={110}
                    />
                    <Tooltip />
                    <Bar
                      dataKey="qty_sold"
                      name="Units sold"
                      fill="#16a34a"
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>

          {/* Sales by category */}
          <div className="rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5">
            <h2 className="font-display text-base font-semibold text-moss-900">
              Sales by Category
            </h2>
            {salesByCategory.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                No paid orders yet.
              </p>
            ) : (
              <div className="mt-4 h-72 w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={salesByCategory}
                      dataKey="revenue"
                      nameKey="category"
                      cx="50%"
                      cy="50%"
                      outerRadius={90}
                      label={(entry: { name?: string }) => entry.name ?? ""}
                    >
                      {salesByCategory.map((_, i) => (
                        <Cell
                          key={i}
                          fill={PIE_COLORS[i % PIE_COLORS.length]}
                        />
                      ))}
                    </Pie>
                    <Tooltip formatter={(value) => formatPHP(Number(value))} />
                    <Legend />
                  </PieChart>
                </ResponsiveContainer>
              </div>
            )}
          </div>
        </div>

        <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 lg:grid-cols-5">
          {/* Category breakdown (catalog, not sales) */}
          <div className="rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5 lg:col-span-2">
            <h2 className="font-display text-base font-semibold text-moss-900">
              Products by Category
            </h2>
            <div className="mt-4 space-y-3">
              {categoryCounts.map(({ category, count }) => {
                const pct =
                  totalProducts > 0
                    ? Math.round((count / totalProducts) * 100)
                    : 0;
                return (
                  <div key={category}>
                    <div className="mb-1 flex items-center justify-between text-xs">
                      <span className="font-medium text-moss-800">
                        {category}
                      </span>
                      <span className="text-muted-foreground">
                        {count} items
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-moss-100">
                      <div
                        className="h-full rounded-full bg-green-600"
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Needs attention */}
          <div className="rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5 lg:col-span-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-base font-semibold text-moss-900">
                Needs Attention
              </h2>
              <Link
                href="/admin/products"
                className="inline-flex items-center gap-1 text-xs font-medium text-green-600 hover:underline"
              >
                Manage products <ArrowUpRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            {lowStockOrOut.length === 0 ? (
              <p className="mt-4 text-sm text-muted-foreground">
                Everything is currently in stock. Nice work.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {lowStockOrOut.map((product) => (
                  <div
                    key={product.id}
                    className="flex items-center gap-3 rounded-xl border border-moss-100 p-2.5"
                  >
                    <div className="relative h-11 w-11 shrink-0 overflow-hidden rounded-lg bg-moss-100">
                      <Image
                        src={`${IMAGE_URL}${product.image}`}
                        alt={product.name}
                        fill
                        className="object-cover"
                        sizes="44px"
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-medium text-moss-900">
                        {product.name}
                      </p>
                      <p className="text-xs text-muted-foreground">
                        {product.brand} &middot; {formatPHP(product.price)}
                      </p>
                    </div>
                    <Badge
                      variant="outline"
                      className="shrink-0 border-red-200 bg-red-50 text-red-600"
                    >
                      Out of stock
                    </Badge>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
