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
  // Show SuperAdmin Analytics if user is super_admin, otherwise show Admin Analytics
  const isSuperAdmin = user?.role === "super_admin";

  if (isSuperAdmin) {
    return (
      <SuperAdminAnalytics
        selectedYear={selectedYear}
        setSelectedYear={setSelectedYear}
        isRefreshing={isRefreshing}
        handleRefresh={handleRefresh}
        childMonitoring={childMonitoring}
        trendData={trendData}
      />
    );
  }

  return (
    <AdminAnalytics
      selectedYear={selectedYear}
      setSelectedYear={setSelectedYear}
      isRefreshing={isRefreshing}
      handleRefresh={handleRefresh}
      childMonitoring={childMonitoring}
      trendData={trendData}
    />
  );
}
