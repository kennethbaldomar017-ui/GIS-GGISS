"use client";
import "@/styles/admin.css";
import "@/styles/analytics.css";

import { useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import { useAuthStore } from "@/store/auth";
import { AdminAnalytics } from "./admin-analytics";
import { SuperAdminAnalytics } from "./superadmin-analytics";

export default function AnalyticsPage() {
  const { user } = useAuthStore();
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [expandedForecast, setExpandedForecast] = useState(false);
  const [selectedYear, setSelectedYear] = useState<number>(2025); // Default to 2025 where data exists

  // Real-time queries with 10-second refresh interval and year filtering
  const childMonitoring = useQuery({
    queryKey: ["analytics-child-monitoring", "detailed", user?.role, selectedYear],
    queryFn: () => api.get(
      user?.role === "super_admin"
        ? `/api/dashboard/superadmin/child-monitoring-overview?year=${selectedYear}`
        : `/api/dashboard/admin/child-monitoring?year=${selectedYear}`
    ).then((r) => r.data),
    enabled: !!user?.role,
    refetchInterval: 10000, // 10 seconds - Real-time
    refetchOnWindowFocus: true,
    staleTime: 5000,
  });

  const trendQuery = useQuery({
    // Version the cache after switching this chart from carried-forward
    // snapshots to actual month-specific assessments.
    queryKey: ["analytics-prevalence-trend", "monthly-v2", user?.role, selectedYear],
    queryFn: () => api.get(`/api/dashboard/prevalence-trend?months=12&year=${selectedYear}`).then((r) => r.data),
    enabled: !!user?.role,
    refetchInterval: 60000,
    refetchOnWindowFocus: true,
  });

  // Manual refresh handler
  const handleRefresh = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([childMonitoring.refetch(), trendQuery.refetch()]);
    } finally {
      setIsRefreshing(false);
    }
  };

  const trendData = useMemo(() => (trendQuery.data || []).map((item: any) => {
    const sampleSize = Number(item.sample_size || 0);
    return {
      month: item.month,
      Underweight: sampleSize ? Number(item.underweight || 0) : null,
      Stunted: sampleSize ? Number(item.stunting || 0) : null,
      Wasted: sampleSize ? Number(item.wasting || 0) : null,
      malnutritionRate: sampleSize ? Number(item.malnutrition_rate || 0) : null,
      sampleSize,
      measurementCount: Number(item.measurement_count || 0),
      monthNumber: Number(item.month_number || 0),
    };
  }), [trendQuery.data]);
  const forecastData = useMemo(() => buildTrendProjection(trendData, selectedYear), [trendData, selectedYear]);

  // Show SuperAdmin Analytics if user is super_admin, otherwise show Admin Analytics
  const isSuperAdmin = user?.role === "super_admin";

  if (isSuperAdmin) {
    return (
      <SuperAdminAnalytics
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        expandedForecast={expandedForecast}
        setExpandedForecast={setExpandedForecast}
        isRefreshing={isRefreshing}
        handleRefresh={handleRefresh}
        childMonitoring={childMonitoring}
        trendData={trendData}
        forecastData={forecastData}
      />
    );
  }

  return (
    <AdminAnalytics
      selectedYear={selectedYear}
      setSelectedYear={setSelectedYear}
      expandedForecast={expandedForecast}
      setExpandedForecast={setExpandedForecast}
      isRefreshing={isRefreshing}
      handleRefresh={handleRefresh}
      childMonitoring={childMonitoring}
      trendData={trendData}
      forecastData={forecastData}
    />
  );
}

function buildTrendProjection(trends: any[], year: number) {
  const observed = trends.filter((point) => point.sampleSize > 0);
  if (observed.length < 3) return [];

  const history = observed.slice(-6);
  const values = history.map((point) => point.malnutritionRate);
  const monthOffsets = history.map((point) => point.monthNumber - 1);
  const xMean = monthOffsets.reduce((sum, value) => sum + value, 0) / monthOffsets.length;
  const yMean = values.reduce((sum, value) => sum + value, 0) / values.length;
  const denominator = monthOffsets.reduce((sum, value) => sum + (value - xMean) ** 2, 0);
  const slope = denominator ? values.reduce((sum, value, index) => sum + (monthOffsets[index] - xMean) * (value - yMean), 0) / denominator : 0;
  const intercept = yMean - slope * xMean;
  const last = history[history.length - 1];
  const lastMonthOffset = monthOffsets[monthOffsets.length - 1];
  const result = history.map((point, index) => ({
    name: point.month,
    actual: point.malnutritionRate,
    forecast: index === history.length - 1 ? point.malnutritionRate : undefined,
  }));

  for (let step = 1; step <= 3; step += 1) {
    const futureDate = new Date(year, last.monthNumber - 1 + step, 1);
    const value = Math.max(0, Math.min(100, intercept + slope * (lastMonthOffset + step)));
    result.push({
      name: futureDate.toLocaleDateString("en-US", { month: "short", year: "numeric" }),
      actual: undefined,
      forecast: Number(value.toFixed(1)),
    });
  }
  return result;
}
