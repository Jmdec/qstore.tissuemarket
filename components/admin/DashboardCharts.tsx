"use client";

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
import { formatPHP } from "@/lib/utils";

const PIE_COLORS = [
  "#16a34a", // green-600
  "#84cc16", // lime-500
  "#f59e0b", // amber-500
  "#0ea5e9", // sky-500
  "#a855f7", // purple-500
  "#ef4444", // red-500
];

export type RevenuePoint = {
  date: string;
  revenue: number;
  orders: number;
};

export type RevenuePointWithLabel = RevenuePoint & { label: string };

export type BestSeller = {
  product_id: number;
  name: string;
  qty_sold: number;
  revenue: number;
};

export type CategorySales = {
  category: string;
  revenue: number;
};

type Props = {
  loading: boolean;
  revenueSeries: RevenuePointWithLabel[];
  bestSellers: BestSeller[];
  salesByCategory: CategorySales[];
};

function ChartSkeleton({ className }: { className: string }) {
  return (
    <div className={`animate-pulse rounded-xl bg-moss-100 ${className}`} />
  );
}

export default function DashboardCharts({
  loading,
  revenueSeries,
  bestSellers,
  salesByCategory,
}: Props) {
  return (
    <>
      {/* Revenue over time */}
      <div className="mt-4 rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:mt-6 sm:p-5">
        <h2 className="font-display text-base font-semibold text-moss-900">
          Revenue (last 30 days)
        </h2>
        {loading ? (
          <ChartSkeleton className="mt-4 h-64 w-full sm:h-72" />
        ) : (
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
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      {/* Orders count over time */}
      <div className="mt-4 rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5">
        <h2 className="font-display text-base font-semibold text-moss-900">
          Orders per Day
        </h2>
        {loading ? (
          <ChartSkeleton className="mt-4 h-56 w-full sm:h-64" />
        ) : (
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
                  isAnimationActive={false}
                />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </div>

      <div className="mt-4 grid grid-cols-1 gap-4 sm:mt-6 lg:grid-cols-2">
        {/* Best sellers */}
        <div className="rounded-2xl border border-moss-100 bg-card p-4 shadow-sm sm:p-5">
          <h2 className="font-display text-base font-semibold text-moss-900">
            Best Sellers
          </h2>
          {loading ? (
            <ChartSkeleton className="mt-4 h-72 w-full" />
          ) : bestSellers.length === 0 ? (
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
                    isAnimationActive={false}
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
          {loading ? (
            <ChartSkeleton className="mt-4 h-72 w-full" />
          ) : salesByCategory.length === 0 ? (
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
                    isAnimationActive={false}
                    label={(entry: { name?: string }) => entry.name ?? ""}
                  >
                    {salesByCategory.map((_, i) => (
                      <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />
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
    </>
  );
}
