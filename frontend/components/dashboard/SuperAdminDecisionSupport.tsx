"use client";

import { Fragment, useState } from "react";
import Link from "next/link";
import { Activity, AlertTriangle, Brain, CheckCircle, ChevronDown, Clock, MapPin, RefreshCw, Target } from "lucide-react";

interface CityAIInsightsData {
  city_summary: {
    total_children: number;
    unique_barangays: number;
    total_at_risk: number;
    critical_cases: number;
    high_risk_cases: number;
    city_malnutrition_rate: number;
    city_wasting_rate: number;
    city_stunting_rate: number;
    city_underweight_rate: number;
    overall_risk_level: string;
    overall_risk_score: number;
    malnutrition_rate_change: number | null;
    confidence_level: "high" | "moderate" | "limited" | "insufficient";
    sample_size: number;
  };
  at_risk_children: Array<{
    child_id: string;
    child_name: string;
    barangay_name: string;
    age_months: number | null;
    measurement_age_months: number | null;
    measurement_age_issue: string | null;
    measurement_age_days: number;
    sex: string;
    current_status: string;
    waz_status: string;
    haz_status: string;
    whz_status: string;
    weight_kg?: number | null;
    height_cm?: number | null;
    muac_cm?: number | null;
    has_bilateral_edema?: boolean;
    waz_score?: number | null;
    haz_score?: number | null;
    whz_score?: number | null;
    measurement_position?: string;
    risk_score: number;
    risk_level: string;
    risk_factors: string[];
    last_measurement: string | null;
  }>;
  critical_cases: Array<{
    child_id: string;
    child_name: string;
    barangay_name: string;
    age_months: number | null;
    measurement_age_months: number | null;
    measurement_age_issue: string | null;
    measurement_age_days: number;
    current_status: string;
    risk_score: number;
    risk_factors: string[];
    last_measurement: string | null;
  }>;
  critical_case_details?: CityAIInsightsData["at_risk_children"];
  critical_barangays: Array<{
    barangay_name: string;
    risk_level: string;
    cases_needing_action: number;
    priority_level: string;
  }>;
  barangay_rankings: Array<{
    barangay_name: string;
    risk_level: string;
    malnutrition_rate: number;
    critical_cases: number;
    at_risk_children: number;
    total_monitored?: number;
    malnutrition_cases?: number;
    sam_cases?: number;
    mam_cases?: number;
    normal_children?: number;
    wasting_cases?: number;
    stunting_cases?: number;
    underweight_cases?: number;
    wasting_rate?: number;
    stunting_rate?: number;
    underweight_rate?: number;
    latest_assessment_date?: string | null;
    assessment_age_days?: number | null;
  }>;
  recommended_city_interventions: Array<{
    type: string;
    priority?: string;
    title: string;
    description: string;
    target_barangays?: string[] | null;
    action_items?: string[];
    expected_impact?: string;
  }>;
  child_recommendations: Array<{
    child_id: string;
    child_name: string;
    barangay_name: string;
    priority: string;
    title: string;
    description: string;
    interventions: Array<{ type: string; action: string; rationale: string; timeline: string }>;
  }>;
  ai_interpretation?: {
    city_trend_analysis: string;
    critical_city_alerts: string[];
    positive_indicators: string[];
    strategic_recommendations: string;
  };
  next_steps: { immediate: string; weekly: string; monthly: string };
}

interface Props {
  data?: CityAIInsightsData;
  isLoading: boolean;
  isRefreshing?: boolean;
  updatedAt?: number;
  onRefresh?: () => void;
}

export function SuperAdminDecisionSupport({ data, isLoading, isRefreshing = false, updatedAt, onRefresh }: Props) {
  const [expandedChild, setExpandedChild] = useState<string | null>(null);
  const [expandedRecommendation, setExpandedRecommendation] = useState<string | null>(null);
  const [expandedBarangay, setExpandedBarangay] = useState<string | null>(null);
  const [expandedHubRecommendations, setExpandedHubRecommendations] = useState(false);
  if (isLoading) {
    return (
      <div className="rounded-xl border border-emerald-200 bg-white p-6" role="status">
        <div className="flex items-center gap-3 text-sm font-semibold text-slate-600">
          <RefreshCw className="h-5 w-5 animate-spin text-emerald-600" /> Loading city-wide decision support...
        </div>
      </div>
    );
  }

  if (!data) {
    return (
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-900" role="status">
        <span>City-wide decision support is unavailable. Refresh the dashboard to try again.</span>
        {onRefresh && <button type="button" onClick={onRefresh} disabled={isRefreshing} className="rounded-lg border border-amber-300 bg-white px-3 py-2 text-xs font-bold hover:bg-amber-100 disabled:opacity-50">Retry</button>}
      </div>
    );
  }

  const summary = data.city_summary;
  const recommendations = data.recommended_city_interventions || [];
  const childRecommendations = data.child_recommendations || [];
  const recommendationTitles = [
    ...recommendations.map((recommendation) => recommendation.title),
    ...childRecommendations.map((recommendation) => recommendation.title),
  ];
  const criticalAlerts = (data.ai_interpretation?.critical_city_alerts || []).filter(Boolean);
  const priorityBarangays = data.critical_barangays || [];
  const activeItems: Array<{
    type: string;
    title: string;
    description: string;
    priority?: string;
    barangay?: string;
    barangays?: string[] | null;
    impact?: string;
    actionItems?: string[];
    metricDetails?: string[];
    caseDetails?: CityAIInsightsData["at_risk_children"];
  }> = [
    ...criticalAlerts.map((description) => ({ type: "alert", title: "Critical city alert", description, priority: "critical" })),
    ...(summary.malnutrition_rate_change !== null && summary.malnutrition_rate_change > 0 ? [{
      type: "trend_change",
      title: `City malnutrition rate increased by ${summary.malnutrition_rate_change.toFixed(1)} percentage points`,
      description: "Review barangays with the highest current prevalence, confirm recent assessments, and prioritize follow-up.",
      priority: "high",
    }] : []),
    ...priorityBarangays.map((barangay) => ({
      type: "barangay",
      title: `${barangay.barangay_name} needs follow-up`,
      description: `${barangay.cases_needing_action} critical case(s); barangay risk level is ${barangay.risk_level}. Prioritize case review and referral follow-up.`,
      priority: barangay.priority_level || barangay.risk_level,
      barangay: barangay.barangay_name,
      caseDetails: (data.critical_case_details || []).filter((child) => child.barangay_name === barangay.barangay_name),
      metricDetails: (() => {
        const metrics = data.barangay_rankings.find((row) => row.barangay_name === barangay.barangay_name);
        return metrics ? [
          `${metrics.total_monitored == null ? "Assessment count unavailable" : `${metrics.total_monitored} children assessed`}; ${metrics.malnutrition_cases ?? barangay.cases_needing_action} with malnutrition (${metrics.malnutrition_rate.toFixed(1)}%).`,
          `SAM: ${metrics.sam_cases ?? metrics.critical_cases}; MAM: ${metrics.mam_cases ?? "—"}; normal: ${metrics.normal_children ?? "—"}.`,
          `Wasting: ${metrics.wasting_cases ?? "—"} (${(metrics.wasting_rate ?? 0).toFixed(1)}%); stunting: ${metrics.stunting_cases ?? "—"} (${(metrics.stunting_rate ?? 0).toFixed(1)}%); underweight: ${metrics.underweight_cases ?? "—"} (${(metrics.underweight_rate ?? 0).toFixed(1)}%).`,
          metrics.latest_assessment_date ? `Latest assessment: ${new Date(metrics.latest_assessment_date).toLocaleDateString()} (${metrics.assessment_age_days ?? "—"} days ago).` : "No assessment date is available.",
        ] : [];
      })(),
    })),
    ...recommendations.map((recommendation) => ({
      type: recommendation.type,
      title: recommendation.title,
      description: recommendation.description,
      priority: recommendation.priority || "medium",
      barangays: recommendation.target_barangays,
      impact: recommendation.expected_impact,
      actionItems: recommendation.action_items,
    })),
    ...childRecommendations.map((recommendation) => ({
      type: "child_intervention",
      title: recommendation.title,
      description: recommendation.description,
      priority: recommendation.priority,
      barangay: recommendation.barangay_name,
      actionItems: recommendation.interventions.map((item) => `${item.action} (${item.timeline}) — ${item.rationale}`),
    })),
  ];
  const updatedLabel = updatedAt ? new Date(updatedAt).toLocaleTimeString() : "Just now";

  return (
    <section className="space-y-3" aria-labelledby="city-decision-support-title">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex min-w-0 items-center gap-2">
          <Brain className="h-5 w-5 shrink-0 text-teal-700" />
          <h2 id="city-decision-support-title" className="text-lg font-extrabold text-slate-900">Decision Support &amp; Recommendations</h2>
          <span className="inline-flex items-center gap-1 rounded-full bg-emerald-100 px-2 py-1 text-[10px] font-bold text-emerald-800">
            <Activity className="h-3 w-3" /> Active
          </span>
          <span className="hidden text-[10px] text-slate-500 sm:inline">Updated {updatedLabel}</span>
        </div>
        {onRefresh && (
          <button type="button" onClick={onRefresh} disabled={isRefreshing} className="inline-flex items-center gap-1.5 rounded-lg border border-teal-200 bg-teal-50 px-3 py-2 text-xs font-bold text-teal-800 hover:bg-teal-100 disabled:opacity-50">
            <RefreshCw className={`h-3.5 w-3.5 ${isRefreshing ? "animate-spin" : ""}`} /> {isRefreshing ? "Refreshing…" : "Refresh"}
          </button>
        )}
      </header>

      <div className="overflow-hidden rounded-2xl border-2 border-teal-600 bg-gradient-to-br from-slate-950 via-teal-950 to-slate-900 shadow-lg">
        <div className="flex items-center gap-3 bg-gradient-to-r from-teal-700 to-emerald-600 px-5 py-3 text-white">
          <div className="rounded-lg bg-white/15 p-2"><Brain className="h-5 w-5" /></div>
          <div>
            <h3 className="font-extrabold">Decision Support Hub</h3>
            <p className="text-[10px] text-emerald-50">City-wide OPT Plus classification · Prevalence analysis · Rule-based recommendations</p>
          </div>
          <span className="ml-auto hidden rounded-full border border-white/30 px-2 py-1 text-[9px] font-bold uppercase sm:inline">Rule-based</span>
        </div>

        <div className="space-y-3 p-4 sm:p-5">
          <div className="grid gap-3 md:grid-cols-3">
            <div className="rounded-xl border border-red-400/50 bg-gradient-to-br from-red-500/20 to-orange-500/20 p-3.5">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><AlertTriangle className="h-4 w-4 text-red-300" /> Immediate Actions</h4>
              {summary.critical_cases > 0 ? (
                <><p className="text-xs font-bold text-red-100">{summary.critical_cases} SAM case(s)</p><p className="mt-1 text-[10px] text-red-200">Prioritize urgent clinical referral and confirm follow-up across barangays.</p></>
              ) : summary.city_wasting_rate >= 10 ? (
                <><p className="text-xs font-bold text-orange-100">Wasting: {summary.city_wasting_rate.toFixed(1)}%</p><p className="mt-1 text-[10px] text-orange-200">Review city-wide screening and nutrition support in the highest-risk areas.</p></>
              ) : (
                <><p className="text-xs font-bold text-emerald-100"><CheckCircle className="mr-1 inline h-3.5 w-3.5" />No SAM cases detected</p><p className="mt-1 text-[10px] text-emerald-200">Continue routine monitoring and case follow-up.</p></>
              )}
            </div>

            <div className="rounded-xl border border-amber-400/50 bg-gradient-to-br from-yellow-500/20 to-amber-500/20 p-3.5">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><Target className="h-4 w-4 text-yellow-300" /> Weekly Focus</h4>
              <p className="text-xs font-bold text-yellow-100">Monitor {summary.total_at_risk} at-risk children</p>
              <p className="mt-1 text-[10px] text-yellow-200">Coordinate barangay check-ins, repeat measurements, and referral completion.</p>
              {summary.city_stunting_rate >= 20 && <p className="mt-2 border-t border-yellow-400/30 pt-2 text-[10px] text-yellow-100">City stunting is {summary.city_stunting_rate.toFixed(1)}%; review long-term nutrition support.</p>}
            </div>

            <div className="rounded-xl border border-blue-400/50 bg-gradient-to-br from-blue-500/20 to-cyan-500/20 p-3.5">
              <h4 className="mb-2 flex items-center gap-2 text-sm font-bold text-white"><Clock className="h-4 w-4 text-blue-300" /> City Program Status</h4>
              <div className="space-y-1 text-[11px] text-blue-100">
                <div className="flex justify-between gap-3"><span>Children monitored</span><b>{summary.total_children}</b></div>
                <div className="flex justify-between gap-3 border-t border-blue-400/30 pt-1"><span>Barangays covered</span><b>{summary.unique_barangays}</b></div>
                <div className="flex justify-between gap-3 border-t border-blue-400/30 pt-1"><span>City risk level</span><b className="uppercase">{summary.overall_risk_level}</b></div>
                <div className="flex justify-between gap-3"><span>Risk score</span><b>{summary.overall_risk_score}/100</b></div>
              </div>
            </div>
          </div>

          {summary.critical_cases > 0 && (
            <div className="flex items-start gap-2 rounded-lg border border-red-600/70 bg-red-950/60 p-3 text-red-100">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-300" />
              <div><p className="text-xs font-extrabold">Critical Decision: SAM Cases Detected</p><p className="mt-1 text-[10px]">{summary.critical_cases} city-wide case(s) need prompt clinical referral and documented follow-up.</p></div>
            </div>
          )}

          <div className="rounded-lg border border-teal-700/80 bg-teal-950/70 p-3">
            <button type="button" aria-expanded={expandedHubRecommendations} onClick={() => setExpandedHubRecommendations(!expandedHubRecommendations)} className="flex w-full items-center justify-between gap-3 text-left">
              <span><span className="block text-xs font-extrabold text-teal-100">{recommendationTitles.length} Recommended Interventions</span><span className="mt-1 block text-[9px] text-teal-300">Open the plan to see case reasons, target areas, actions, and expected impact.</span></span>
              <ChevronDown className={`h-4 w-4 shrink-0 text-teal-200 transition-transform ${expandedHubRecommendations ? "rotate-180" : ""}`} />
            </button>
            {expandedHubRecommendations && (recommendationTitles.length ? <div className="mt-3 max-h-[440px] space-y-2 overflow-y-auto border-t border-teal-700 pt-3">
              {recommendations.map((recommendation, index) => <article key={`city-intervention-${index}`} className="rounded-md border border-teal-700 bg-slate-900/60 p-3 text-[10px] text-teal-50">
                <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-extrabold">{index + 1}. {recommendation.title}</h4><span className="rounded-full bg-teal-800 px-2 py-0.5 text-[8px] font-bold uppercase">City · {recommendation.priority || "routine"}</span></div>
                <p className="mt-1 leading-relaxed text-teal-100">{recommendation.description}</p>
                <p className="mt-1 text-teal-300"><b>Target:</b> {recommendation.target_barangays?.length ? recommendation.target_barangays.join(", ") : "City-wide coordination"}</p>
                {recommendation.expected_impact && <p className="mt-1 text-teal-200"><b>Expected impact:</b> {recommendation.expected_impact}</p>}
                {recommendation.action_items?.length ? <div className="mt-2"><p className="font-bold text-teal-100">Recommended steps</p><ol className="mt-1 list-inside list-decimal space-y-1 text-teal-200">{recommendation.action_items.map((action, actionIndex) => <li key={actionIndex}>{action}</li>)}</ol></div> : null}
              </article>)}
              {childRecommendations.map((recommendation, index) => {
                const child = data.at_risk_children.find((candidate) => candidate.child_id === recommendation.child_id);
                return <article key={`child-intervention-${recommendation.child_id}`} className="rounded-md border border-amber-700/70 bg-amber-950/40 p-3 text-[10px] text-amber-50">
                  <div className="flex flex-wrap items-center justify-between gap-2"><h4 className="font-extrabold">{recommendations.length + index + 1}. {recommendation.title}</h4><span className="rounded-full bg-amber-800 px-2 py-0.5 text-[8px] font-bold uppercase">Child · {recommendation.priority}</span></div>
                  <p className="mt-1 leading-relaxed text-amber-100">{recommendation.description}</p>
                  <p className="mt-1 text-amber-200"><b>Location:</b> {recommendation.barangay_name}{child ? ` · Age ${child.age_months == null ? "unavailable" : `${child.age_months} months`}` : ""}{child?.last_measurement ? ` · Assessed ${new Date(child.last_measurement).toLocaleDateString()} (${child.measurement_age_days} days ago)` : ""}</p>
                  {child && <p className="mt-1 text-amber-200"><b>Assessment:</b> Overall {child.current_status.replace(/_/g, " ")} · WAZ {child.waz_status.replace(/_/g, " ")} · HAZ {child.haz_status.replace(/_/g, " ")} · WHZ {child.whz_status.replace(/_/g, " ")} · Risk score {child.risk_score}/100</p>}
                  {child?.risk_factors?.length ? <p className="mt-1 text-amber-200"><b>Recorded risk factors:</b> {child.risk_factors.join(", ")}</p> : null}
                  {recommendation.interventions.length > 0 && <ol className="mt-2 list-inside list-decimal space-y-1 text-amber-100">{recommendation.interventions.map((action, actionIndex) => <li key={actionIndex}><b>{action.action}</b><span className="block pl-4 text-amber-300">Reason: {action.rationale} · Timing: {action.timeline}</span></li>)}</ol>}
                </article>;
              })}
              <p className="px-1 text-[9px] italic text-teal-300">Rule-based decision support from recorded classifications. Health staff should verify the records and determine appropriate care.</p>
            </div> : <p className="mt-3 border-t border-teal-700 pt-3 text-[10px] text-teal-200">No strategic intervention is currently indicated.</p>)}
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-xl border border-blue-200 bg-white shadow-sm">
        <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-blue-50 to-indigo-50 px-4 py-3">
          <h3 className="flex items-center gap-2 text-sm font-extrabold text-blue-950"><Target className="h-4 w-4 text-blue-700" /> System-Generated Recommendations &amp; Alerts</h3>
          <span className="rounded-full bg-blue-600 px-2.5 py-1 text-[10px] font-extrabold text-white">{activeItems.length} Active</span>
        </div>
        <div className="max-h-[520px] space-y-2 overflow-y-auto p-3 sm:p-4">
          {activeItems.length === 0 ? (
            <div className="rounded-lg border border-emerald-200 bg-emerald-50 p-4 text-xs text-emerald-900"><CheckCircle className="mr-1 inline h-4 w-4" />No critical city alerts. Continue routine monitoring.</div>
          ) : activeItems.map((item, index) => {
            const critical = item.priority === "critical" || item.priority === "urgent";
            const tone = critical ? "border-red-200 bg-red-50" : item.priority === "high" ? "border-orange-200 bg-orange-50" : "border-amber-200 bg-amber-50";
            const badge = critical ? "bg-red-100 text-red-700" : item.priority === "high" ? "bg-orange-100 text-orange-700" : "bg-amber-100 text-amber-800";
            const itemKey = `${item.type}-${index}`;
            const canExpand = true;
            const expanded = expandedRecommendation === itemKey;
            return (
              <article key={itemKey} className={`rounded-lg border ${tone}`}>
                <button type="button" aria-expanded={expanded} onClick={() => setExpandedRecommendation(expanded ? null : itemKey)} className="flex w-full items-start justify-between gap-3 p-3 text-left">
                  <div className="min-w-0">
                    <h4 className="flex items-center gap-1.5 text-xs font-extrabold text-slate-900">
                      {critical ? <AlertTriangle className="h-3.5 w-3.5 shrink-0 text-red-600" /> : <Target className="h-3.5 w-3.5 shrink-0 text-orange-600" />}
                      <span>{item.title}</span>
                    </h4>
                    <p className="mt-1 text-[10px] leading-relaxed text-slate-700">{item.description}</p>
                    {item.barangay && <p className="mt-1 flex items-center gap-1 text-[9px] font-semibold text-slate-600"><MapPin className="h-3 w-3" />Barangay: {item.barangay}</p>}
                    <p className="mt-2 text-[9px] text-slate-500">Source: OPT Plus classification and city prevalence analysis</p>
                  </div>
                  <div className="flex shrink-0 items-center gap-2"><span className={`rounded px-2 py-1 text-[9px] font-extrabold uppercase ${badge}`}>Active</span><ChevronDown className={`h-4 w-4 text-slate-600 transition-transform ${expanded ? "rotate-180" : ""}`} /></div>
                </button>
                {expanded && <div className="space-y-2 border-t border-slate-200/80 px-3 pb-3 pt-2 text-[10px] leading-relaxed text-slate-700">
                  <p><b>Category:</b> {item.type.replace(/_/g, " ")} · <b>Priority:</b> {item.priority || "medium"}</p>
                  {item.barangay && <p><b>Barangay:</b> <Link href={`/admin/barangays?selected=${encodeURIComponent(item.barangay)}`} className="font-bold text-blue-800 underline underline-offset-2 hover:text-blue-950">{item.barangay} · Open barangay profile and AI suggestions</Link></p>}
                  {item.barangays?.length ? <p className="flex items-start gap-1"><MapPin className="mt-0.5 h-3 w-3 shrink-0" /><span><b>Target barangays:</b> {item.barangays.join(", ")}</span></p> : null}
                  {item.metricDetails?.map((detail, i) => <p key={`metric-${i}`}>{detail}</p>)}
                  {item.caseDetails && item.caseDetails.length > 0 && <div className="rounded-md border border-red-200 bg-white/80 p-2"><p className="mb-1 font-bold text-red-900">SAM cases listed in the latest assessments ({item.caseDetails.length})</p><ul className="space-y-2">{item.caseDetails.map((child) => <li key={child.child_id} className="border-t border-red-100 pt-2 first:border-0 first:pt-0"><p className="font-bold">{child.child_name} · {child.age_months == null ? "age unavailable" : `${child.age_months} months`} · Risk score {child.risk_score}</p><p>{child.barangay_name} · assessed {child.last_measurement ? new Date(child.last_measurement).toLocaleDateString() : "date unavailable"} ({child.measurement_age_days} days ago)</p><p>WAZ: {child.waz_status.replace(/_/g, " ")} · HAZ: {child.haz_status.replace(/_/g, " ")} · WHZ: {child.whz_status.replace(/_/g, " ")}</p><p>Recorded factors: {child.risk_factors.join(", ") || "none"}</p></li>)}</ul></div>}
                  {item.caseDetails && item.caseDetails.length === 0 && item.barangay && <p className="rounded-md border border-amber-200 bg-amber-50 p-2 text-amber-900">No matching child details were included in the response for this barangay. Refresh the data and verify that the backend is up to date.</p>}
                  {item.impact && <p><b>Expected impact:</b> {item.impact}</p>}
                  {item.actionItems?.length ? <div><p className="font-bold">Recommended actions</p><ol className="list-inside list-decimal space-y-1">{item.actionItems.map((action, actionIndex) => <li key={actionIndex}>{action}</li>)}</ol></div> : <p><b>Suggested next step:</b> Review the supporting measurements, confirm the case with the barangay health worker, and document follow-up.</p>}
                  <p className="text-slate-500"><b>Method:</b> Rule-based OPT Plus classification and recorded measurements; this item is a decision aid and should be confirmed by health staff.</p>
                </div>}
              </article>
            );
          })}
        </div>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
        <div className="mb-4 flex items-center gap-2">
          <Activity className="h-4 w-4 text-teal-700" />
          <h3 className="text-sm font-extrabold text-slate-900">City-Wide Health Overview</h3>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div className="rounded-lg border border-slate-200 bg-slate-50 p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div><p className="text-[10px] font-bold uppercase tracking-wide text-slate-500">Overall nutrition risk</p><p className="mt-1 text-2xl font-black capitalize text-slate-900">{summary.overall_risk_level}</p></div>
              <span className="rounded-full bg-white px-3 py-1 text-xs font-bold text-slate-700">Risk score: {summary.overall_risk_score}/100</span>
            </div>
            <p className="mt-2 text-xs text-slate-600">City-wide malnutrition prevalence is {summary.city_malnutrition_rate.toFixed(1)}% across {summary.total_children} monitored children.</p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Wasting", value: summary.city_wasting_rate, tone: "text-red-700" },
              { label: "Stunting", value: summary.city_stunting_rate, tone: "text-orange-700" },
              { label: "Underweight", value: summary.city_underweight_rate, tone: "text-amber-700" },
            ].map((indicator) => <div key={indicator.label} className="rounded-lg border border-slate-200 bg-white p-3"><p className="text-[9px] font-bold uppercase text-slate-500">{indicator.label}</p><p className={`mt-1 text-xl font-black ${indicator.tone}`}>{indicator.value.toFixed(1)}%</p></div>)}
          </div>
        </div>
        <div className="mt-4 grid grid-cols-2 gap-2 border-t border-slate-100 pt-4 sm:grid-cols-5">
          {[
            { label: "Children monitored", value: summary.total_children },
            { label: "At risk", value: summary.total_at_risk },
            { label: "High risk", value: summary.high_risk_cases },
            { label: "SAM cases", value: summary.critical_cases },
            { label: "Barangays covered", value: summary.unique_barangays },
          ].map((metric) => <div key={metric.label} className="text-center"><p className="text-lg font-black text-slate-900">{metric.value}</p><p className="text-[9px] font-semibold text-slate-500">{metric.label}</p></div>)}
        </div>
      </div>

      {data.critical_cases?.length > 0 && (
        <div className="rounded-xl border-2 border-red-200 bg-red-50 p-4 sm:p-5">
          <div className="mb-3 flex items-center gap-2"><AlertTriangle className="h-5 w-5 text-red-700" /><h3 className="text-base font-extrabold text-red-950">Critical Cases</h3><span className="ml-auto rounded-full bg-red-600 px-2.5 py-1 text-[10px] font-bold text-white">{summary.critical_cases} SAM</span></div>
          <p className="mb-3 text-xs text-red-800">These are city-wide severe acute malnutrition cases from the latest recorded assessment. Confirm assessment freshness and referral completion.</p>
          <div className="space-y-2">
            {data.critical_cases.map((child, index) => (
              <article key={child.child_id} className="rounded-lg border border-red-200 bg-white p-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div><h4 className="text-sm font-bold text-slate-900">{index + 1}. {child.child_name}</h4><p className="mt-1 text-xs text-slate-600">{child.barangay_name} · Age {child.age_months == null ? "unavailable—check birth date" : `${child.age_months} months`} · Risk {child.risk_score}</p><p className="mt-1 text-[10px] text-slate-500">Last assessed {child.last_measurement ? new Date(child.last_measurement).toLocaleDateString() : "date unavailable"}{child.measurement_age_months != null ? ` at ${child.measurement_age_months} months old` : ""}</p></div>
                  <span className="rounded-full bg-red-100 px-2 py-1 text-[9px] font-extrabold text-red-800">CRITICAL</span>
                </div>
                {child.measurement_age_issue && <p className="mt-2 text-[10px] font-bold text-red-700">DOB and measurement dates conflict; verify the record.</p>}
                {child.measurement_age_days > 30 && <p className="mt-1 text-[10px] font-bold text-red-700">Assessment is {child.measurement_age_days} days old; remeasure promptly.</p>}
                <div className="mt-2 flex flex-wrap gap-1">{child.risk_factors.map((factor) => <span key={factor} className="rounded bg-red-100 px-2 py-1 text-[9px] font-semibold text-red-800">{factor}</span>)}</div>
                <button type="button" aria-expanded={expandedChild === child.child_id} onClick={() => setExpandedChild(expandedChild === child.child_id ? null : child.child_id)} className="mt-2 text-[10px] font-bold text-red-800 underline underline-offset-2">{expandedChild === child.child_id ? "Hide details" : "View details"}</button>
                {expandedChild === child.child_id && <div className="mt-2 border-t border-red-100 pt-2 text-xs text-slate-700"><p>Current status: {child.current_status.replace(/_/g, " ")}</p><p className="mt-1 font-semibold text-red-800">Action: coordinate referral to a health facility and document follow-up.</p></div>}
              </article>
            ))}
          </div>
        </div>
      )}

      {data.barangay_rankings?.length > 0 && (
        <div className="rounded-xl border border-red-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2"><MapPin className="h-4 w-4 text-red-600" /><h3 className="text-sm font-extrabold text-slate-900">Priority Barangays</h3></div>
          <div className="space-y-2">
            {data.barangay_rankings.slice(0, 5).map((barangay, index) => {
              const expanded = expandedBarangay === barangay.barangay_name;
              return <article key={barangay.barangay_name} className="overflow-hidden rounded-lg border border-slate-100 bg-slate-50">
                <button type="button" aria-expanded={expanded} onClick={() => setExpandedBarangay(expanded ? null : barangay.barangay_name)} className="grid w-full grid-cols-[1fr_auto] items-center gap-3 p-3 text-left sm:grid-cols-[1fr_repeat(3,auto)_auto]">
                  <span className="text-xs font-bold text-slate-900">{index + 1}. {barangay.barangay_name}</span>
                  <span className={`rounded-full px-2 py-1 text-[9px] font-extrabold uppercase ${barangay.risk_level === "critical" ? "bg-red-100 text-red-800" : barangay.risk_level === "high" ? "bg-orange-100 text-orange-800" : barangay.risk_level === "medium" ? "bg-amber-100 text-amber-800" : "bg-emerald-100 text-emerald-800"}`}>{barangay.risk_level}</span>
                  <span className="text-[10px] text-slate-600">Malnutrition {barangay.malnutrition_rate.toFixed(1)}%</span>
                  <span className="text-[10px] text-slate-600">{barangay.critical_cases} SAM · {barangay.at_risk_children} at risk</span>
                  <ChevronDown className={`h-4 w-4 text-slate-600 transition-transform ${expanded ? "rotate-180" : ""}`} />
                </button>
                {expanded && <div className="grid gap-2 border-t border-slate-200 bg-white p-3 text-[10px] text-slate-700 sm:grid-cols-2 lg:grid-cols-3">
                  <p><b>Children assessed:</b> {barangay.total_monitored ?? "—"}</p>
                  <p><b>Malnutrition cases:</b> {barangay.malnutrition_cases ?? "—"} ({barangay.malnutrition_rate.toFixed(1)}%)</p>
                  <p><b>SAM / MAM:</b> {barangay.sam_cases ?? barangay.critical_cases} / {barangay.mam_cases ?? "—"}</p>
                  <p><b>Wasting:</b> {barangay.wasting_cases ?? "—"} ({(barangay.wasting_rate ?? 0).toFixed(1)}%)</p>
                  <p><b>Stunting:</b> {barangay.stunting_cases ?? "—"} ({(barangay.stunting_rate ?? 0).toFixed(1)}%)</p>
                  <p><b>Underweight:</b> {barangay.underweight_cases ?? "—"} ({(barangay.underweight_rate ?? 0).toFixed(1)}%)</p>
                  <p><b>At-risk children:</b> {barangay.at_risk_children}</p>
                  <p><b>Normal classification:</b> {barangay.normal_children ?? "—"}</p>
                  <p><b>Latest assessment:</b> {barangay.latest_assessment_date ? `${new Date(barangay.latest_assessment_date).toLocaleDateString()} · ${barangay.assessment_age_days ?? "—"} days ago` : "No date available"}</p>
                  <p className="sm:col-span-2 lg:col-span-3"><b>Suggested follow-up:</b> Verify recent measurements, prioritize SAM referrals, then plan follow-up based on the highest indicator prevalence. Rule-based classification; confirm actions with health staff.</p>
                </div>}
              </article>;
            })}
          </div>
        </div>
      )}

      <div className="rounded-xl border-2 border-teal-200 bg-teal-50 p-4 sm:p-5">
        <div className="mb-3 flex items-center gap-2"><Clock className="h-5 w-5 text-teal-700" /><h3 className="text-base font-extrabold text-teal-950">Timeline</h3></div>
        <div className="grid gap-3 md:grid-cols-3">
          {[
            { label: "Today", text: data.next_steps?.immediate },
            { label: "Weekly", text: data.next_steps?.weekly },
            { label: "Monthly", text: data.next_steps?.monthly },
          ].map((step) => <div key={step.label} className="rounded-lg border border-teal-200 bg-white p-3"><p className="mb-1 text-[10px] font-extrabold uppercase text-teal-700">{step.label}</p><p className="text-xs leading-relaxed text-slate-700">{step.text || "Continue routine nutrition monitoring and follow-up."}</p></div>)}
        </div>
      </div>

      {data.at_risk_children?.length > 0 && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
          <div className="mb-3 flex items-center gap-2"><Activity className="h-4 w-4 text-teal-700" /><h3 className="text-sm font-extrabold text-slate-900">At-Risk Children (Top 10)</h3></div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-left text-xs">
              <thead><tr className="border-b-2 border-slate-200 text-slate-600"><th className="px-2 py-2">#</th><th className="px-2 py-2">Name</th><th className="px-2 py-2">Barangay</th><th className="px-2 py-2 text-center">Age</th><th className="px-2 py-2 text-center">Last assessed</th><th className="px-2 py-2">WAZ</th><th className="px-2 py-2">HAZ</th><th className="px-2 py-2">WHZ</th><th className="px-2 py-2">Risk</th></tr></thead>
              <tbody>{data.at_risk_children.map((child, index) => {
                const childRecommendation = data.child_recommendations?.find((recommendation) => recommendation.child_id === child.child_id);
                const expanded = expandedChild === child.child_id;
                return <Fragment key={child.child_id}>
                  <tr key={child.child_id} className="border-b border-slate-100 hover:bg-slate-50"><td className="px-2 py-2 font-semibold">{index + 1}</td><td className="px-2 py-2 font-semibold text-slate-900"><button type="button" aria-expanded={expanded} onClick={() => setExpandedChild(expanded ? null : child.child_id)} className="text-left text-blue-800 underline decoration-dotted underline-offset-2">{child.child_name}</button></td><td className="px-2 py-2">{child.barangay_name}</td><td className="px-2 py-2 text-center">{child.age_months == null ? "Check DOB" : `${child.age_months}m`}</td><td className="px-2 py-2 text-center">{child.last_measurement ? new Date(child.last_measurement).toLocaleDateString() : "—"}</td><td className="px-2 py-2">{child.waz_status.replace(/_/g, " ")}</td><td className="px-2 py-2">{child.haz_status.replace(/_/g, " ")}</td><td className="px-2 py-2">{child.whz_status.replace(/_/g, " ")}</td><td className="px-2 py-2"><span className={`rounded-full px-2 py-1 text-[9px] font-bold uppercase ${child.risk_level === "critical" ? "bg-red-100 text-red-800" : "bg-orange-100 text-orange-800"}`}>{child.risk_level}</span></td></tr>
                  {expanded && <tr key={`${child.child_id}-details`} className="border-b border-slate-200 bg-slate-50"><td colSpan={9} className="p-3"><div className="grid gap-3 lg:grid-cols-2">
                    <div className="rounded-lg border border-slate-200 bg-white p-3"><h4 className="mb-2 text-xs font-extrabold text-slate-900">Case assessment details</h4><div className="grid grid-cols-2 gap-2 text-[10px] text-slate-700 sm:grid-cols-3">
                      <p><b>Overall status:</b> {child.current_status.replace(/_/g, " ")}</p><p><b>Risk score:</b> {child.risk_score}/100</p><p><b>Recorded age:</b> {child.measurement_age_months == null ? "Unavailable" : `${child.measurement_age_months} months`}</p>
                      <p><b>Weight:</b> {child.weight_kg == null ? "Not recorded" : `${child.weight_kg} kg`}</p><p><b>Height/length:</b> {child.height_cm == null ? "Not recorded" : `${child.height_cm} cm`} ({child.measurement_position || "position not recorded"})</p><p><b>MUAC:</b> {child.muac_cm == null ? "Not recorded" : `${child.muac_cm} cm`}</p>
                      <p><b>WAZ category / score:</b> {child.waz_status.replace(/_/g, " ")} / {child.waz_score ?? "not available"}</p><p><b>HAZ category / score:</b> {child.haz_status.replace(/_/g, " ")} / {child.haz_score ?? "not available"}</p><p><b>WHZ category / score:</b> {child.whz_status.replace(/_/g, " ")} / {child.whz_score ?? "not available"}</p>
                      <p><b>Bilateral edema:</b> {child.has_bilateral_edema ? "Recorded" : "Not recorded"}</p><p><b>Assessment age:</b> {child.measurement_age_days} days</p><p><b>Sex:</b> {child.sex}</p>
                    </div>{child.measurement_age_issue && <p className="mt-2 rounded bg-red-50 p-2 text-[10px] font-semibold text-red-800">Record issue: {child.measurement_age_issue}</p>}<div className="mt-2 flex flex-wrap gap-1">{child.risk_factors.map((factor) => <span key={factor} className="rounded bg-orange-100 px-2 py-1 text-[9px] font-semibold text-orange-900">{factor}</span>)}</div></div>
                    <div className="rounded-lg border border-teal-200 bg-teal-50 p-3"><h4 className="mb-2 text-xs font-extrabold text-teal-950">Case-based recommendations</h4>{childRecommendation?.interventions.length ? <ol className="list-inside list-decimal space-y-2 text-[10px] text-slate-700">{childRecommendation.interventions.map((action, actionIndex) => <li key={`${child.child_id}-${actionIndex}`}><b>{action.action}</b><p className="ml-4 mt-0.5">Why: {action.rationale}</p><p className="ml-4 text-teal-800">Timing: {action.timeline}</p></li>)}</ol> : <p className="text-[10px] text-slate-700">No case-specific intervention was returned. Verify the assessment and arrange routine follow-up.</p>}<p className="mt-3 border-t border-teal-200 pt-2 text-[9px] text-slate-600">Rule-based decision support from the recorded categories. A qualified health worker should verify the record and determine clinical care.</p></div>
                  </div></td></tr>}
                </Fragment>;
              })}</tbody>
            </table>
          </div>
          <p className="mt-2 text-[10px] text-slate-500">Assessment z-score values are not displayed when the source record contains category-only e-OPT results.</p>
        </div>
      )}

      {data.ai_interpretation && (
        <div className="overflow-hidden rounded-2xl border border-emerald-800 shadow-sm">
          <div className="flex items-center gap-3 bg-gradient-to-r from-emerald-800 to-emerald-600 px-4 py-3 text-white"><Brain className="h-5 w-5" /><div><h3 className="text-sm font-extrabold">Trend Analysis &amp; Prevalence Insights</h3><p className="text-[10px] text-emerald-100">Rule-based classification · OPT Plus standards · City prevalence analysis</p></div></div>
          <div className="grid gap-3 bg-white p-4 md:grid-cols-2">
            <article className="rounded-lg border border-purple-100 p-3"><h4 className="mb-1 text-xs font-extrabold text-purple-900">City Trend Analysis</h4><p className="text-xs leading-relaxed text-slate-700">{data.ai_interpretation.city_trend_analysis}</p></article>
            {!!data.ai_interpretation.critical_city_alerts?.length && <article className="rounded-lg border border-red-200 bg-red-50 p-3"><h4 className="mb-2 text-xs font-extrabold text-red-900">Critical Alerts ({data.ai_interpretation.critical_city_alerts.length})</h4><ul className="space-y-1 text-xs text-red-800">{data.ai_interpretation.critical_city_alerts.map((alert, index) => <li key={index}>• {alert}</li>)}</ul></article>}
            {!!data.ai_interpretation.positive_indicators?.length && <article className="rounded-lg border border-green-200 bg-green-50 p-3"><h4 className="mb-2 text-xs font-extrabold text-green-900">Positive Indicators ({data.ai_interpretation.positive_indicators.length})</h4><ul className="space-y-1 text-xs text-green-800">{data.ai_interpretation.positive_indicators.map((indicator, index) => <li key={index}><CheckCircle className="mr-1 inline h-3 w-3" />{indicator}</li>)}</ul></article>}
            <article className="rounded-lg border border-blue-200 bg-blue-50 p-3"><h4 className="mb-1 text-xs font-extrabold text-blue-900">Recommended Action Summary</h4><p className="text-xs leading-relaxed text-blue-900">{data.ai_interpretation.strategic_recommendations}</p></article>
          </div>
        </div>
      )}
      <p className="text-[10px] text-slate-500">Rule-based analysis · {summary.confidence_level} confidence · Based on {summary.sample_size} latest child measurement(s). Use clinical judgment and confirm referrals with health staff.</p>
    </section>
  );
}
