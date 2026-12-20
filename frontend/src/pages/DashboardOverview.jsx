import React, { useCallback, useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import {
  Activity,
  AlertOctagon,
  AlertTriangle,
  ArrowRight,
  Bell,
  Clock,
  CloudFog,
  MapPin,
  PlusCircle,
  RefreshCw,
  ShieldCheck,
} from 'lucide-react'
import { ConfidenceBadge, DemoDataTag, RiskBadge } from '../components/common/RiskBadge'
import FogMap from '../components/map/FogMap'
import ReportDetailPanel from '../components/reports/ReportDetailPanel'
import { useAuth } from '../context/AuthContext'
import { fogApi } from '../services/api'
import { formatRelativeTime, formatVisibilityShort } from '../utils/formatters'

export default function DashboardOverview() {
  const { isDemoMode } = useAuth()
  const [overview, setOverview] = useState(null)
  const [reports, setReports] = useState([])
  const [hotspots, setHotspots] = useState([])
  const [notifications, setNotifications] = useState([])
  const [selectedReport, setSelectedReport] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetchData = useCallback(async () => {
    setLoading(true)
    try {
      const [ov, repRes, hsRes, notifRes] = await Promise.all([
        fogApi.riskOverview(),
        fogApi.mapReports(),
        fogApi.mapHotspots(),
        fogApi.listNotifications(),
      ])
      setOverview(ov)
      setReports(repRes.items || [])
      setHotspots(hsRes.items || [])
      setNotifications(notifRes.items || [])
    } catch {
      // Handled gracefully with empty fallback
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetchData()
  }, [fetchData])

  const kpis = [
    {
      label: 'Total Active Reports',
      value: overview?.totalActiveReports ?? 0,
      accent: 'text-[#22D3EE]',
      icon: CloudFog,
    },
    {
      label: 'High & Critical Locations',
      value: overview?.elevatedRiskLocations ?? 0,
      accent: 'text-[#EF4444]',
      icon: AlertOctagon,
    },
    {
      label: 'Moderate-Risk Locations',
      value: overview?.moderateRiskLocations ?? 0,
      accent: 'text-[#F59E0B]',
      icon: AlertTriangle,
    },
    {
      label: 'Low-Risk Locations',
      value: overview?.lowRiskLocations ?? 0,
      accent: 'text-[#22C55E]',
      icon: ShieldCheck,
    },
    {
      label: 'Reports Today',
      value: overview?.reportsSubmittedToday ?? 0,
      accent: 'text-[#3B82F6]',
      icon: Clock,
    },
  ]

  const nearbyHazards = reports
    .filter((r) => r.riskLevel === 'CRITICAL' || r.riskLevel === 'HIGH')
    .slice(0, 4)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F8FAFC]">
              Fog Intelligence Overview
            </h1>
            {isDemoMode && <DemoDataTag isDemo />}
          </div>
          <p className="text-xs sm:text-sm text-[#94A3B8] mt-0.5">
            Real-time community visibility reports combined with explainable AI risk scoring.
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={fetchData}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#1B314E] bg-[#101F33] hover:border-[#3B82F6]/50 text-xs font-medium text-[#F8FAFC] transition"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/dashboard/report"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#3B82F6] hover:bg-blue-500 text-xs font-semibold text-white transition"
          >
            <PlusCircle className="h-3.5 w-3.5" /> Submit Fog Report
          </Link>
        </div>
      </div>

      {/* Top KPIs */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3.5">
        {kpis.map((kpi) => {
          const Icon = kpi.icon
          return (
            <div key={kpi.label} className="fs-card p-4">
              <div className="flex items-center justify-between text-xs text-[#94A3B8]">
                <span>{kpi.label}</span>
                <Icon className={`h-4 w-4 ${kpi.accent}`} />
              </div>
              <div className={`text-2xl font-bold font-mono mt-2 ${kpi.accent}`}>
                {loading ? '—' : kpi.value}
              </div>
            </div>
          )
        })}
      </div>

      {/* Main Map + AI Safety Insights */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-8 fs-card p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Interactive Fog Hazard Map
            </h2>
            <Link
              to="/dashboard/map"
              className="text-xs text-[#22D3EE] hover:underline inline-flex items-center gap-1"
            >
              Open Full Explorer <ArrowRight className="h-3 w-3" />
            </Link>
          </div>
          <FogMap
            reports={reports}
            hotspots={hotspots}
            showHotspots
            selectedReportId={selectedReport?.reportId}
            onSelectReport={(r) => setSelectedReport(r)}
            heightClass="h-[420px]"
          />
        </div>

        <div className="lg:col-span-4 space-y-5">
          {/* AI-Generated Safety Insights */}
          <div className="fs-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
                <Activity className="h-4 w-4 text-[#22D3EE]" /> AI Safety Insights
              </h2>
              <span className="text-[10px] font-mono text-[#94A3B8]">
                {overview?.insights?.provider || 'deterministic-v1'}
              </span>
            </div>
            <p className="text-xs text-[#F8FAFC]/90 leading-relaxed">
              {overview?.insights?.summary || 'Analyzing active corridor reports...'}
            </p>
            <ul className="space-y-1.5">
              {(overview?.insights?.highlights || []).map((h, i) => (
                <li key={i} className="text-xs text-[#94A3B8] flex items-start gap-2">
                  <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE] mt-1.5 shrink-0" />
                  <span>{h}</span>
                </li>
              ))}
            </ul>
            <p className="text-[10px] text-[#94A3B8] border-t border-[#1B314E] pt-2.5">
              {overview?.insights?.disclaimer ||
                'Advisory only: derived from community reports, not roadside sensors.'}
            </p>
          </div>

          {/* Nearby / Priority Hazards */}
          <div className="fs-card p-5 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-semibold text-[#F8FAFC]">
                Priority Hazards
              </h2>
              <Link
                to="/dashboard/risk"
                className="text-xs text-[#22D3EE] hover:underline"
              >
                Risk Analyzer
              </Link>
            </div>
            <div className="space-y-2.5">
              {nearbyHazards.length === 0 ? (
                <p className="text-xs text-[#94A3B8]">No elevated hazards reported.</p>
              ) : (
                nearbyHazards.map((rep) => (
                  <button
                    key={rep.reportId}
                    type="button"
                    onClick={() => setSelectedReport(rep)}
                    className="w-full text-left rounded-xl border border-[#1B314E] bg-[#07111F]/70 hover:border-[#3B82F6]/50 p-3 transition space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <RiskBadge level={rep.riskLevel} score={rep.riskScore} />
                      <span className="text-[11px] text-[#94A3B8]">
                        {formatRelativeTime(rep.createdAt)}
                      </span>
                    </div>
                    <div className="text-xs font-medium text-[#F8FAFC] truncate">
                      {rep.locationName}
                    </div>
                    <div className="flex items-center justify-between text-[11px] text-[#94A3B8]">
                      <span>Vis: {formatVisibilityShort(rep.visibilityRange)}</span>
                      <span>Confidence: {rep.confidence}</span>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {selectedReport && (
        <ReportDetailPanel
          report={selectedReport}
          onClose={() => setSelectedReport(null)}
          onUpdated={() => {
            setSelectedReport(null)
            fetchData()
          }}
          onDeleted={() => {
            setSelectedReport(null)
            fetchData()
          }}
        />
      )}

      {/* Recent Community Reports & Recent Alerts */}
      <div className="grid lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 fs-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC]">
              Recent Community Reports
            </h2>
            <Link
              to="/dashboard/map"
              className="text-xs text-[#22D3EE] hover:underline"
            >
              Inspect All
            </Link>
          </div>
          <div className="space-y-2.5">
            {reports.slice(0, 5).map((r) => (
              <div
                key={r.reportId}
                onClick={() => setSelectedReport(r)}
                className="cursor-pointer rounded-xl border border-[#1B314E] bg-[#07111F]/60 hover:border-[#3B82F6]/40 p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <RiskBadge level={r.riskLevel} score={r.riskScore} />
                    <ConfidenceBadge confidence={r.confidence} />
                    <DemoDataTag isDemo={r.isDemoData} />
                  </div>
                  <div className="text-sm font-medium text-[#F8FAFC] flex items-center gap-1.5 truncate">
                    <MapPin className="h-3.5 w-3.5 text-[#22D3EE] shrink-0" />
                    {r.locationName}
                  </div>
                  <div className="text-xs text-[#94A3B8]">
                    Visibility: {formatVisibilityShort(r.visibilityRange)} ·{' '}
                    {r.supportingReportsCount || 1} supporting report(s)
                  </div>
                </div>
                <div className="text-xs text-[#94A3B8] shrink-0">
                  {formatRelativeTime(r.createdAt)}
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 fs-card p-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-[#F8FAFC] flex items-center gap-2">
              <Bell className="h-4 w-4 text-[#F59E0B]" /> Recent Alerts
            </h2>
            <Link
              to="/dashboard/notifications"
              className="text-xs text-[#22D3EE] hover:underline"
            >
              Notification Center
            </Link>
          </div>
          <div className="space-y-2.5">
            {notifications.slice(0, 4).map((n) => (
              <div
                key={n.notificationId}
                className="rounded-xl border border-[#1B314E] bg-[#07111F]/60 p-3.5 space-y-1.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <RiskBadge level={n.riskLevel} />
                  <span className="text-[11px] text-[#94A3B8]">
                    {formatRelativeTime(n.createdAt)}
                  </span>
                </div>
                <div className="text-xs font-semibold text-[#F8FAFC]">
                  {n.title}
                </div>
                <p className="text-xs text-[#94A3B8] leading-relaxed">
                  {n.message}
                </p>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  )
}
