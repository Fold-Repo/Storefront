"use client";

import React, { useState } from "react";
import { ChartBarIcon } from "@heroicons/react/24/outline";
import { Card, EmptyState, Segmented } from "./ui";

export type TimePeriod = "daily" | "weekly" | "monthly";

interface TrendsChartProps {
  salesData: SalesDataPoint[];
  marketingData: MarketingDataPoint[];
  loading?: boolean;
  onPeriodChange?: (period: TimePeriod) => void;
}

export interface SalesDataPoint {
  date: string;
  revenue: number;
  orders: number;
  averageOrderValue: number;
}

export interface MarketingDataPoint {
  date: string;
  visits: number;
  pageViews: number;
  conversions: number;
  conversionRate: number;
}

// Import recharts directly - it should be installed
import {
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";

export const TrendsChart: React.FC<TrendsChartProps> = ({
  salesData,
  marketingData,
  loading = false,
  onPeriodChange,
}) => {
  const [timePeriod, setTimePeriod] = useState<TimePeriod>("daily");
  const [chartType, setChartType] = useState<"sales" | "marketing">("sales");

  const formatDate = (date: string, period: TimePeriod) => {
    const d = new Date(date);
    switch (period) {
      case "daily":
        return d.toLocaleDateString("en-US", { month: "short", day: "numeric" });
      case "weekly":
        const weekNum = getWeekNumber(d);
        return `Week ${weekNum}`;
      case "monthly":
        return d.toLocaleDateString("en-US", { month: "short", year: "numeric" });
      default:
        return date;
    }
  };

  const getWeekNumber = (date: Date): number => {
    const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
    const dayNum = d.getUTCDay() || 7;
    d.setUTCDate(d.getUTCDate() + 4 - dayNum);
    const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
    return Math.ceil((((d.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  };

  // Filter data based on time period (this would ideally come from API)
  // For now, we'll use the data as-is and let the backend handle filtering
  const currentData = chartType === "sales" ? salesData : marketingData;

  const hasData = currentData.length > 0;

  return (
    <Card className="overflow-hidden">
      <div className="flex flex-col gap-3 border-b border-zinc-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-sm font-semibold text-zinc-900">
            {chartType === "sales" ? "Sales" : "Store traffic"}
          </h2>
          <p className="mt-0.5 text-sm text-zinc-500">
            {chartType === "sales" ? "Revenue and orders over time" : "Visits, page views and conversions"}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Segmented
            value={chartType}
            onChange={setChartType}
            options={[
              { value: "sales", label: "Sales" },
              { value: "marketing", label: "Traffic" },
            ]}
          />
          <Segmented
            value={timePeriod}
            onChange={(p) => {
              setTimePeriod(p);
              onPeriodChange?.(p);
            }}
            options={[
              { value: "daily", label: "Daily" },
              { value: "weekly", label: "Weekly" },
              { value: "monthly", label: "Monthly" },
            ]}
          />
        </div>
      </div>

      {loading ? (
        <div className="p-5">
          <div className="h-[320px] animate-pulse rounded-lg bg-zinc-100" />
        </div>
      ) : !hasData ? (
        <EmptyState
          icon={ChartBarIcon}
          title="No data for this period yet"
          description="Once shoppers visit your store and place orders, your trends will show up here."
          className="h-[352px]"
        />
      ) : (
      <>
      {/* Chart */}
      <div className="px-2 pb-4 pt-5 sm:px-4">
        <ResponsiveContainer width="100%" height={320}>
          {chartType === "sales" ? (
            <AreaChart data={currentData}>
              <defs>
                <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#3B82F6" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#3B82F6" stopOpacity={0} />
                </linearGradient>
                <linearGradient id="colorOrders" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#10B981" stopOpacity={0.3} />
                  <stop offset="95%" stopColor="#10B981" stopOpacity={0} />
                </linearGradient>
              </defs>
              <CartesianGrid vertical={false} stroke="#F4F4F5" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => formatDate(value, timePeriod)}
                stroke="#A1A1AA"
                tickLine={false}
                axisLine={false}
                style={{ fontSize: "12px" }}
              />
              <YAxis
                yAxisId="left"
                stroke="#A1A1AA"
                tickLine={false}
                axisLine={false}
                style={{ fontSize: "12px" }}
                tickFormatter={(value) => `$${value.toLocaleString()}`}
              />
              <YAxis
                yAxisId="right"
                orientation="right"
                stroke="#A1A1AA"
                tickLine={false}
                axisLine={false}
                style={{ fontSize: "12px" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fff",
                  border: "1px solid #E5E7EB",
                  borderRadius: "8px",
                  boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
                }}
                formatter={(value: number | undefined, name: string | undefined) => {
                  if (value === undefined) return ["0", name || ""];
                  const displayName = name || "";
                  if (displayName === "revenue" || displayName === "averageOrderValue") {
                    return [`$${value.toLocaleString()}`, displayName === "revenue" ? "Revenue" : "Avg Order Value"];
                  }
                  return [value.toLocaleString(), displayName === "orders" ? "Orders" : displayName];
                }}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              <Area
                yAxisId="left"
                type="monotone"
                dataKey="revenue"
                stroke="#3B82F6"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorRevenue)"
                name="Revenue"
              />
              <Area
                yAxisId="right"
                type="monotone"
                dataKey="orders"
                stroke="#10B981"
                strokeWidth={2}
                fillOpacity={1}
                fill="url(#colorOrders)"
                name="Orders"
              />
            </AreaChart>
          ) : (
            <LineChart data={currentData}>
              <CartesianGrid vertical={false} stroke="#F4F4F5" />
              <XAxis
                dataKey="date"
                tickFormatter={(value) => formatDate(value, timePeriod)}
                stroke="#A1A1AA"
                tickLine={false}
                axisLine={false}
                style={{ fontSize: "12px" }}
              />
              <YAxis
                stroke="#A1A1AA"
                tickLine={false}
                axisLine={false}
                style={{ fontSize: "12px" }}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#fff",
                  border: "1px solid #E5E7EB",
                  borderRadius: "8px",
                  boxShadow: "0 4px 6px rgba(0, 0, 0, 0.1)",
                }}
                formatter={(value: number | undefined, name: string | undefined) => {
                  if (value === undefined) return ["0", name || ""];
                  const displayName = name || "";
                  if (displayName === "conversionRate") {
                    return [`${value.toFixed(2)}%`, "Conversion Rate"];
                  }
                  return [value.toLocaleString(), displayName === "visits" ? "Visits" : displayName === "pageViews" ? "Page Views" : "Conversions"];
                }}
              />
              <Legend iconType="circle" iconSize={8} wrapperStyle={{ fontSize: 12 }} />
              <Line
                type="monotone"
                dataKey="visits"
                stroke="#3B82F6"
                strokeWidth={2}
                dot={false}
                name="Visits"
              />
              <Line
                type="monotone"
                dataKey="pageViews"
                stroke="#8B5CF6"
                strokeWidth={2}
                dot={false}
                name="Page Views"
              />
              <Line
                type="monotone"
                dataKey="conversions"
                stroke="#10B981"
                strokeWidth={2}
                dot={false}
                name="Conversions"
              />
            </LineChart>
          )}
        </ResponsiveContainer>
      </div>
      </>
      )}
    </Card>
  );
};
