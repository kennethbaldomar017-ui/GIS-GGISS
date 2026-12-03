"use client";
import "@/styles/admin.css";

import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { api } from "@/lib/api";
import {
  Calendar,
  Info
} from "lucide-react";

export default function BarangayRankingPage() {
  const [selectedYear, setSelectedYear] = useState("2025");
  const [currentPage, setCurrentPage] = useState(1);
  const pageSize = 10;

  const rankingQuery = useQuery({
    queryKey: ["ranking-module-data", selectedYear],
    queryFn: () => api.get("/api/dashboard/barangay-comparison", { params: { year: selectedYear } }).then((r) => r.data),
    refetchInterval: 20_000,
  });

  const rankedData = (rankingQuery.data || []).map((row: any, i: number) => ({
    rank: i + 1,
    name: row.barangay,
    riskLevel: row.risk_level || "low",
    totalChildren: row.total_children ?? row.sample_size ?? 0,
    malnutritionCases: row.malnutrition_cases ?? ((row.severe_count || 0) + (row.moderate_count || 0)),
    prevalence: row.malnutrition_rate ?? 0,
    wastingRate: row.wasting_rate ?? 0,
  }));
  const totalPages = Math.max(1, Math.ceil(rankedData.length / pageSize));
  const visiblePage = Math.min(currentPage, totalPages);
  const pageRows = rankedData.slice((visiblePage - 1) * pageSize, visiblePage * pageSize);
  const apiStatus = (rankingQuery.error as any)?.response?.status;
  const errorMessage = apiStatus === 401
    ? "Your session has expired. Sign in again to load barangay rankings."
    : apiStatus === 403
      ? "Barangay rankings are available to SuperAdmin accounts."
      : "Could not connect to the ranking service. Check the backend connection and retry.";

  return (
    <div className="admin-container space-y-6">
      {/* Header */}
      <div className="admin-glass-panel p-6 flex flex-col md:flex-row md:items-center md:justify-between">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 tracking-tight">
            Barangay Ranking Module
          </h1>
          <p className="text-sm text-slate-500 font-medium mt-1">
            Rank barangays based on malnutrition risk
          </p>
        </div>

        <div className="mt-4 md:mt-0 flex items-center gap-3">
          <div className="inline-flex items-center gap-1.5 bg-slate-50 border border-slate-200 px-3 py-1.5 rounded-lg text-xs font-semibold text-slate-600">
            <Calendar className="h-4 w-4 text-slate-400" />
            <select
              value={selectedYear}
              onChange={(e) => {
                setSelectedYear(e.target.value);
                setCurrentPage(1);
              }}
              className="bg-transparent border-none p-0 outline-none cursor-pointer focus:ring-0"
            >
              <option value="2026">2026</option>
              <option value="2025">2025</option>
            </select>
          </div>
        </div>
      </div>

      {/* Main Ranking Table Card */}
      <div className="admin-glass-panel p-5 space-y-4">
        <div className="flex items-center justify-between pb-3 border-b border-slate-100">
          <h3 className="text-sm font-extrabold text-slate-800 tracking-tight">
            Barangay Malnutrition Prevalence Rankings
          </h3>
          <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
            Ranked by malnutrition prevalence · {selectedYear}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs font-medium text-slate-600">
            <thead>
              <tr className="border-b border-slate-150 text-slate-400 font-bold uppercase tracking-wider">
                <th className="py-3 pl-3">Rank</th>
                <th>Barangay</th>
                <th>Wasting Risk</th>
                <th>Total Children</th>
                <th>Malnutrition Cases</th>
                <th>Prevalence (%)</th>
                <th>Wasting (%)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rankingQuery.isLoading ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">Loading rankings...</td>
                </tr>
              ) : rankingQuery.isError ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-red-600">
                    <div>{errorMessage}</div>
                    <button className="mt-2 font-bold underline" onClick={() => rankingQuery.refetch()}>Retry</button>
                  </td>
                </tr>
              ) : rankedData.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-8 text-center text-slate-400">No ranking data is available for {selectedYear}.</td>
                </tr>
              ) : (
                pageRows.map((row: any) => (
                  <tr key={row.rank} className="hover:bg-slate-50/50 transition-colors">
                    <td className="py-4 pl-3 font-black text-slate-900 text-sm">
                      {row.rank === 1 ? "🥇 1" : row.rank === 2 ? "🥈 2" : row.rank === 3 ? "🥉 3" : row.rank}
                    </td>
                    <td className="font-extrabold text-slate-800 text-sm">{row.name}</td>
                    <td>
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[9.5px] font-black uppercase border ${
                          row.riskLevel === "critical"
                            ? "bg-red-50 border-red-250 text-red-700"
                            : row.riskLevel === "high"
                            ? "bg-orange-50 border-orange-250 text-orange-700"
                            : row.riskLevel === "medium" || row.riskLevel === "moderate"
                            ? "bg-yellow-50 border-yellow-250 text-yellow-700"
                            : "bg-green-50 border-green-250 text-green-700"
                        }`}
                      >
                        {row.riskLevel === "medium" ? "moderate" : row.riskLevel}
                      </span>
                    </td>
                    <td className="font-semibold text-slate-700">{row.totalChildren}</td>
                    <td className="font-bold text-red-650">{row.malnutritionCases}</td>
                    <td className="font-bold text-slate-850 text-sm">{Number(row.prevalence).toFixed(1)}%</td>
                    <td className="font-semibold text-slate-700">{Number(row.wastingRate).toFixed(1)}%</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {rankedData.length > pageSize && (
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs font-medium text-slate-500">
              Showing {(visiblePage - 1) * pageSize + 1}–{Math.min(visiblePage * pageSize, rankedData.length)} of {rankedData.length} barangays
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.max(1, page - 1))}
                disabled={visiblePage === 1}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Previous
              </button>
              <span className="min-w-20 text-center text-xs font-semibold text-slate-600">
                Page {visiblePage} of {totalPages}
              </span>
              <button
                type="button"
                onClick={() => setCurrentPage((page) => Math.min(totalPages, page + 1))}
                disabled={visiblePage === totalPages}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-bold text-slate-700 disabled:cursor-not-allowed disabled:opacity-40"
              >
                Next
              </button>
            </div>
          </div>
        )}

        {/* Legend Panel at Bottom */}
        <div className="bg-slate-50 border border-slate-150 rounded-xl p-4 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-500">
            <Info className="h-4.5 w-4.5 text-slate-400" />
            <span>Wasting risk:</span>
          </div>

          <div className="flex flex-wrap gap-4 text-xs font-bold">
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-7 bg-green-500 rounded text-center text-[8.5px] text-white flex items-center justify-center font-bold">&lt;5%</span>
              <span className="text-slate-600">Low Risk</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-7 bg-yellow-500 rounded text-center text-[8.5px] text-white flex items-center justify-center font-bold">5-9.9%</span>
              <span className="text-slate-600">Moderate Risk</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-7 bg-orange-500 rounded text-center text-[8.5px] text-white flex items-center justify-center font-bold">10-14.9%</span>
              <span className="text-slate-600">High Risk</span>
            </div>
            <div className="flex items-center gap-1.5">
              <span className="h-3 w-7 bg-red-600 rounded text-center text-[8.5px] text-white flex items-center justify-center font-bold">≥15%</span>
              <span className="text-slate-600">Critical Risk</span>
            </div>
          </div>
          <p className="text-[10px] text-slate-400">Critical risk also applies when severe wasting reaches 2%.</p>
        </div>
      </div>
    </div>
  );
}
